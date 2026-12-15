import * as THREE from 'three';
import { computeOrganPipeHeights, computeSideBalconyProfile } from './stage3d-coords';
import type { HallTextureSet } from './stage3d-textures';

export interface HallBuildOptions {
  hallDepth: number;
  textures: HallTextureSet;
  lowPowerMode?: boolean;
}

export interface HallMaterialPalette {
  walnutMat: THREE.MeshStandardMaterial;
  verticalWoodMat: THREE.MeshStandardMaterial;
  walnutDarkMat: THREE.MeshStandardMaterial;
  slatDarkMat: THREE.MeshStandardMaterial;
  stagePineOakMat: THREE.MeshStandardMaterial;
  riserOakMat: THREE.MeshStandardMaterial;
  flutedMarbleMat: THREE.MeshStandardMaterial;
  ivoryTrimMat: THREE.MeshStandardMaterial;
  crimsonNicheMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  organSilverMat: THREE.MeshStandardMaterial;
  ebonyMat: THREE.MeshStandardMaterial;
  choirSeatMat: THREE.MeshStandardMaterial;
  warmGlowMat: THREE.MeshStandardMaterial;
  chandelierCrystalMat: THREE.MeshStandardMaterial;
  glassRailMat: THREE.MeshStandardMaterial;
  exitSignMat: THREE.MeshBasicMaterial;
  ceilingStagePanelMat: THREE.MeshStandardMaterial;
  ceilingHallPanelMat: THREE.MeshStandardMaterial;
  ceilingBeamMat: THREE.MeshStandardMaterial;
  ceilingBackingMat: THREE.MeshStandardMaterial;
  friezeDarkMat: THREE.MeshStandardMaterial;
  stepGlowMat: THREE.MeshBasicMaterial;
}

export function createSharedHallMaterials(textures: HallTextureSet): HallMaterialPalette {
  return {
    walnutMat: new THREE.MeshStandardMaterial({
      map: textures.walnutWallMap,
      bumpMap: textures.walnutWallBump,
      bumpScale: 0.05,
      roughness: 0.66,
      metalness: 0.05,
    }),
    verticalWoodMat: new THREE.MeshStandardMaterial({
      map: textures.verticalWoodMap,
      bumpMap: textures.verticalWoodBump,
      bumpScale: 0.05,
      roughness: 0.62,
      metalness: 0.05,
    }),
    walnutDarkMat: new THREE.MeshStandardMaterial({
      color: 0x3b2517,
      roughness: 0.78,
      metalness: 0.04,
    }),
    slatDarkMat: new THREE.MeshStandardMaterial({
      color: 0x18100b,
      roughness: 0.9,
      metalness: 0.02,
    }),
    stagePineOakMat: new THREE.MeshStandardMaterial({
      map: textures.oakFloorMap,
      bumpMap: textures.oakFloorBump,
      bumpScale: 0.03,
      color: 0xf4dfb9,
      roughness: 0.4,
      metalness: 0.06,
    }),
    riserOakMat: new THREE.MeshStandardMaterial({
      map: textures.oakFloorMap,
      bumpMap: textures.oakFloorBump,
      bumpScale: 0.028,
      color: 0xe7cfa6,
      roughness: 0.48,
      metalness: 0.05,
    }),
    flutedMarbleMat: new THREE.MeshStandardMaterial({
      map: textures.flutedColumnMap,
      bumpMap: textures.flutedColumnBump,
      bumpScale: 0.045,
      roughness: 0.42,
      metalness: 0.04,
    }),
    ivoryTrimMat: new THREE.MeshStandardMaterial({
      color: 0xeee8dc,
      roughness: 0.48,
      metalness: 0.04,
    }),
    crimsonNicheMat: new THREE.MeshStandardMaterial({
      color: 0x6b1f27,
      bumpMap: textures.velvetBump,
      bumpScale: 0.02,
      roughness: 0.86,
      metalness: 0.02,
    }),
    goldMat: new THREE.MeshStandardMaterial({
      color: 0xd9b056,
      roughness: 0.26,
      metalness: 0.8,
    }),
    copperMat: new THREE.MeshStandardMaterial({
      color: 0xc98249,
      roughness: 0.28,
      metalness: 0.76,
    }),
    organSilverMat: new THREE.MeshStandardMaterial({
      map: textures.organPipesMap,
      roughness: 0.22,
      metalness: 0.84,
    }),
    ebonyMat: new THREE.MeshStandardMaterial({
      color: 0x171616,
      roughness: 0.2,
      metalness: 0.14,
    }),
    choirSeatMat: new THREE.MeshStandardMaterial({
      color: 0x5d2732,
      roughness: 0.68,
      metalness: 0.05,
    }),
    warmGlowMat: new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: 0xffd894,
      emissiveIntensity: 1.45,
      roughness: 0.25,
    }),
    chandelierCrystalMat: new THREE.MeshStandardMaterial({
      color: 0xfff8e8,
      emissive: 0xffe4ad,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.25,
    }),
    glassRailMat: new THREE.MeshStandardMaterial({
      color: 0xdce6ed,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    }),
    exitSignMat: new THREE.MeshBasicMaterial({
      map: textures.exitSignMap,
    }),
    ceilingStagePanelMat: new THREE.MeshStandardMaterial({
      color: 0xf7e6c4,
      emissive: 0xffdca0,
      emissiveIntensity: 0.78,
      roughness: 0.52,
    }),
    ceilingHallPanelMat: new THREE.MeshStandardMaterial({
      color: 0x332117,
      roughness: 0.84,
      metalness: 0.04,
    }),
    ceilingBeamMat: new THREE.MeshStandardMaterial({
      color: 0x624431,
      roughness: 0.72,
      metalness: 0.04,
    }),
    ceilingBackingMat: new THREE.MeshStandardMaterial({
      map: textures.cofferedDarkMap,
      color: 0x2c1d15,
      roughness: 0.88,
      side: THREE.FrontSide,
    }),
    friezeDarkMat: new THREE.MeshStandardMaterial({
      color: 0x332219,
      roughness: 0.78,
      metalness: 0.05,
    }),
    stepGlowMat: new THREE.MeshBasicMaterial({ color: 0xf4cf7b }),
  };
}

function buildOrganTower(
  mats: HallMaterialPalette,
  x: number,
  z: number,
  baseY: number,
  pipeHeight: number,
  radius: number,
  pipeCount: number
): THREE.Group {
  const tower = new THREE.Group();
  tower.position.set(x, baseY, z);

  // Tapered wooden corbel supporting the projecting pipe tower
  const corbel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.05, radius * 0.45, 1.05, 14),
    mats.walnutMat
  );
  corbel.position.y = 0.52;
  tower.add(corbel);

  const lowerBand = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.1, radius * 1.1, 0.22, 14),
    mats.goldMat
  );
  lowerBand.position.y = 1.12;
  tower.add(lowerBand);

  const pipeGeo = new THREE.CylinderGeometry(radius * 0.13, radius * 0.115, pipeHeight, 8);
  const pipeInst = new THREE.InstancedMesh(pipeGeo, mats.copperMat, pipeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pipeCount; i++) {
    const a = -0.95 + (i / Math.max(1, pipeCount - 1)) * 1.9;
    dummy.position.set(Math.sin(a) * radius * 0.76, 1.2 + pipeHeight / 2, Math.cos(a) * radius * 0.76);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pipeInst.setMatrixAt(i, dummy.matrix);
  }
  pipeInst.instanceMatrix.needsUpdate = true;
  tower.add(pipeInst);

  const topY = 1.2 + pipeHeight;
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 1.02, 0.56, 14),
    mats.walnutMat
  );
  crown.position.y = topY + 0.26;
  tower.add(crown);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mats.walnutMat
  );
  dome.position.y = topY + 0.52;
  tower.add(dome);

  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, radius * 0.22, 0.48, 8),
    mats.goldMat
  );
  finial.position.y = topY + 1.12;
  tower.add(finial);

  return tower;
}

function buildOrganConsole(mats: HallMaterialPalette): THREE.Group {
  const consoleGroup = new THREE.Group();

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.18, 0.95), mats.walnutMat);
  cabinet.position.set(0, 0.59, 0);
  consoleGroup.add(cabinet);

  const stopJambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.35), mats.walnutDarkMat);
  stopJambLeft.position.set(-0.72, 0.92, 0.36);
  consoleGroup.add(stopJambLeft);

  const stopJambRight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.35), mats.walnutDarkMat);
  stopJambRight.position.set(0.72, 0.92, 0.36);
  consoleGroup.add(stopJambRight);

  // Four stepped manual keyboards
  for (let m = 0; m < 4; m++) {
    const manual = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.14), mats.ivoryTrimMat);
    manual.position.set(0, 0.78 + m * 0.085, 0.44 - m * 0.075);
    consoleGroup.add(manual);
  }

  const musicDesk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.04), mats.walnutDarkMat);
  musicDesk.position.set(0, 1.28, 0.12);
  musicDesk.rotation.x = -0.32;
  consoleGroup.add(musicDesk);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.38), mats.walnutMat);
  bench.position.set(0, 0.56, 0.86);
  consoleGroup.add(bench);

  [-0.5, 0.5].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.34), mats.walnutDarkMat);
    leg.position.set(bx, 0.28, 0.86);
    consoleGroup.add(leg);
  });

  return consoleGroup;
}

export function buildApseAndOrgan(
  group: THREE.Group,
  mats: HallMaterialPalette,
  textures: HallTextureSet,
  hallHalfW: number,
  apseCenterZ: number
): void {
  const apseRadius = hallHalfW;
  const dummy = new THREE.Object3D();

  // Lower vertical wood apse wall enclosing the choir loft up to the gallery ledge
  const lowerApseMat = mats.verticalWoodMat.clone();
  lowerApseMat.side = THREE.DoubleSide;
  const lowerApseWall = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius, apseRadius, 5.45, 48, 1, true, Math.PI * 0.5, Math.PI),
    lowerApseMat
  );
  lowerApseWall.position.set(0, 2.72, apseCenterZ);
  group.add(lowerApseWall);

  // Upper apse wall above the gallery ledge
  const upperApseMat = mats.walnutMat.clone();
  upperApseMat.side = THREE.DoubleSide;
  const upperApseWall = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius, apseRadius, 5.95, 48, 1, true, Math.PI * 0.5, Math.PI),
    upperApseMat
  );
  upperApseWall.position.set(0, 8.38, apseCenterZ);
  group.add(upperApseWall);

  // Continuous ivory cornice at the top of the apse and gallery ledge below the organ
  const topCorniceMat = mats.ivoryTrimMat.clone();
  topCorniceMat.side = THREE.DoubleSide;
  const apseTopCornice = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius - 0.16, apseRadius - 0.16, 0.36, 48, 1, true, Math.PI * 0.5, Math.PI),
    topCorniceMat
  );
  apseTopCornice.position.set(0, 10.65, apseCenterZ);
  group.add(apseTopCornice);

  const apseGalleryLedge = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius - 0.38, apseRadius - 0.25, 0.28, 48, 1, true, Math.PI * 0.5, Math.PI),
    topCorniceMat
  );
  apseGalleryLedge.position.set(0, 5.38, apseCenterZ);
  group.add(apseGalleryLedge);

  // Curved choir balcony matching the front step of computeSideBalconyProfile (innerR = 9.85, y = 2.55)
  const choirInnerR = hallHalfW - 3.15;
  const choirParapet = new THREE.Mesh(
    new THREE.CylinderGeometry(choirInnerR, choirInnerR, 0.96, 40, 1, true, Math.PI * 0.5, Math.PI),
    lowerApseMat
  );
  choirParapet.position.set(0, 3.03, apseCenterZ);
  group.add(choirParapet);

  const choirTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(choirInnerR - 0.06, choirInnerR - 0.06, 0.14, 40, 1, true, Math.PI * 0.5, Math.PI),
    topCorniceMat
  );
  choirTrim.position.set(0, 3.55, apseCenterZ);
  group.add(choirTrim);

  // Clear acoustic glass rail topping the choir parapet
  const choirGlassRail = new THREE.Mesh(
    new THREE.CylinderGeometry(choirInnerR - 0.04, choirInnerR - 0.04, 0.32, 40, 1, true, Math.PI * 0.5, Math.PI),
    mats.glassRailMat
  );
  choirGlassRail.position.set(0, 3.76, apseCenterZ);
  group.add(choirGlassRail);

  const choirFloorGeo = new THREE.RingGeometry(choirInnerR - 0.03, apseRadius, 40, 1, 0, Math.PI);
  choirFloorGeo.rotateX(-Math.PI / 2);
  const choirFloor = new THREE.Mesh(choirFloorGeo, mats.walnutDarkMat);
  choirFloor.position.set(0, 2.55, apseCenterZ);
  group.add(choirFloor);

  // Three curved tiered rows of choir seats via a single InstancedMesh
  const choirChairGeo = new THREE.BoxGeometry(0.52, 0.54, 0.44);
  const choirPerRow = 20;
  const choirRows = 3;
  const choirSeats = new THREE.InstancedMesh(choirChairGeo, mats.choirSeatMat, choirPerRow * choirRows);
  let choirIdx = 0;
  for (let row = 0; row < choirRows; row++) {
    const rad = choirInnerR + 0.65 + row * 0.72;
    for (let s = 0; s < choirPerRow; s++) {
      const ang = Math.PI * (0.56 + (s / (choirPerRow - 1)) * 0.88);
      // Leave central aisle bay open for the Casavant organ console on the back two rows
      const isConsoleSlot = row >= 1 && Math.abs(ang - Math.PI) < 0.12;
      const scale = isConsoleSlot ? 0 : 1;
      dummy.scale.set(scale, scale, scale);
      dummy.position.set(Math.sin(ang) * rad, 2.84 + row * 0.28, apseCenterZ + Math.cos(ang) * rad);
      dummy.rotation.set(0, ang + Math.PI, 0);
      dummy.updateMatrix();
      choirSeats.setMatrixAt(choirIdx++, dummy.matrix);
    }
  }
  choirSeats.instanceMatrix.needsUpdate = true;
  group.add(choirSeats);

  // Casavant organ console centered on the choir terrace
  const consoleObj = buildOrganConsole(mats);
  consoleObj.position.set(0, 3.12, apseCenterZ - (choirInnerR + 1.85));
  group.add(consoleObj);

  // Flanking golden musician statues and warm wall sconces along the choir wall
  [-4.6, 4.6].forEach((sx) => {
    const ang = Math.PI + Math.asin(sx / (apseRadius - 0.75));
    const px = Math.sin(ang) * (apseRadius - 0.75);
    const pz = apseCenterZ + Math.cos(ang) * (apseRadius - 0.75);

    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.52), mats.walnutDarkMat);
    ped.position.set(px, 3.45, pz);
    group.add(ped);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.05, 10), mats.goldMat);
    body.position.set(px, 4.3, pz);
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.goldMat);
    head.position.set(px, 4.95, pz);
    group.add(head);
  });

  [-2.35, 2.35].forEach((lx) => {
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.warmGlowMat);
    sconce.position.set(lx, 4.55, apseCenterZ - (apseRadius - 0.55));
    group.add(sconce);
  });

  // Organ fascia band carrying the six oval composer portraits
  const organFascia = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius - 0.65, apseRadius - 0.55, 1.15, 36, 1, true, Math.PI * 0.74, Math.PI * 0.52),
    upperApseMat
  );
  organFascia.position.set(0, 5.95, apseCenterZ);
  group.add(organFascia);

  const portraitAngles = [
    Math.PI * 0.81,
    Math.PI * 0.885,
    Math.PI * 0.96,
    Math.PI * 1.04,
    Math.PI * 1.115,
    Math.PI * 1.19,
  ];
  const portraitRad = apseRadius - 0.72;
  const frameGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18);
  frameGeo.rotateX(Math.PI / 2);
  const portraitDiskGeo = new THREE.CircleGeometry(0.35, 18);

  portraitAngles.forEach((ang, idx) => {
    const px = Math.sin(ang) * portraitRad;
    const pz = apseCenterZ + Math.cos(ang) * portraitRad;
    const facingY = ang + Math.PI;

    const frame = new THREE.Mesh(frameGeo, mats.goldMat);
    frame.scale.set(0.82, 1.12, 1);
    frame.position.set(px, 5.96, pz);
    frame.rotation.y = facingY;
    group.add(frame);

    const pMat = new THREE.MeshStandardMaterial({
      map: textures.composerPortraits[idx % textures.composerPortraits.length],
      roughness: 0.55,
      metalness: 0.05,
    });
    const portrait = new THREE.Mesh(portraitDiskGeo, pMat);
    portrait.scale.set(0.82, 1.12, 1);
    portrait.position.set(
      Math.sin(ang) * (portraitRad - 0.05),
      5.96,
      apseCenterZ + Math.cos(ang) * (portraitRad - 0.05)
    );
    portrait.rotation.y = facingY;
    group.add(portrait);
  });

  // Dark acoustic chamber behind the vertical wooden grille slats of the organ
  const organChamberMat = mats.slatDarkMat.clone();
  organChamberMat.side = THREE.DoubleSide;
  const organChamber = new THREE.Mesh(
    new THREE.CylinderGeometry(apseRadius - 0.25, apseRadius - 0.25, 4.2, 32, 1, true, Math.PI * 0.74, Math.PI * 0.52),
    organChamberMat
  );
  organChamber.position.set(0, 8.55, apseCenterZ);
  group.add(organChamber);

  // Vertical wooden grille slats behind the Casavant pipes (single InstancedMesh)
  const slatCount = 86;
  const slatGeo = new THREE.BoxGeometry(0.065, 4.05, 0.14);
  const slatsMesh = new THREE.InstancedMesh(slatGeo, mats.walnutMat, slatCount);
  const slatRad = apseRadius - 0.45;
  for (let i = 0; i < slatCount; i++) {
    const t = i / (slatCount - 1);
    const ang = Math.PI * (0.75 + t * 0.5);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(Math.sin(ang) * slatRad, 8.52, apseCenterZ + Math.cos(ang) * slatRad);
    dummy.rotation.set(0, ang + Math.PI, 0);
    dummy.updateMatrix();
    slatsMesh.setMatrixAt(i, dummy.matrix);
  }
  slatsMesh.instanceMatrix.needsUpdate = true;
  group.add(slatsMesh);

  // Symmetrical Casavant pipes split into silver tin (center & outer wings) and warm copper (mid spans)
  const totalPipes = 57;
  const heights = computeOrganPipeHeights(totalPipes);
  const silverIndices: number[] = [];
  const copperIndices: number[] = [];
  for (let i = 0; i < totalPipes; i++) {
    const d = Math.abs(i / (totalPipes - 1) - 0.5) * 2;
    if (d < 0.15 || d > 0.56) {
      silverIndices.push(i);
    } else {
      copperIndices.push(i);
    }
  }

  const pipeGeo = new THREE.CylinderGeometry(0.072, 0.064, 1, 10);
  const pipeRad = apseRadius - 0.85;
  const silverPipes = new THREE.InstancedMesh(pipeGeo, mats.organSilverMat, silverIndices.length);
  silverIndices.forEach((pipeIdx, instIdx) => {
    const t = pipeIdx / (totalPipes - 1);
    const ang = Math.PI * (0.77 + t * 0.46);
    const h = heights[pipeIdx];
    dummy.position.set(Math.sin(ang) * pipeRad, 6.52 + h / 2, apseCenterZ + Math.cos(ang) * pipeRad);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    silverPipes.setMatrixAt(instIdx, dummy.matrix);
  });
  silverPipes.instanceMatrix.needsUpdate = true;
  group.add(silverPipes);

  const copperPipes = new THREE.InstancedMesh(pipeGeo, mats.copperMat, copperIndices.length);
  copperIndices.forEach((pipeIdx, instIdx) => {
    const t = pipeIdx / (totalPipes - 1);
    const ang = Math.PI * (0.77 + t * 0.46);
    const h = heights[pipeIdx];
    dummy.position.set(Math.sin(ang) * pipeRad, 6.52 + h / 2, apseCenterZ + Math.cos(ang) * pipeRad);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    copperPipes.setMatrixAt(instIdx, dummy.matrix);
  });
  copperPipes.instanceMatrix.needsUpdate = true;
  group.add(copperPipes);

  // Twin outer pipe towers on each flank plus two inner domed towers
  const towerSpecs = [
    { ang: Math.PI * 0.76, rad: apseRadius - 1.35, baseY: 5.55, pipeH: 3.1, r: 0.62, count: 6 },
    { ang: Math.PI * 0.8, rad: apseRadius - 1.5, baseY: 5.35, pipeH: 3.75, r: 0.78, count: 7 },
    { ang: Math.PI * 0.915, rad: apseRadius - 1.15, baseY: 6.1, pipeH: 2.15, r: 0.46, count: 5 },
    { ang: Math.PI * 1.085, rad: apseRadius - 1.15, baseY: 6.1, pipeH: 2.15, r: 0.46, count: 5 },
    { ang: Math.PI * 1.2, rad: apseRadius - 1.5, baseY: 5.35, pipeH: 3.75, r: 0.78, count: 7 },
    { ang: Math.PI * 1.24, rad: apseRadius - 1.35, baseY: 5.55, pipeH: 3.1, r: 0.62, count: 6 },
  ];
  towerSpecs.forEach((t) => {
    const tx = Math.sin(t.ang) * t.rad;
    const tz = apseCenterZ + Math.cos(t.ang) * t.rad;
    group.add(buildOrganTower(mats, tx, tz, t.baseY, t.pipeH, t.r, t.count));
  });
}

export function buildGrandChandelier(
  group: THREE.Group,
  mats: HallMaterialPalette,
  lowPowerMode = false
): void {
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 9.25, -2.6);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.05, 6), mats.goldMat);
  rod.position.y = 1.05;
  chandelier.add(rod);

  const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.warmGlowMat);
  coreGlow.position.y = -0.1;
  chandelier.add(coreGlow);

  // Concentric crystal tiers rendered with a single InstancedMesh
  const tiers = lowPowerMode
    ? [
        { y: 0.18, r: 0.82, n: 12, sy: 0.34 },
        { y: -0.22, r: 0.54, n: 8, sy: 0.28 },
        { y: -0.58, r: 0.24, n: 6, sy: 0.22 },
      ]
    : [
        { y: 0.32, r: 0.96, n: 18, sy: 0.36 },
        { y: -0.04, r: 0.74, n: 14, sy: 0.32 },
        { y: -0.38, r: 0.48, n: 10, sy: 0.28 },
        { y: -0.68, r: 0.22, n: 6, sy: 0.24 },
      ];

  const totalCrystals = tiers.reduce((sum, tier) => sum + tier.n, 0);
  const crystalGeo = new THREE.OctahedronGeometry(0.11, 0);
  const crystals = new THREE.InstancedMesh(crystalGeo, mats.chandelierCrystalMat, totalCrystals);
  const dummy = new THREE.Object3D();
  let cIdx = 0;

  tiers.forEach((tier) => {
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(tier.r, 0.02, 6, 20), mats.goldMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = tier.y + 0.08;
    chandelier.add(brassRing);

    for (let i = 0; i < tier.n; i++) {
      const a = (i / tier.n) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * tier.r, tier.y, Math.sin(a) * tier.r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(0.7, tier.sy / 0.11, 0.7);
      dummy.updateMatrix();
      crystals.setMatrixAt(cIdx++, dummy.matrix);
    }
  });
  crystals.instanceMatrix.needsUpdate = true;
  chandelier.add(crystals);

  const finialDrop = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.chandelierCrystalMat);
  finialDrop.position.y = -0.94;
  finialDrop.scale.set(0.75, 1.5, 0.75);
  chandelier.add(finialDrop);

  group.add(chandelier);
}

function buildGrandPiano(mats: HallMaterialPalette): THREE.Group {
  const piano = new THREE.Group();

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.78, -1.25);
  bodyShape.lineTo(0.78, -1.25);
  bodyShape.lineTo(0.78, 0.25);
  bodyShape.bezierCurveTo(0.78, 0.72, 0.32, 0.78, 0.12, 1.15);
  bodyShape.bezierCurveTo(-0.18, 1.48, -0.78, 1.25, -0.78, 0.7);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, mats.ebonyMat);
  body.position.y = 1.06;
  body.castShadow = true;
  body.receiveShadow = true;
  piano.add(body);

  const lidGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.04, bevelEnabled: false });
  lidGeo.rotateX(Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, mats.ebonyMat);
  lid.position.set(-0.74, 1.09, 0);
  lid.rotation.z = -0.52;
  lid.castShadow = true;
  piano.add(lid);

  const propStick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.82, 8), mats.goldMat);
  propStick.position.set(0.32, 1.38, -0.1);
  propStick.rotation.z = 0.22;
  piano.add(propStick);

  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.24), mats.ivoryTrimMat);
  keys.position.set(0, 0.85, -1.28);
  piano.add(keys);

  [
    [-0.62, -1.05],
    [0.62, -1.05],
    [-0.28, 0.92],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.032, 0.72, 10), mats.ebonyMat);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    piano.add(leg);
  });

  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.38), mats.ebonyMat);
  bench.position.set(0, 0.52, -1.78);
  piano.add(bench);

  return piano;
}

export function buildStageAndOrchestra(group: THREE.Group, mats: HallMaterialPalette): void {
  const stageShape = new THREE.Shape();
  // Extend back edge to -7.2 so all four concentric orchestra risers sit fully on the stage deck
  stageShape.moveTo(-10.8, -7.2);
  stageShape.lineTo(10.8, -7.2);
  stageShape.lineTo(10.8, -1.6);
  stageShape.quadraticCurveTo(0, 1.05, -10.8, -1.6);
  stageShape.closePath();

  const stageGeo = new THREE.ExtrudeGeometry(stageShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  stageGeo.rotateX(Math.PI / 2);
  const stageMesh = new THREE.Mesh(stageGeo, mats.stagePineOakMat);
  stageMesh.position.set(0, 0.72, 0);
  stageMesh.receiveShadow = true;
  stageMesh.castShadow = true;
  group.add(stageMesh);

  // Brass apron lip and low front audience barrier rail (per reference photos)
  const apronCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-10.75, 0.74, -1.6),
    new THREE.Vector3(0, 0.74, 1.02),
    new THREE.Vector3(10.75, 0.74, -1.6)
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(apronCurve, 40, 0.035, 8, false), mats.goldMat));

  const barrierCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-10.4, 0.68, -1.25),
    new THREE.Vector3(0, 0.68, 1.42),
    new THREE.Vector3(10.4, 0.68, -1.25)
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(barrierCurve, 36, 0.028, 8, false), mats.goldMat));

  const postGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.68, 6);
  const postCount = 13;
  const barrierPosts = new THREE.InstancedMesh(postGeo, mats.walnutDarkMat, postCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const pt = barrierCurve.getPoint(i / (postCount - 1));
    dummy.position.set(pt.x, 0.34, pt.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    barrierPosts.setMatrixAt(i, dummy.matrix);
  }
  barrierPosts.instanceMatrix.needsUpdate = true;
  group.add(barrierPosts);

  // Side access stairs flanking the front stage apron
  [-1, 1].forEach((side) => {
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.42), mats.riserOakMat);
      step.position.set(side * 10.65, 0.11 + st * 0.22, -1.05 - st * 0.34);
      step.receiveShadow = true;
      group.add(step);
    }
  });

  // Four curved orchestra risers matching the concentric stage terraces
  for (let step = 0; step < 4; step++) {
    const outerR = 10.4 - step * 0.72;
    const innerR = outerR - 0.85;
    const riserShape = new THREE.Shape();
    const segments = 24;
    const startAng = Math.PI * 1.12;
    const endAng = Math.PI * 1.88;

    for (let i = 0; i <= segments; i++) {
      const a = startAng + (i / segments) * (endAng - startAng);
      const px = Math.cos(a) * outerR;
      const py = Math.sin(a) * (outerR * 0.56) - 1.25;
      if (i === 0) riserShape.moveTo(px, py);
      else riserShape.lineTo(px, py);
    }
    for (let i = segments; i >= 0; i--) {
      const a = startAng + (i / segments) * (endAng - startAng);
      const px = Math.cos(a) * innerR;
      const py = Math.sin(a) * (innerR * 0.56) - 1.25;
      riserShape.lineTo(px, py);
    }
    riserShape.closePath();

    const stepH = 0.2 * (4 - step);
    const riserGeo = new THREE.ExtrudeGeometry(riserShape, { depth: stepH, bevelEnabled: false });
    riserGeo.rotateX(Math.PI / 2);
    const riserMesh = new THREE.Mesh(riserGeo, mats.riserOakMat);
    riserMesh.position.set(0, 0.72 + stepH, 0.35);
    riserMesh.receiveShadow = true;
    riserMesh.castShadow = true;
    group.add(riserMesh);
  }

  // Two-tier conductor podium with brass trim and score stand
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.12), mats.ebonyMat);
  podiumBase.position.set(0, 0.79, -0.55);
  podiumBase.castShadow = true;
  podiumBase.receiveShadow = true;
  group.add(podiumBase);

  const podiumTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.88), mats.walnutMat);
  podiumTop.position.set(0, 0.94, -0.55);
  podiumTop.castShadow = true;
  group.add(podiumTop);

  const conductorStand = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.04), mats.ebonyMat);
  conductorStand.position.set(0, 1.62, -0.95);
  conductorStand.rotation.x = -0.45;
  group.add(conductorStand);

  const conductorPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.72, 8), mats.ebonyMat);
  conductorPole.position.set(0, 1.28, -0.95);
  group.add(conductorPole);

  const grandPiano = buildGrandPiano(mats);
  grandPiano.position.set(-2.35, 0.72, -1.95);
  grandPiano.rotation.y = 0.42;
  group.add(grandPiano);

  // Four copper timpani with tripod legs seated solidly on riser step 1 (y = 1.32, z = -5.45)
  const timpaniFloorY = 1.32;
  [-1.35, -0.45, 0.45, 1.35].forEach((tx, idx) => {
    const r = 0.31 + (idx % 2) * 0.04;
    const tz = -5.45;
    const kettle = new THREE.Mesh(
      new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68),
      mats.copperMat
    );
    kettle.position.set(tx, timpaniFloorY + 0.52, tz);
    kettle.castShadow = true;
    group.add(kettle);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.04, 14), mats.ivoryTrimMat);
    head.position.set(tx, timpaniFloorY + 0.68, tz);
    group.add(head);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, 0.025, 6, 12), mats.ebonyMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.set(tx, timpaniFloorY + 0.03, tz);
    group.add(baseRing);

    for (let legIdx = 0; legIdx < 3; legIdx++) {
      const la = (legIdx / 3) * Math.PI * 2 + Math.PI / 6;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.52, 6), mats.ebonyMat);
      leg.position.set(tx + Math.cos(la) * r * 0.72, timpaniFloorY + 0.26, tz + Math.sin(la) * r * 0.72);
      group.add(leg);
    }
  });

  // Musician stands & orchestra chairs via InstancedMesh
  const standCount = 24;
  const standHeadGeo = new THREE.BoxGeometry(0.42, 0.3, 0.03);
  const sheetGeo = new THREE.PlaneGeometry(0.36, 0.24);
  const standPoleGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.76, 6);
  const orchChairGeo = new THREE.BoxGeometry(0.44, 0.42, 0.42);

  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ee, roughness: 0.9 });
  const navyCushionMat = new THREE.MeshStandardMaterial({ color: 0x25324c, roughness: 0.75 });

  const standHeads = new THREE.InstancedMesh(standHeadGeo, mats.ebonyMat, standCount);
  const standSheets = new THREE.InstancedMesh(sheetGeo, sheetMat, standCount);
  const standPoles = new THREE.InstancedMesh(standPoleGeo, mats.ebonyMat, standCount);
  const orchChairs = new THREE.InstancedMesh(orchChairGeo, navyCushionMat, standCount);

  for (let i = 0; i < standCount; i++) {
    const ring = i < 10 ? 0 : 1;
    const idxInRing = ring === 0 ? i : i - 10;
    const totalInRing = ring === 0 ? 10 : 14;
    const angle = Math.PI * (0.12 + (idxInRing / (totalInRing - 1)) * 0.76);
    const radius = ring === 0 ? 3.45 : 5.35;
    const sx = Math.cos(angle) * radius;
    const sz = -0.8 - Math.sin(angle) * (radius * 0.54);
    const sy = 0.72;

    const isPianoOverlap = sx < -1.1 && sx > -3.5 && sz < -0.9 && sz > -3.2;
    const scale = isPianoOverlap ? 0 : 1;

    dummy.scale.set(scale, scale, scale);
    dummy.position.set(sx, sy + 0.74, sz);
    dummy.rotation.set(-0.42, -angle + Math.PI / 2, 0);
    dummy.updateMatrix();
    standHeads.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, sy + 0.75, sz + 0.02);
    dummy.updateMatrix();
    standSheets.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, sy + 0.38, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    standPoles.setMatrixAt(i, dummy.matrix);

    const cx = Math.cos(angle) * (radius + 0.65);
    const cz = -0.8 - Math.sin(angle) * ((radius + 0.65) * 0.54);
    dummy.position.set(cx, sy + 0.24, cz);
    dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    dummy.updateMatrix();
    orchChairs.setMatrixAt(i, dummy.matrix);
  }
  standHeads.instanceMatrix.needsUpdate = true;
  standSheets.instanceMatrix.needsUpdate = true;
  standPoles.instanceMatrix.needsUpdate = true;
  orchChairs.instanceMatrix.needsUpdate = true;
  group.add(standHeads, standSheets, standPoles, orchChairs);
}

function createArchedNicheGeometry(width: number, rectHeight: number, depth: number): THREE.ExtrudeGeometry {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, rectHeight);
  shape.absarc(0, rectHeight, halfW, 0, Math.PI, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 16,
  });
  // Center along Z extrusion so rotation places it cleanly flush with the side wall
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function buildSideArchitecture(
  group: THREE.Group,
  mats: HallMaterialPalette,
  textures: HallTextureSet,
  hallHalfW: number,
  wallStartZ: number,
  backZ: number
): void {
  const wallLen = backZ - wallStartZ;
  const wallCenterZ = (backZ + wallStartZ) / 2;
  const profile = computeSideBalconyProfile(wallStartZ, backZ);
  const dummy = new THREE.Object3D();

  const bayCount = 5;
  const baySpan = (wallLen - 1.6) / (bayCount - 1);
  const totalCols = bayCount * 2;
  const totalNiches = (bayCount - 1) * 2;
  const totalDoors = 4 * 2;
  const totalFriezeLamps = bayCount * 2;

  // Shared instanced meshes for all repeated side-wall classical elements
  const colBaseInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.36, 0.86), mats.ivoryTrimMat, totalCols);
  const colShaftInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.31, 0.35, 4.45, 14),
    mats.flutedMarbleMat,
    totalCols
  );
  const colCapNeckInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.46, 0.32, 0.34, 12),
    mats.ivoryTrimMat,
    totalCols
  );
  const colCapAbacusInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.98, 0.24, 0.98),
    mats.ivoryTrimMat,
    totalCols
  );

  const archFrameGeo = createArchedNicheGeometry(1.92, 2.7, 0.18);
  const archInnerGeo = createArchedNicheGeometry(1.52, 2.48, 0.22);
  const archFrameInst = new THREE.InstancedMesh(archFrameGeo, mats.ivoryTrimMat, totalNiches);
  const archInnerInst = new THREE.InstancedMesh(archInnerGeo, mats.crimsonNicheMat, totalNiches);
  const plinthInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 1.05, 0.96), mats.ivoryTrimMat, totalNiches);
  const plinthCapInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.72, 0.12, 1.06),
    mats.ivoryTrimMat,
    totalNiches
  );

  // Sculpted classical golden musician statues (draped skirt, torso, head, instrument silhouette)
  const statueSkirtInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.96, 10),
    mats.goldMat,
    totalNiches
  );
  const statueTorsoInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.12, 0.44, 10),
    mats.goldMat,
    totalNiches
  );
  const statueHeadInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 10, 10), mats.goldMat, totalNiches);
  const statueInstrInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.11, 0.76, 8),
    mats.goldMat,
    totalNiches
  );

  const doorFrameInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.65, 1.05), mats.walnutMat, totalDoors);
  const doorPanelInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 1.48, 0.84),
    mats.walnutDarkMat,
    totalDoors
  );
  const friezeLampInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12),
    mats.warmGlowMat,
    totalFriezeLamps
  );

  const sideChairGeo = new THREE.BoxGeometry(0.52, 0.54, 0.44);
  const seatsPerSide = 16;
  const sideBalcSeats = new THREE.InstancedMesh(sideChairGeo, mats.choirSeatMat, seatsPerSide * 2);

  const plinthPortraitGeo = new THREE.CircleGeometry(0.24, 14);
  let colIdx = 0;
  let nicheIdx = 0;
  let doorIdx = 0;
  let lampIdx = 0;
  let seatIdx = 0;

  [-1, 1].forEach((side) => {
    const wx = side * hallHalfW;

    // Lower vertical wood auditorium/corridor wall up to the gallery ledge
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.38, wallLen), mats.verticalWoodMat);
    lowerWall.position.set(wx, 2.69, wallCenterZ);
    lowerWall.receiveShadow = true;
    group.add(lowerWall);

    // Upper horizontal walnut wall behind the columns and arched niches
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.4, wallLen), mats.walnutMat);
    upperWall.position.set(wx, 8.05, wallCenterZ);
    group.add(upperWall);

    // Gallery ledge, upper cornice, and recessed dark frieze band
    const galleryLedge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, wallLen), mats.ivoryTrimMat);
    galleryLedge.position.set(wx - side * 0.32, 5.38, wallCenterZ);
    group.add(galleryLedge);

    const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, wallLen), mats.ivoryTrimMat);
    upperCornice.position.set(wx - side * 0.3, 10.65, wallCenterZ);
    group.add(upperCornice);

    const friezeBand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, wallLen), mats.friezeDarkMat);
    friezeBand.position.set(wx - side * 0.42, 11.02, wallCenterZ);
    group.add(friezeBand);

    // Stepped & inward-jogging wrap-around side balcony built flush from computeSideBalconyProfile
    const buildSlopedRibbon = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      height: number,
      thickness: number,
      mat: THREE.Material
    ) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const ribShape = new THREE.Shape();
      ribShape.moveTo(0, ay);
      ribShape.lineTo(len, by);
      ribShape.lineTo(len, by + height);
      ribShape.lineTo(0, ay + height);
      ribShape.closePath();

      const geo = new THREE.ExtrudeGeometry(ribShape, { depth: thickness, bevelEnabled: false });
      geo.translate(0, 0, -thickness / 2);
      // Map local +X along the segment direction (from A to B) in XZ
      geo.rotateY(-Math.PI / 2 + yaw);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(ax, 0, az);
      return mesh;
    };

    const buildSlopedDeck = (
      wallX: number,
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      thickness: number,
      mat: THREE.Material
    ) => {
      const verts = new Float32Array([
        // Top quad (wallA, innerA, innerB, wallB)
        wallX, ay, az,
        ax, ay, az,
        bx, by, bz,
        wallX, by, bz,
        // Bottom quad offset by -thickness
        wallX, ay - thickness, az,
        ax, ay - thickness, az,
        bx, by - thickness, bz,
        wallX, by - thickness, bz,
      ]);
      const baseIndices = [
        0, 1, 2, 0, 2, 3,
        4, 6, 5, 4, 7, 6,
        1, 5, 6, 1, 6, 2,
        0, 3, 7, 0, 7, 4,
        0, 4, 5, 0, 5, 1,
        3, 2, 6, 3, 6, 7,
      ];
      // Flip triangle winding on the left wall (side < 0) so outward normals stay positive
      const indices =
        side > 0
          ? baseIndices
          : baseIndices.map((_, i) => {
              const triStart = Math.floor(i / 3) * 3;
              const offset = i % 3;
              if (offset === 1) return baseIndices[triStart + 2];
              if (offset === 2) return baseIndices[triStart + 1];
              return baseIndices[triStart];
            });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return mesh;
    };

    for (let seg = 0; seg < profile.length - 1; seg++) {
      const a = profile[seg];
      const b = profile[seg + 1];
      const ax = wx - side * a.xOffset;
      const bx = wx - side * b.xOffset;

      group.add(buildSlopedDeck(wx, ax, a.y, a.z, bx, b.y, b.z, 0.34, mats.walnutDarkMat));
      group.add(buildSlopedRibbon(ax, a.y, a.z, bx, b.y, b.z, 0.96, 0.24, mats.verticalWoodMat));
      group.add(buildSlopedRibbon(ax, a.y + 0.96, a.z, bx, b.y + 0.96, b.z, 0.14, 0.32, mats.ivoryTrimMat));
      group.add(buildSlopedRibbon(ax, a.y + 1.1, a.z, bx, b.y + 1.1, b.z, 0.3, 0.05, mats.glassRailMat));
    }

    // Side balcony seats distributed along the stepped profile
    for (let s = 0; s < seatsPerSide; s++) {
      const t = (s + 0.5) / seatsPerSide;
      const sz = wallStartZ + 0.8 + t * (wallLen - 1.6);
      let xOff = profile[profile.length - 1].xOffset;
      let sy = profile[profile.length - 1].y;
      for (let seg = 0; seg < profile.length - 1; seg++) {
        const a = profile[seg];
        const b = profile[seg + 1];
        if (sz >= a.z && sz <= b.z) {
          const u = (sz - a.z) / Math.max(0.001, b.z - a.z);
          xOff = a.xOffset + (b.xOffset - a.xOffset) * u;
          sy = a.y + (b.y - a.y) * u;
          break;
        }
      }
      dummy.scale.set(0.95, 0.95, 0.95);
      dummy.position.set(wx - side * (xOff - 1.05), sy + 0.36, sz);
      dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
      dummy.updateMatrix();
      sideBalcSeats.setMatrixAt(seatIdx++, dummy.matrix);
    }

    // Recessed wooden corridor doors along the balcony back wall
    for (let d = 0; d < 4; d++) {
      const dz = wallStartZ + 2.2 + d * ((wallLen - 4.2) / 3);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(wx - side * 0.24, 4.32, dz);
      dummy.updateMatrix();
      doorFrameInst.setMatrixAt(doorIdx, dummy.matrix);

      dummy.position.set(wx - side * 0.27, 4.3, dz);
      dummy.updateMatrix();
      doorPanelInst.setMatrixAt(doorIdx, dummy.matrix);
      doorIdx++;
    }

    // Five Corinthian columns, four arched crimson niches with plinth portraits & golden statues, and frieze downlights
    for (let b = 0; b < bayCount; b++) {
      const bz = wallStartZ + 0.8 + b * baySpan;
      const colX = wx - side * 0.48;

      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(colX, 5.7, bz);
      dummy.updateMatrix();
      colBaseInst.setMatrixAt(colIdx, dummy.matrix);

      dummy.position.set(colX, 8.1, bz);
      dummy.updateMatrix();
      colShaftInst.setMatrixAt(colIdx, dummy.matrix);

      dummy.position.set(colX, 10.22, bz);
      dummy.updateMatrix();
      colCapNeckInst.setMatrixAt(colIdx, dummy.matrix);

      dummy.position.set(colX, 10.46, bz);
      dummy.updateMatrix();
      colCapAbacusInst.setMatrixAt(colIdx, dummy.matrix);
      colIdx++;

      dummy.position.set(wx - side * 0.55, 10.8, bz);
      dummy.updateMatrix();
      friezeLampInst.setMatrixAt(lampIdx++, dummy.matrix);

      if (b < bayCount - 1) {
        const nicheZ = bz + baySpan / 2;
        const rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;

        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(wx - side * 0.22, 5.82, nicheZ);
        dummy.updateMatrix();
        archFrameInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.position.set(wx - side * 0.25, 5.95, nicheZ);
        dummy.updateMatrix();
        archInnerInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.rotation.set(0, 0, 0);
        dummy.position.set(wx - side * 0.44, 6.45, nicheZ);
        dummy.updateMatrix();
        plinthInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.position.set(wx - side * 0.44, 7.02, nicheZ);
        dummy.updateMatrix();
        plinthCapInst.setMatrixAt(nicheIdx, dummy.matrix);

        // Oval composer portrait medallion mounted on the plinth face
        const pMat = new THREE.MeshStandardMaterial({
          map: textures.composerPortraits[(b + (side > 0 ? 0 : 3)) % textures.composerPortraits.length],
          roughness: 0.55,
        });
        const plinthPortrait = new THREE.Mesh(plinthPortraitGeo, pMat);
        plinthPortrait.scale.set(0.84, 1.08, 1);
        plinthPortrait.position.set(wx - side * 0.77, 6.48, nicheZ);
        plinthPortrait.rotation.y = rotY;
        group.add(plinthPortrait);

        // Sculpted golden musician statue standing on the plinth
        const stX = wx - side * 0.46;
        dummy.position.set(stX, 7.56, nicheZ);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        statueSkirtInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.position.set(stX, 8.24, nicheZ);
        dummy.updateMatrix();
        statueTorsoInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.position.set(stX, 8.6, nicheZ);
        dummy.updateMatrix();
        statueHeadInst.setMatrixAt(nicheIdx, dummy.matrix);

        dummy.position.set(stX - side * 0.14, 8.05, nicheZ + 0.14);
        dummy.rotation.set(0.32, 0, side * 0.28);
        dummy.updateMatrix();
        statueInstrInst.setMatrixAt(nicheIdx, dummy.matrix);

        nicheIdx++;
      }
    }
  });

  [
    colBaseInst,
    colShaftInst,
    colCapNeckInst,
    colCapAbacusInst,
    archFrameInst,
    archInnerInst,
    plinthInst,
    plinthCapInst,
    statueSkirtInst,
    statueTorsoInst,
    statueHeadInst,
    statueInstrInst,
    doorFrameInst,
    doorPanelInst,
    friezeLampInst,
    sideBalcSeats,
  ].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  });
}

export function buildCeilingAndLights(
  group: THREE.Group,
  mats: HallMaterialPalette,
  hallHalfW: number,
  apseCenterZ: number,
  backZ: number,
  lowPowerMode = false
): void {
  const zMin = apseCenterZ - hallHalfW;
  const totalLen = backZ - zMin + 1;
  const centerZ = (backZ + zMin) / 2;

  // FrontSide ceiling backing faces downward so top-down orbit cameras remain unobstructed
  const ceilingBacking = new THREE.Mesh(new THREE.PlaneGeometry(hallHalfW * 2, totalLen), mats.ceilingBackingMat);
  ceilingBacking.position.set(0, 11.34, centerZ);
  ceilingBacking.rotation.x = Math.PI / 2;
  group.add(ceilingBacking);

  // Real 3D diamond coffered grid (45-degree rotated recessed panels + beam ribs)
  const step = lowPowerMode ? 4.4 : 3.4;
  const stageCells: [number, number][] = [];
  const hallCells: [number, number][] = [];

  for (let cz = zMin + 2.2; cz <= backZ - 1.2; cz += step) {
    for (let cx = -hallHalfW + 1.8; cx <= hallHalfW - 1.8; cx += step) {
      // Keep diamond cells inside the curved apse boundary when behind wallStartZ
      if (cz < apseCenterZ) {
        const distFromApse = Math.hypot(cx, cz - apseCenterZ);
        if (distFromApse > hallHalfW - 1.4) continue;
      }
      if (cz < 4.5) {
        stageCells.push([cx, cz]);
      } else {
        hallCells.push([cx, cz]);
      }
    }
  }

  const allCells = [...stageCells, ...hallCells];
  const panelSize = step * 0.56;
  const edgeOffset = panelSize * 0.52;
  const beamLen = panelSize * 1.06;
  const dummy = new THREE.Object3D();

  // Four perimeter ribs framing each diamond skylight panel (never crossing the panel center)
  const beamGeo = new THREE.BoxGeometry(beamLen, 0.32, 0.22);
  const beamInst = new THREE.InstancedMesh(beamGeo, mats.ceilingBeamMat, allCells.length * 4);
  const diag = Math.SQRT1_2 * edgeOffset;
  let bIdx = 0;
  allCells.forEach(([cx, cz]) => {
    dummy.scale.set(1, 1, 1);

    // NE and SW perimeter beams (rotated -45deg)
    dummy.rotation.set(0, -Math.PI / 4, 0);
    dummy.position.set(cx + diag, 11.06, cz - diag);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);

    dummy.position.set(cx - diag, 11.06, cz + diag);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);

    // NW and SE perimeter beams (rotated +45deg)
    dummy.rotation.set(0, Math.PI / 4, 0);
    dummy.position.set(cx - diag, 11.06, cz - diag);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);

    dummy.position.set(cx + diag, 11.06, cz + diag);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);
  });
  beamInst.instanceMatrix.needsUpdate = true;
  group.add(beamInst);

  const panelGeo = new THREE.PlaneGeometry(panelSize, panelSize);
  panelGeo.rotateX(Math.PI / 2);

  if (stageCells.length > 0) {
    const stagePanels = new THREE.InstancedMesh(panelGeo, mats.ceilingStagePanelMat, stageCells.length);
    stageCells.forEach(([cx, cz], idx) => {
      dummy.scale.set(1, 1, 1);
      dummy.position.set(cx, 11.28, cz);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.updateMatrix();
      stagePanels.setMatrixAt(idx, dummy.matrix);
    });
    stagePanels.instanceMatrix.needsUpdate = true;
    group.add(stagePanels);
  }

  if (hallCells.length > 0) {
    const hallPanels = new THREE.InstancedMesh(panelGeo, mats.ceilingHallPanelMat, hallCells.length);
    hallCells.forEach(([cx, cz], idx) => {
      dummy.scale.set(1, 1, 1);
      dummy.position.set(cx, 11.26, cz);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.updateMatrix();
      hallPanels.setMatrixAt(idx, dummy.matrix);
    });
    hallPanels.instanceMatrix.needsUpdate = true;
    group.add(hallPanels);
  }

  // Nine stepped concentric circular recessed downlights curving above the stage apse
  const lampCount = 9;
  const outerRingGeo = new THREE.TorusGeometry(0.54, 0.08, 8, 18);
  outerRingGeo.rotateX(Math.PI / 2);
  const lampCoreGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 14);
  const outerRings = new THREE.InstancedMesh(outerRingGeo, mats.ivoryTrimMat, lampCount);
  const lampCores = new THREE.InstancedMesh(lampCoreGeo, mats.warmGlowMat, lampCount);

  for (let i = 0; i < lampCount; i++) {
    const a = Math.PI * (0.66 + (i / (lampCount - 1)) * 0.68);
    const lx = Math.sin(a) * 10.6;
    const lz = apseCenterZ + Math.cos(a) * 10.6;
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(lx, 10.96, lz);
    dummy.updateMatrix();
    outerRings.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 11.02, lz);
    dummy.updateMatrix();
    lampCores.setMatrixAt(i, dummy.matrix);
  }
  outerRings.instanceMatrix.needsUpdate = true;
  lampCores.instanceMatrix.needsUpdate = true;
  group.add(outerRings, lampCores);
}

export function buildRearWallAndBalcony(
  group: THREE.Group,
  mats: HallMaterialPalette,
  hallHalfW: number,
  backZ: number
): void {
  // FrontSide back walls face inward so rear orbit cameras looking forward are never occluded
  const lowerBackMat = mats.verticalWoodMat.clone();
  lowerBackMat.side = THREE.FrontSide;
  const lowerBackWall = new THREE.Mesh(new THREE.PlaneGeometry(hallHalfW * 2, 4.4), lowerBackMat);
  lowerBackWall.position.set(0, 2.2, backZ);
  lowerBackWall.rotation.y = Math.PI;
  group.add(lowerBackWall);

  const upperBackMat = mats.walnutMat.clone();
  upperBackMat.side = THREE.FrontSide;
  const upperBackWall = new THREE.Mesh(new THREE.PlaneGeometry(hallHalfW * 2, 7.0), upperBackMat);
  upperBackWall.position.set(0, 7.9, backZ);
  upperBackWall.rotation.y = Math.PI;
  group.add(upperBackWall);

  // Dual lower entrance doorways with illuminated green EXIT signs (per REF-U1)
  const exitGeo = new THREE.PlaneGeometry(0.76, 0.34);
  [-4.2, 4.2].forEach((dx) => {
    const doorVoid = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.65, 0.22), mats.slatDarkMat);
    doorVoid.position.set(dx, 1.32, backZ - 0.14);
    group.add(doorVoid);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.02, 2.84, 0.14), mats.walnutDarkMat);
    doorFrame.position.set(dx, 1.42, backZ - 0.08);
    group.add(doorFrame);

    const exitSign = new THREE.Mesh(exitGeo, mats.exitSignMat);
    exitSign.position.set(dx, 3.02, backZ - 0.2);
    exitSign.rotation.y = Math.PI;
    group.add(exitSign);
  });

  // Stepped rear balcony overhang + ivory trim + acoustic glass rail
  const rearBalcDepth = 3.2;
  const rearBalconyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalfW * 2 - 0.4, 0.36, rearBalcDepth),
    mats.walnutDarkMat
  );
  rearBalconyDeck.position.set(0, 3.45, backZ - rearBalcDepth / 2);
  group.add(rearBalconyDeck);

  const rearParapet = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalfW * 2 - 0.4, 0.96, 0.24),
    mats.verticalWoodMat
  );
  rearParapet.position.set(0, 3.93, backZ - rearBalcDepth);
  group.add(rearParapet);

  const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(hallHalfW * 2 - 0.4, 0.14, 0.32), mats.ivoryTrimMat);
  rearTrim.position.set(0, 4.46, backZ - rearBalcDepth);
  group.add(rearTrim);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(hallHalfW * 2 - 0.4, 0.3, 0.05), mats.glassRailMat);
  rearGlass.position.set(0, 4.68, backZ - rearBalcDepth);
  group.add(rearGlass);

  // Three tiered rear balcony rows with twin warm aisle step strips
  const rearSeatGeo = new THREE.BoxGeometry(0.52, 0.54, 0.44);
  const rearRows = 3;
  const colsPerRow = 22;
  const rearSeats = new THREE.InstancedMesh(rearSeatGeo, mats.choirSeatMat, rearRows * colsPerRow);
  const dummy = new THREE.Object3D();
  let rsIdx = 0;

  for (let r = 0; r < rearRows; r++) {
    const rz = backZ - rearBalcDepth + 0.65 + r * 0.82;
    const ry = 3.85 + r * 0.32;
    for (let c = 0; c < colsPerRow; c++) {
      const rx = -9.6 + (c / (colsPerRow - 1)) * 19.2;
      const isAisle = Math.abs(Math.abs(rx) - 4.2) < 0.72;
      const scale = isAisle ? 0 : 1;
      dummy.scale.set(scale, scale, scale);
      dummy.position.set(rx, ry, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      rearSeats.setMatrixAt(rsIdx++, dummy.matrix);
    }

    [-4.2, 4.2].forEach((ax) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.08), mats.stepGlowMat);
      strip.position.set(ax, ry - 0.24, rz - 0.36);
      group.add(strip);
    });
  }
  rearSeats.instanceMatrix.needsUpdate = true;
  group.add(rearSeats);

  // Upper rear control booth alcove framed by white classical columns and upper EXIT signs
  const boothRecess = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.2, 0.35), mats.slatDarkMat);
  boothRecess.position.set(0, 7.85, backZ - 0.18);
  group.add(boothRecess);

  const boothLedge = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.22, 0.45), mats.ivoryTrimMat);
  boothLedge.position.set(0, 6.18, backZ - 0.24);
  group.add(boothLedge);

  const rearColGeo = new THREE.CylinderGeometry(0.3, 0.34, 4.55, 12);
  [-8.6, -4.4, 4.4, 8.6].forEach((cx) => {
    const col = new THREE.Mesh(rearColGeo, mats.flutedMarbleMat);
    col.position.set(cx, 8.2, backZ - 0.42);
    group.add(col);
  });

  [-6.2, 6.2].forEach((ex) => {
    const upperExit = new THREE.Mesh(exitGeo, mats.exitSignMat);
    upperExit.scale.set(0.75, 0.75, 1);
    upperExit.position.set(ex, 6.95, backZ - 0.18);
    upperExit.rotation.y = Math.PI;
    group.add(upperExit);
  });
}

export function buildRealisticAulaSimfonia(options: HallBuildOptions): THREE.Group {
  const { hallDepth, textures, lowPowerMode = false } = options;
  const hall = new THREE.Group();
  const mats = createSharedHallMaterials(textures);

  const hallHalfW = 13.0;
  const backZ = Math.max(15.5, hallDepth + 3.4);
  const apseCenterZ = -1.2;
  const wallStartZ = apseCenterZ;
  const wallLen = backZ - wallStartZ;

  const mainFloor = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalfW * 2 + 0.6, 0.4, wallLen + hallHalfW + 2),
    mats.walnutDarkMat
  );
  mainFloor.position.set(0, -0.22, (backZ + (apseCenterZ - hallHalfW)) / 2);
  mainFloor.receiveShadow = true;
  hall.add(mainFloor);

  buildStageAndOrchestra(hall, mats);
  buildApseAndOrgan(hall, mats, textures, hallHalfW, apseCenterZ);
  buildGrandChandelier(hall, mats, lowPowerMode);
  buildSideArchitecture(hall, mats, textures, hallHalfW, wallStartZ, backZ);
  buildCeilingAndLights(hall, mats, hallHalfW, apseCenterZ, backZ, lowPowerMode);
  buildRearWallAndBalcony(hall, mats, hallHalfW, backZ);

  return hall;
}
