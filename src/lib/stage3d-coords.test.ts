import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRowIndex,
  projectSeatsTo3D,
  getOverviewCameraPose,
  getBalconyCameraPose,
  getSeatViewCameraPose,
  getZoneViewCameraPose,
  getOrganCameraPose,
  getStageCameraPose,
  getHallPanBounds,
  clampTargetToBounds,
  computeSideBalconyProfile,
  computeOrganPipeHeights,
  MAX_ORBIT_DISTANCE,
  STAGE_FOCUS_TARGET,
} from './stage3d-coords.ts';

test('getRowIndex maps A-Z and extra R-rows consistently', () => {
  assert.equal(getRowIndex('A'), 0);
  assert.equal(getRowIndex('D'), 3);
  assert.equal(getRowIndex('K'), 10);
  assert.equal(getRowIndex('L'), 11);
  assert.equal(getRowIndex('R1'), 26);
  assert.equal(getRowIndex(''), 0);
  assert.equal(getRowIndex('??'), 0);
});

test('projectSeatsTo3D centers stage X=0 and elevates rear rows progressively', () => {
  const projected = projectSeatsTo3D([
    {
      seatCode: 'A-7',
      rowLabel: 'A',
      seatNumber: 7,
      x: 260,
      y: 126,
      categoryId: 'vip',
      status: 'AVAILABLE',
    },
    {
      seatCode: 'D-10',
      rowLabel: 'D',
      seatNumber: 10,
      x: 346,
      y: 210,
      categoryId: 'cat1',
      status: 'AVAILABLE',
    },
  ]);

  assert.equal(projected.length, 2);
  const front = projected[0];
  const back = projected[1];

  assert.equal(front.x3d, 0);
  assert.equal(front.y3d, 0);
  assert.ok(front.z3d > 0);
  assert.ok(back.x3d > 0);
  assert.ok(back.y3d > front.y3d);
  assert.ok(back.z3d > front.z3d);
});

test('getSeatViewCameraPose places eye level above seat facing orchestra stage', () => {
  const [seat] = projectSeatsTo3D([
    {
      seatCode: 'B-5',
      rowLabel: 'B',
      seatNumber: 5,
      x: 174,
      y: 154,
      categoryId: 'vip',
      status: 'AVAILABLE',
    },
  ]);

  const pose = getSeatViewCameraPose(seat);
  assert.equal(pose.position[0], seat.x3d);
  assert.ok(Math.abs(pose.position[1] - (seat.y3d + 1.15)) < 1e-6);
  assert.equal(pose.position[2], seat.z3d);
  assert.deepEqual(pose.target, STAGE_FOCUS_TARGET);
});

test('getZoneViewCameraPose picks front-center seat of target zone and falls back when missing', () => {
  const points = projectSeatsTo3D([
    { seatCode: 'A-1', rowLabel: 'A', seatNumber: 1, x: 62, y: 126, categoryId: 'vip', status: 'AVAILABLE' },
    { seatCode: 'A-7', rowLabel: 'A', seatNumber: 7, x: 230, y: 126, categoryId: 'vip', status: 'AVAILABLE' },
    { seatCode: 'F-7', rowLabel: 'F', seatNumber: 7, x: 230, y: 266, categoryId: 'fest', status: 'AVAILABLE' },
  ]);

  const vipPose = getZoneViewCameraPose(points, 'vip');
  assert.equal(vipPose.position[0], points[1].x3d);
  assert.deepEqual(vipPose.target, STAGE_FOCUS_TARGET);

  const fallbackPose = getZoneViewCameraPose(points, 'nonexistent');
  const overview = getOverviewCameraPose(points);
  assert.deepEqual(fallbackPose, overview);
});

test('getOverviewCameraPose handles empty seat array without NaN', () => {
  const pose = getOverviewCameraPose([]);
  assert.ok(pose.position.every((n) => Number.isFinite(n)));
  assert.ok(pose.target.every((n) => Number.isFinite(n)));
});

test('getBalconyCameraPose elevates camera behind audience facing stage', () => {
  const points = projectSeatsTo3D([
    { seatCode: 'H-7', rowLabel: 'H', seatNumber: 7, x: 260, y: 322, categoryId: 'fest', status: 'AVAILABLE' },
  ]);
  const pose = getBalconyCameraPose(points);
  assert.ok(pose.position[1] > 5);
  assert.ok(pose.position[2] > points[0].z3d);
  assert.ok(pose.target[2] < 0);
});

test('getOrganCameraPose frames the Casavant organ and chandelier at the apse', () => {
  const pose = getOrganCameraPose();
  assert.ok(pose.position.every((n) => Number.isFinite(n)));
  assert.ok(pose.target.every((n) => Number.isFinite(n)));
  assert.ok(pose.target[2] < -6);
  assert.ok(pose.target[1] > 4.5);
});

test('getStageCameraPose returns symmetric stage pose aimed at stage focus target', () => {
  const pose = getStageCameraPose();
  assert.equal(pose.position[0], 0);
  assert.deepEqual(pose.target, STAGE_FOCUS_TARGET);
});

test('getHallPanBounds and clampTargetToBounds keep camera targets inside hall bounds', () => {
  const emptyBounds = getHallPanBounds([]);
  assert.ok(emptyBounds.minX < 0 && emptyBounds.maxX > 0);
  assert.ok(emptyBounds.minY >= 0 && emptyBounds.maxY > emptyBounds.minY);
  assert.ok(emptyBounds.minZ < 0 && emptyBounds.maxZ > 8);

  const clampedHigh = clampTargetToBounds([999, 999, 999], emptyBounds);
  assert.deepEqual(clampedHigh, [emptyBounds.maxX, emptyBounds.maxY, emptyBounds.maxZ]);

  const clampedLow = clampTargetToBounds([-999, -50, -999], emptyBounds);
  assert.deepEqual(clampedLow, [emptyBounds.minX, emptyBounds.minY, emptyBounds.minZ]);

  const clampedMid = clampTargetToBounds([1.5, 2.5, 3.5], emptyBounds);
  assert.deepEqual(clampedMid, [1.5, 2.5, 3.5]);
});

test('computeSideBalconyProfile steps downward and jogs inward toward the choir apse', () => {
  const profile = computeSideBalconyProfile(-1.2, 18.0);
  assert.equal(profile.length, 4);
  assert.equal(profile[0].z, -1.2);
  assert.equal(profile[3].z, 18.0);
  assert.ok(profile[0].xOffset > profile[3].xOffset);
  assert.ok(profile[0].y < profile[3].y);
  assert.equal(profile[3].y, 3.45);
});

test('computeOrganPipeHeights produces symmetric heights with center and outer peaks', () => {
  const heights = computeOrganPipeHeights(45);
  assert.equal(heights.length, 45);
  assert.ok(heights.every((h) => Number.isFinite(h) && h > 0));
  assert.ok(Math.abs(heights[0] - heights[44]) < 1e-6);
  assert.ok(Math.abs(heights[10] - heights[34]) < 1e-6);
  const centerIdx = 22;
  const valleyIdx = 19;
  assert.ok(heights[centerIdx] > heights[valleyIdx]);
  assert.ok(heights[0] > heights[valleyIdx]);

  assert.deepEqual(computeOrganPipeHeights(0), []);
  assert.equal(computeOrganPipeHeights(1).length, 1);
});

test('all camera presets stay inside hall pan bounds and within MAX_ORBIT_DISTANCE', () => {
  const largeHallSeats = projectSeatsTo3D([
    { seatCode: 'A-1', rowLabel: 'A', seatNumber: 1, x: 62, y: 126, categoryId: 'vip', status: 'AVAILABLE' },
    { seatCode: 'R10-14', rowLabel: 'R10', seatNumber: 14, x: 458, y: 980, categoryId: 'balc', status: 'AVAILABLE' },
  ]);
  const bounds = getHallPanBounds(largeHallSeats);

  const presets = [
    getOverviewCameraPose(largeHallSeats),
    getBalconyCameraPose(largeHallSeats),
    getStageCameraPose(),
    getOrganCameraPose(),
  ];

  for (const pose of presets) {
    assert.deepEqual(
      clampTargetToBounds(pose.target, bounds),
      pose.target,
      'preset target must not be clamped by hall pan bounds'
    );
    const dist = Math.hypot(
      pose.position[0] - pose.target[0],
      pose.position[1] - pose.target[1],
      pose.position[2] - pose.target[2]
    );
    assert.ok(dist <= MAX_ORBIT_DISTANCE, `preset distance ${dist} exceeds MAX_ORBIT_DISTANCE ${MAX_ORBIT_DISTANCE}`);
  }
});
