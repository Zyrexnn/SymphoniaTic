import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Compass,
  Eye,
  Gauge,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  RefreshCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatIDR, type TicketCategory } from './data';
import {
  clampTargetToBounds,
  getBalconyCameraPose,
  getHallPanBounds,
  getOrganCameraPose,
  getOverviewCameraPose,
  getSeatViewCameraPose,
  getStageCameraPose,
  getZoneViewCameraPose,
  MAX_ORBIT_DISTANCE,
  projectSeatsTo3D,
  type CameraPose,
  type Seat2DInput,
  type Seat3DPoint,
} from '../../lib/stage3d-coords';
import { buildRealisticAulaSimfonia } from '../../lib/stage3d-hall-builder';
import { createHallTextures, createWarmHallEnvironment } from '../../lib/stage3d-textures';
import { Stage3DSoftwareFallback } from './Stage3DSoftwareFallback';

export type Stage3DSeatInput = Seat2DInput;

export interface Stage3DPreviewProps {
  venue: string;
  seats: Stage3DSeatInput[];
  categories: TicketCategory[];
  tierColors: Record<string, string>;
  selectedCategoryId: string;
  selectedSeats: string[];
  onSelectSeat?: (seatCode: string) => void;
  onFallbackTo2D?: () => void;
}

export type CameraMode = 'overview' | 'seat' | 'stage' | 'balcony' | 'organ';
type SeatColorMode = 'zones' | 'realistic';

function disposeObject3D(root: THREE.Object3D) {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Line) {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        });
      } else if (mat && !disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    }
  });
}

function createRobustWebGLRenderer(): THREE.WebGLRenderer | null {
  const attempts: THREE.WebGLRendererParameters[] = [
    { antialias: true, powerPreference: 'high-performance', alpha: false },
    { antialias: true, powerPreference: 'default' },
    { antialias: false, failIfMajorPerformanceCaveat: false, powerPreference: 'low-power' },
  ];

  for (const opts of attempts) {
    try {
      return new THREE.WebGLRenderer(opts);
    } catch {
      // Fall through to lighter WebGL parameters before falling back to software canvas
    }
  }
  return null;
}

export const Stage3DPreview: React.FC<Stage3DPreviewProps> = ({
  venue,
  seats,
  categories,
  tierColors,
  selectedCategoryId,
  selectedSeats,
  onSelectSeat,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [seatColorMode, setSeatColorMode] = useState<SeatColorMode>('zones');
  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [useSoftwareFallback, setUseSoftwareFallback] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSceneReady, setIsSceneReady] = useState(false);
  const [activeSeatInfo, setActiveSeatInfo] = useState<string | null>(null);
  const [hoveredSeatInfo, setHoveredSeatInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const projectedSeats = useMemo(() => projectSeatsTo3D(seats), [seats]);
  const selectedSeatSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  // Stabilize geometry identity so seat selections or status updates never tear down WebGL
  const seatLayoutKey = useMemo(() => {
    if (projectedSeats.length === 0) return 'empty';
    const first = projectedSeats[0];
    const last = projectedSeats[projectedSeats.length - 1];
    let checksum = 0;
    for (let i = 0; i < projectedSeats.length; i++) {
      checksum += projectedSeats[i].x3d * 3 + projectedSeats[i].z3d * 7;
    }
    return `${projectedSeats.length}:${first.seatCode}:${last.seatCode}:${Math.round(checksum * 10)}`;
  }, [projectedSeats]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, TicketCategory>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const desiredPose = useMemo<CameraPose>(() => {
    if (cameraMode === 'overview') return getOverviewCameraPose(projectedSeats);
    if (cameraMode === 'balcony') return getBalconyCameraPose(projectedSeats);
    if (cameraMode === 'stage') return getStageCameraPose();
    if (cameraMode === 'organ') return getOrganCameraPose();

    const lastSelectedCode = selectedSeats[selectedSeats.length - 1];
    if (lastSelectedCode) {
      const targetSeat = projectedSeats.find((s) => s.seatCode === lastSelectedCode);
      if (targetSeat) {
        return getSeatViewCameraPose(targetSeat);
      }
    }
    return getZoneViewCameraPose(projectedSeats, selectedCategoryId);
  }, [cameraMode, projectedSeats, selectedSeats, selectedCategoryId]);

  const projectedSeatsRef = useRef<Seat3DPoint[]>(projectedSeats);
  projectedSeatsRef.current = projectedSeats;
  const categoryMapRef = useRef<Map<string, TicketCategory>>(categoryMap);
  categoryMapRef.current = categoryMap;
  const targetPoseRef = useRef<CameraPose>(desiredPose);
  const isLerpingRef = useRef<boolean>(false);
  const onSelectSeatRef = useRef(onSelectSeat);
  onSelectSeatRef.current = onSelectSeat;
  const lowPowerModeRef = useRef(lowPowerMode);
  lowPowerModeRef.current = lowPowerMode;

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const seatMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const backPadMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const pinMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const ringMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});

  const formatSeatLabel = useCallback((seat: Seat3DPoint) => {
    const cat = categoryMapRef.current.get(seat.categoryId);
    const catName = cat?.name || 'Zona';
    const priceLabel = typeof cat?.price === 'number' ? ` • ${formatIDR(cat.price)}` : '';
    const statusLabel = seat.status === 'BOOKED' ? 'Terisi' : 'Tersedia';
    return `Kursi ${seat.seatCode} • ${catName}${priceLabel} • ${statusLabel}`;
  }, []);

  useEffect(() => {
    targetPoseRef.current = desiredPose;
    isLerpingRef.current = true;
    requestRenderRef.current();
  }, [desiredPose]);

  const handleZoomStep = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    isLerpingRef.current = false;
    const offset = camera.position.clone().sub(controls.target);
    const nextDist = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * factor));
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    requestRenderRef.current();
  }, []);

  const selectCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    isLerpingRef.current = true;
    requestRenderRef.current();
  }, []);

  const handleResetView = useCallback(() => {
    setCameraMode('overview');
    targetPoseRef.current = getOverviewCameraPose(projectedSeatsRef.current);
    isLerpingRef.current = true;
    requestRenderRef.current();
  }, []);

  // Build WebGL scene once per seat geometry layout to avoid teardown storms on seat clicks
  useEffect(() => {
    if (useSoftwareFallback) return;
    const container = containerRef.current;
    if (!container) return;

    setIsSceneReady(false);
    let disposed = false;
    let initRafId = 0;
    let cleanupScene: (() => void) | null = null;

    initRafId = window.requestAnimationFrame(() => {
      if (disposed) return;

      const renderer = createRobustWebGLRenderer();
      if (!renderer) {
        setUseSoftwareFallback(true);
        return;
      }

      const initialLowPower = lowPowerModeRef.current;
      renderer.setPixelRatio(initialLowPower ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(container.clientWidth || 520, container.clientHeight || 380);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.shadowMap.enabled = !initialLowPower;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = !initialLowPower;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x161210);
      scene.fog = new THREE.Fog(0x161210, 36, 66);

      const textures = createHallTextures();
      const envTexture = createWarmHallEnvironment(renderer);
      scene.environment = envTexture;

      const aspect = (container.clientWidth || 520) / Math.max(1, container.clientHeight || 380);
      const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 115);
      const initialPose = targetPoseRef.current;
      camera.position.set(...initialPose.position);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI / 2.02;
      controls.minDistance = 2.2;
      controls.maxDistance = MAX_ORBIT_DISTANCE;
      controls.target.set(...initialPose.target);
      controls.update();

      const currentSeats = projectedSeatsRef.current;
      const panBounds = getHallPanBounds(currentSeats);

      // Lean concert-hall lighting rig (paired with emissive chandelier, ceiling, and downlights)
      const hemiLight = new THREE.HemisphereLight(0xfff1d6, 0x3b2618, 0.92);
      scene.add(hemiLight);

      const stageKey = new THREE.DirectionalLight(0xffedd0, 1.55);
      stageKey.position.set(5, 16, 6);
      stageKey.castShadow = true;
      stageKey.shadow.mapSize.width = 1024;
      stageKey.shadow.mapSize.height = 1024;
      stageKey.shadow.camera.near = 2;
      stageKey.shadow.camera.far = 42;
      stageKey.shadow.camera.left = -14;
      stageKey.shadow.camera.right = 14;
      stageKey.shadow.camera.top = 14;
      stageKey.shadow.camera.bottom = -14;
      stageKey.shadow.bias = -0.0005;
      scene.add(stageKey);

      const stageOrganWash = new THREE.PointLight(0xffe1ac, 28, 30, 1.4);
      stageOrganWash.position.set(0, 7.8, -4.5);
      scene.add(stageOrganWash);

      const maxSeatZ = currentSeats.reduce((m, s) => Math.max(m, s.z3d), 10);
      const hallArch = buildRealisticAulaSimfonia({
        hallDepth: maxSeatZ,
        textures,
        lowPowerMode: initialLowPower,
      });
      scene.add(hallArch);

      // Tiered audience floor risers + glowing central aisle step strips
      const rowSet = new Map<number, number>();
      currentSeats.forEach((s) => {
        const prev = rowSet.get(s.rowIndex);
        if (prev === undefined || s.z3d > prev) {
          rowSet.set(s.rowIndex, s.z3d);
        }
      });

      const tierFloorMat = new THREE.MeshStandardMaterial({
        color: 0x3c271a,
        roughness: 0.86,
      });
      const stepGlowMat = new THREE.MeshBasicMaterial({ color: 0xf4cf7b });

      rowSet.forEach((zPos, rIdx) => {
        const riserH = Math.max(0.18, rIdx * 0.24 + 0.18);
        const stepFloor = new THREE.Mesh(new THREE.BoxGeometry(20.6, riserH, 1.56), tierFloorMat);
        stepFloor.position.set(0, riserH / 2 - 0.18, zPos);
        stepFloor.receiveShadow = true;
        scene.add(stepFloor);

        const aisleStrip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.06), stepGlowMat);
        aisleStrip.position.set(0, riserH - 0.17, zPos - 0.76);
        scene.add(aisleStrip);
      });

      // Instanced bentwood concert chairs matching Aula Simfonia walnut & velvet profile
      const count = Math.max(1, currentSeats.length);
      const cushionGeo = new THREE.BoxGeometry(0.82, 0.22, 0.66);
      const backPadGeo = new THREE.BoxGeometry(0.76, 0.52, 0.09);
      const woodShellGeo = new THREE.BoxGeometry(0.88, 0.62, 0.07);
      const woodCrestGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.88, 8, 1, false, 0, Math.PI);
      woodCrestGeo.rotateZ(Math.PI / 2);
      const armGeo = new THREE.BoxGeometry(0.09, 0.22, 0.56);

      const velvetMat = new THREE.MeshStandardMaterial({
        bumpMap: textures.velvetBump,
        bumpScale: 0.024,
        roughness: 0.78,
        metalness: 0.04,
      });
      const chairWoodMat = new THREE.MeshStandardMaterial({
        color: 0x6b3e24,
        roughness: 0.46,
        metalness: 0.08,
      });

      const seatMesh = new THREE.InstancedMesh(cushionGeo, velvetMat, count);
      const backPadMesh = new THREE.InstancedMesh(backPadGeo, velvetMat, count);
      const woodShellMesh = new THREE.InstancedMesh(woodShellGeo, chairWoodMat, count);
      const woodCrestMesh = new THREE.InstancedMesh(woodCrestGeo, chairWoodMat, count);
      const armMesh = new THREE.InstancedMesh(armGeo, chairWoodMat, count * 2);

      seatMesh.receiveShadow = true;
      backPadMesh.castShadow = true;
      woodShellMesh.castShadow = true;

      const dummy = new THREE.Object3D();
      currentSeats.forEach((seat, idx) => {
        dummy.scale.set(1, 1, 1);

        dummy.position.set(seat.x3d, seat.y3d + 0.27, seat.z3d);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        seatMesh.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(seat.x3d, seat.y3d + 0.56, seat.z3d + 0.27);
        dummy.rotation.set(0.14, 0, 0);
        dummy.updateMatrix();
        backPadMesh.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(seat.x3d, seat.y3d + 0.59, seat.z3d + 0.33);
        dummy.rotation.set(0.14, 0, 0);
        dummy.updateMatrix();
        woodShellMesh.setMatrixAt(idx, dummy.matrix);

        // Curved bentwood top crest visible from rear rows (REF-U1)
        dummy.position.set(seat.x3d, seat.y3d + 0.89, seat.z3d + 0.36);
        dummy.rotation.set(0.14, 0, 0);
        dummy.updateMatrix();
        woodCrestMesh.setMatrixAt(idx, dummy.matrix);

        dummy.rotation.set(0, 0, 0);
        dummy.position.set(seat.x3d - 0.43, seat.y3d + 0.41, seat.z3d + 0.04);
        dummy.updateMatrix();
        armMesh.setMatrixAt(idx * 2, dummy.matrix);

        dummy.position.set(seat.x3d + 0.43, seat.y3d + 0.41, seat.z3d + 0.04);
        dummy.updateMatrix();
        armMesh.setMatrixAt(idx * 2 + 1, dummy.matrix);
      });

      if (currentSeats.length === 0) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        seatMesh.setMatrixAt(0, dummy.matrix);
        backPadMesh.setMatrixAt(0, dummy.matrix);
        woodShellMesh.setMatrixAt(0, dummy.matrix);
        woodCrestMesh.setMatrixAt(0, dummy.matrix);
        armMesh.setMatrixAt(0, dummy.matrix);
        armMesh.setMatrixAt(1, dummy.matrix);
      }

      seatMesh.instanceMatrix.needsUpdate = true;
      backPadMesh.instanceMatrix.needsUpdate = true;
      woodShellMesh.instanceMatrix.needsUpdate = true;
      woodCrestMesh.instanceMatrix.needsUpdate = true;
      armMesh.instanceMatrix.needsUpdate = true;
      scene.add(seatMesh, backPadMesh, woodShellMesh, woodCrestMesh, armMesh);

      // Zero-allocation instanced selection beacons (reused across selection changes)
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xd4ff2a });
      const pinGeo = new THREE.OctahedronGeometry(0.22, 0);
      const ringGeo = new THREE.RingGeometry(0.46, 0.56, 20);
      ringGeo.rotateX(-Math.PI / 2);

      const pinMesh = new THREE.InstancedMesh(pinGeo, beaconMat, count);
      const ringMesh = new THREE.InstancedMesh(ringGeo, beaconMat, count);
      pinMesh.count = 0;
      ringMesh.count = 0;
      pinMesh.frustumCulled = false;
      ringMesh.frustumCulled = false;
      scene.add(pinMesh, ringMesh);

      rendererRef.current = renderer;
      cameraRef.current = camera;
      controlsRef.current = controls;
      seatMeshRef.current = seatMesh;
      backPadMeshRef.current = backPadMesh;
      pinMeshRef.current = pinMesh;
      ringMeshRef.current = ringMesh;

      // On-demand render scheduler: stops RAF completely when camera and scene are at rest
      const desiredPosVec = new THREE.Vector3();
      const desiredTargetVec = new THREE.Vector3();
      const prevCamPos = new THREE.Vector3();
      const prevTarget = new THREE.Vector3();
      let rafId = 0;
      let firstFrameDone = false;
      let inRenderFrame = false;

      const renderFrame = () => {
        rafId = 0;
        if (disposed) return;

        inRenderFrame = true;
        prevCamPos.copy(camera.position);
        prevTarget.copy(controls.target);

        if (isLerpingRef.current) {
          desiredPosVec.set(...targetPoseRef.current.position);
          const [clampedTx, clampedTy, clampedTz] = clampTargetToBounds(
            targetPoseRef.current.target,
            panBounds
          );
          desiredTargetVec.set(clampedTx, clampedTy, clampedTz);
          camera.position.lerp(desiredPosVec, 0.1);
          controls.target.lerp(desiredTargetVec, 0.1);
          if (
            camera.position.distanceTo(desiredPosVec) < 0.035 &&
            controls.target.distanceTo(desiredTargetVec) < 0.035
          ) {
            camera.position.copy(desiredPosVec);
            controls.target.copy(desiredTargetVec);
            isLerpingRef.current = false;
          }
        }

        // Clamp orbit target before controls.update so OrbitControls internal state stays synchronized
        const [cx, cy, cz] = clampTargetToBounds(
          [controls.target.x, controls.target.y, controls.target.z],
          panBounds
        );
        if (cx !== controls.target.x || cy !== controls.target.y || cz !== controls.target.z) {
          const dx = cx - controls.target.x;
          const dy = cy - controls.target.y;
          const dz = cz - controls.target.z;
          controls.target.set(cx, cy, cz);
          camera.position.x += dx;
          camera.position.y += dy;
          camera.position.z += dz;
        }

        controls.update();

        renderer.render(scene, camera);
        inRenderFrame = false;

        if (!firstFrameDone) {
          firstFrameDone = true;
          setIsSceneReady(true);
        }

        const stillMoving =
          isLerpingRef.current ||
          camera.position.distanceToSquared(prevCamPos) > 1e-6 ||
          controls.target.distanceToSquared(prevTarget) > 1e-6;

        if (stillMoving) {
          scheduleRender();
        }
      };

      const scheduleRender = () => {
        if (disposed || rafId !== 0 || inRenderFrame) return;
        rafId = window.requestAnimationFrame(renderFrame);
      };

      requestRenderRef.current = scheduleRender;

      const stopLerpOnDrag = () => {
        isLerpingRef.current = false;
        scheduleRender();
      };
      controls.addEventListener('start', stopLerpOnDrag);
      controls.addEventListener('change', scheduleRender);

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };
      let isDragging = false;
      let hoverRafPending = false;
      let lastHoverEvent: { clientX: number; clientY: number } | null = null;
      let lastHoveredIdx = -1;

      const pickSeatAtClientPoint = (clientX: number, clientY: number): Seat3DPoint | null => {
        const list = projectedSeatsRef.current;
        if (list.length === 0) return null;
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const hits = raycaster.intersectObjects([seatMesh, backPadMesh, woodShellMesh], false);
        if (hits.length > 0 && typeof hits[0].instanceId === 'number') {
          return list[hits[0].instanceId] || null;
        }
        return null;
      };

      const handlePointerDown = (e: PointerEvent) => {
        isDragging = true;
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const handlePointerUp = (e: PointerEvent) => {
        isDragging = false;
        const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (moved > 6) return;

        const seat = pickSeatAtClientPoint(e.clientX, e.clientY);
        if (seat) {
          setActiveSeatInfo(formatSeatLabel(seat));
          if (onSelectSeatRef.current) {
            onSelectSeatRef.current(seat.seatCode);
          }
        }
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (isDragging || e.pointerType === 'touch') return;
        lastHoverEvent = { clientX: e.clientX, clientY: e.clientY };
        if (hoverRafPending) return;
        hoverRafPending = true;
        window.requestAnimationFrame(() => {
          hoverRafPending = false;
          if (disposed || !lastHoverEvent) return;
          const seat = pickSeatAtClientPoint(lastHoverEvent.clientX, lastHoverEvent.clientY);
          const nextIdx = seat ? projectedSeatsRef.current.indexOf(seat) : -1;
          if (nextIdx === lastHoveredIdx) return;
          lastHoveredIdx = nextIdx;
          if (seat) {
            renderer.domElement.style.cursor = seat.status === 'BOOKED' ? 'not-allowed' : 'pointer';
            setHoveredSeatInfo(formatSeatLabel(seat));
          } else {
            renderer.domElement.style.cursor = 'grab';
            setHoveredSeatInfo(null);
          }
        });
      };

      const handlePointerLeave = () => {
        isDragging = false;
        lastHoveredIdx = -1;
        renderer.domElement.style.cursor = 'grab';
        setHoveredSeatInfo(null);
      };

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setUseSoftwareFallback(true);
      };

      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);
      renderer.domElement.addEventListener('pointermove', handlePointerMove);
      renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        scheduleRender();
      });
      resizeObserver.observe(container);

      scheduleRender();

      cleanupScene = () => {
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', stopLerpOnDrag);
        controls.removeEventListener('change', scheduleRender);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        renderer.domElement.removeEventListener('pointermove', handlePointerMove);
        renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        disposeObject3D(scene);
        textures.dispose();
        envTexture.dispose();
        renderer.dispose();
        rendererRef.current = null;
        cameraRef.current = null;
        controlsRef.current = null;
        seatMeshRef.current = null;
        backPadMeshRef.current = null;
        pinMeshRef.current = null;
        ringMeshRef.current = null;
        requestRenderRef.current = () => {};
      };
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(initRafId);
      if (cleanupScene) cleanupScene();
    };
  }, [seatLayoutKey, useSoftwareFallback, formatSeatLabel]);

  // Apply low-power mode toggles live without rebuilding the WebGL scene
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setPixelRatio(lowPowerMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = !lowPowerMode;
    renderer.shadowMap.needsUpdate = !lowPowerMode;
    requestRenderRef.current();
  }, [lowPowerMode]);

  // Synchronize seat colors and instanced selection beacons in-place
  useEffect(() => {
    const seatMesh = seatMeshRef.current;
    const backPadMesh = backPadMeshRef.current;
    const pinMesh = pinMeshRef.current;
    const ringMesh = ringMeshRef.current;
    if (!seatMesh || !backPadMesh || projectedSeats.length === 0) return;

    const color = new THREE.Color();
    const mutedMix = new THREE.Color(0x4a3931);
    const dummy = new THREE.Object3D();
    let selectedCount = 0;

    projectedSeats.forEach((seat, idx) => {
      const isBooked = seat.status === 'BOOKED';
      const isSelectedSeat = selectedSeatSet.has(seat.seatCode);
      const isActiveZone = seat.categoryId === selectedCategoryId;

      if (isBooked) {
        color.set(seatColorMode === 'realistic' ? 0x3e3835 : 0x524c47);
      } else if (isSelectedSeat) {
        color.set(0xd4ff2a);
      } else if (seatColorMode === 'realistic') {
        color.set(0x662538);
      } else {
        const hex = tierColors[seat.categoryId] || '#3E5668';
        color.set(hex);
        if (!isActiveZone) {
          color.lerp(mutedMix, 0.56);
        }
      }

      seatMesh.setColorAt(idx, color);
      backPadMesh.setColorAt(idx, color);

      if (isSelectedSeat && pinMesh && ringMesh) {
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(seat.x3d, seat.y3d + 1.45, seat.z3d);
        dummy.updateMatrix();
        pinMesh.setMatrixAt(selectedCount, dummy.matrix);

        dummy.position.set(seat.x3d, seat.y3d + 0.04, seat.z3d);
        dummy.updateMatrix();
        ringMesh.setMatrixAt(selectedCount, dummy.matrix);
        selectedCount++;
      }
    });

    if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
    if (backPadMesh.instanceColor) backPadMesh.instanceColor.needsUpdate = true;

    if (pinMesh && ringMesh) {
      pinMesh.count = selectedCount;
      ringMesh.count = selectedCount;
      pinMesh.instanceMatrix.needsUpdate = true;
      ringMesh.instanceMatrix.needsUpdate = true;
    }

    requestRenderRef.current();
  }, [projectedSeats, selectedCategoryId, selectedSeatSet, tierColors, seatColorMode, isSceneReady]);

  if (useSoftwareFallback) {
    return (
      <Stage3DSoftwareFallback
        venue={venue}
        projectedSeats={projectedSeats}
        categories={categories}
        tierColors={tierColors}
        selectedCategoryId={selectedCategoryId}
        selectedSeats={selectedSeats}
        onSelectSeat={onSelectSeat}
      />
    );
  }

  const activeCategoryName =
    categories.find((c) => c.id === selectedCategoryId)?.name || categories[0]?.name || 'Zona';

  const cameraModeSubtitle: Record<CameraMode, string> = {
    overview: 'Tampak Maket 3/4',
    seat:
      selectedSeats.length > 0
        ? `Sudut Pandang Kursi ${selectedSeats[selectedSeats.length - 1]}`
        : `Sudut Pandang ${activeCategoryName}`,
    stage: 'Tampak Simetris Panggung',
    balcony: 'Panorama Balkon Atas',
    organ: 'Organ Casavant & Balkon Paduan Suara',
  };

  const seatBannerInfo = hoveredSeatInfo || activeSeatInfo;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#141413] flex flex-col p-3 sm:p-4 gap-2.5'
          : 'space-y-2.5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4F3EF] border border-[#DFDDD6] px-2.5 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih sudut kamera 3D">
          <button
            type="button"
            onClick={() => selectCameraMode('overview')}
            aria-pressed={cameraMode === 'overview'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              cameraMode === 'overview'
                ? 'bg-[#D4FF2A] border-[#141413] text-[#141413] font-bold'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Maket Hall</span>
          </button>
          <button
            type="button"
            onClick={() => selectCameraMode('seat')}
            aria-pressed={cameraMode === 'seat'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              cameraMode === 'seat'
                ? 'bg-[#D4FF2A] border-[#141413] text-[#141413] font-bold'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {selectedSeats.length > 0
                ? `Kursi ${selectedSeats[selectedSeats.length - 1]}`
                : 'Pandangan Zona'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => selectCameraMode('stage')}
            aria-pressed={cameraMode === 'stage'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              cameraMode === 'stage'
                ? 'bg-[#D4FF2A] border-[#141413] text-[#141413] font-bold'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Panggung</span>
          </button>
          <button
            type="button"
            onClick={() => selectCameraMode('balcony')}
            aria-pressed={cameraMode === 'balcony'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              cameraMode === 'balcony'
                ? 'bg-[#D4FF2A] border-[#141413] text-[#141413] font-bold'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Balkon</span>
          </button>
          <button
            type="button"
            onClick={() => selectCameraMode('organ')}
            aria-pressed={cameraMode === 'organ'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              cameraMode === 'organ'
                ? 'bg-[#D4FF2A] border-[#141413] text-[#141413] font-bold'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Music className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Organ &amp; Choir</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSeatColorMode((m) => (m === 'zones' ? 'realistic' : 'zones'))}
            aria-pressed={seatColorMode === 'realistic'}
            title="Ubah tampilan warna kursi antara warna kategori tiket dan beludru asli hall"
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              seatColorMode === 'realistic'
                ? 'bg-[#141413] border-[#141413] text-[#D4FF2A]'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{seatColorMode === 'realistic' ? 'Warna Asli' : 'Warna Zona'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLowPowerMode((prev) => !prev)}
            aria-pressed={lowPowerMode}
            title="Matikan bayangan dan kurangi resolusi render agar lebih ringan di perangkat terbatas"
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
              lowPowerMode
                ? 'bg-[#141413] border-[#141413] text-[#D4FF2A]'
                : 'bg-white border-[#DFDDD6] text-[#141413] hover:border-[#141413]'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mode Ringan</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Buka pratinjau 3D layar penuh'}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141413] text-[#F4F3EF] hover:bg-[#2A2A28] border border-[#141413] rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF2A]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#D4FF2A]" aria-hidden="true" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#D4FF2A]" aria-hidden="true" />
                <span>Layar Penuh</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div
        className={`relative w-full border border-[#DFDDD6] bg-[#161210] overflow-hidden ${
          isFullscreen ? 'flex-1 min-h-0' : ''
        }`}
      >
        <div
          ref={containerRef}
          className={isFullscreen ? 'w-full h-full touch-none' : 'w-full h-[340px] sm:h-[440px] touch-none'}
          role="application"
          aria-label={`Pratinjau 3D panggung orkestra ${venue}`}
        />

        {!isSceneReady && (
          <div className="absolute inset-0 bg-[#161210] flex flex-col items-center justify-center gap-2.5 text-[#F4F3EF] z-10">
            <RefreshCw className="w-5 h-5 animate-spin text-[#D4FF2A]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wide">
              Mempersiapkan tekstur &amp; panggung 3D...
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute top-3 left-3 bg-[#141413]/85 border border-white/15 px-3 py-1.5 space-y-0.5 max-w-[calc(100%-6.5rem)]">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#D4FF2A] truncate">
            3D Concert Hall • {venue}
          </div>
          <div className="text-[11px] text-[#EAE8E1] font-medium truncate">
            {cameraModeSubtitle[cameraMode]}
          </div>
        </div>

        <div
          className="absolute top-3 right-3 flex flex-col gap-1"
          role="group"
          aria-label="Kontrol zoom dan reset kamera 3D"
        >
          <button
            type="button"
            onClick={() => handleZoomStep(0.82)}
            aria-label="Perbesar tampilan 3D"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center bg-[#141413]/90 text-[#F4F3EF] hover:bg-[#D4FF2A] hover:text-[#141413] border border-white/20 rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF2A]"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomStep(1.22)}
            aria-label="Perkecil tampilan 3D"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center bg-[#141413]/90 text-[#F4F3EF] hover:bg-[#D4FF2A] hover:text-[#141413] border border-white/20 rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF2A]"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Atur ulang posisi kamera 3D"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center bg-[#141413]/90 text-[#F4F3EF] hover:bg-[#D4FF2A] hover:text-[#141413] border border-white/20 rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF2A]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2">
          {seatBannerInfo ? (
            <div className="bg-[#141413]/92 border border-[#D4FF2A]/60 px-3 py-1.5 text-[11px] font-semibold text-[#F4F3EF]">
              {seatBannerInfo}
            </div>
          ) : (
            <div />
          )}
          <div className="hidden sm:block bg-[#141413]/85 border border-white/15 px-2.5 py-1 text-[10px] text-[#EAE8E1]">
            Seret: Putar &middot; Gulir: Zoom &middot; Klik Kursi: Pilih
          </div>
        </div>
      </div>
    </div>
  );
};

export default Stage3DPreview;
