// Builds the terrain mesh, water plane, 5 distinct landmarks, Harbor Gate, road lanterns,
// biome-aware trees and boulders, and deterministic wind shard locations.

import { LANDMARKS, ROADS, WORLD } from './config.js';
import { MeshBuilder } from './meshes.js';
import { createRng } from './noise.js';
import { getBiome, getRoadDistance, getTerrainColor, getTerrainHeight, getTerrainNormal } from './terrain.js';

export function buildTerrainMesh() {
  const b = new MeshBuilder();
  const res = WORLD.gridRes;
  const step = WORLD.size / res;

  const heights = [];
  const colors = [];
  const norms = [];

  for (let iz = 0; iz <= res; iz++) {
    const z = -WORLD.half + iz * step;
    for (let ix = 0; ix <= res; ix++) {
      const x = -WORLD.half + ix * step;
      const h = getTerrainHeight(x, z);
      const n = getTerrainNormal(x, z);
      heights.push(h);
      norms.push(n);
      colors.push(getTerrainColor(x, z, h, n[1]));
    }
  }

  const idx = (ix, iz) => iz * (res + 1) + ix;

  for (let iz = 0; iz < res; iz++) {
    const z0 = -WORLD.half + iz * step;
    const z1 = z0 + step;
    for (let ix = 0; ix < res; ix++) {
      const x0 = -WORLD.half + ix * step;
      const x1 = x0 + step;

      const i00 = idx(ix, iz);
      const i10 = idx(ix + 1, iz);
      const i01 = idx(ix, iz + 1);
      const i11 = idx(ix + 1, iz + 1);

      const p00 = [x0, heights[i00], z0];
      const p10 = [x1, heights[i10], z0];
      const p01 = [x0, heights[i01], z1];
      const p11 = [x1, heights[i11], z1];

      const avgCol = (a, c, d) => [
        (colors[a][0] + colors[c][0] + colors[d][0]) / 3,
        (colors[a][1] + colors[c][1] + colors[d][1]) / 3,
        (colors[a][2] + colors[c][2] + colors[d][2]) / 3,
      ];

      b.addTri(p00, p01, p11, avgCol(i00, i01, i11));
      b.addTri(p00, p11, p10, avgCol(i00, i11, i10));
    }
  }

  return b.build();
}

export function buildWaterMesh() {
  const b = new MeshBuilder();
  const s = 540;
  const y = WORLD.seaLevel;
  const col = [0.16, 0.45, 0.6];
  b.addQuad([-s, y, -s], [-s, y, s], [s, y, s], [s, y, -s], col);
  return b.build();
}

function addWindmill(b, x, y, z) {
  b.addCylinder(x, y - 1, z, 5.2, 4.4, 2.2, 10, [0.56, 0.52, 0.46]);
  b.addCylinder(x, y + 1.2, z, 4.2, 2.7, 13.5, 10, [0.88, 0.82, 0.7]);
  b.addCone(x, y + 14.7, z, 3.2, 4.8, 10, [0.68, 0.3, 0.22]);
  b.addBox(x, y + 2.8, z + 3.8, 2.2, 3.4, 1.0, [0.38, 0.25, 0.16]);
  b.addBox(x, y + 12.6, z + 2.9, 1.8, 1.8, 1.8, [0.42, 0.28, 0.18]);
  // Brazier pedestal
  b.addCylinder(x + 7.2, y - 0.5, z + 4.5, 1.2, 0.8, 2.2, 8, [0.44, 0.4, 0.36]);
  b.addOctahedron(x + 7.2, y + 2.7, z + 4.5, 0.85, 1.2, [1.0, 0.76, 0.34]);
}

function addLighthouse(b, x, y, z) {
  b.addCylinder(x, y - 2, z, 6.2, 5.4, 3.2, 12, [0.48, 0.46, 0.44]);
  b.addCylinder(x, y + 1.2, z, 4.3, 3.6, 5.0, 12, [0.95, 0.93, 0.88]);
  b.addCylinder(x, y + 6.2, z, 3.6, 3.1, 4.8, 12, [0.82, 0.27, 0.22]);
  b.addCylinder(x, y + 11.0, z, 3.1, 2.7, 4.8, 12, [0.95, 0.93, 0.88]);
  b.addCylinder(x, y + 15.8, z, 2.7, 2.4, 4.0, 12, [0.82, 0.27, 0.22]);
  // Gallery & lantern room
  b.addCylinder(x, y + 19.8, z, 3.3, 3.3, 0.8, 12, [0.26, 0.28, 0.32]);
  b.addCylinder(x, y + 20.6, z, 2.2, 2.2, 3.2, 10, [1.0, 0.88, 0.48]);
  b.addCone(x, y + 23.8, z, 2.8, 3.4, 10, [0.24, 0.26, 0.3]);
  // Keeper cottage
  b.addBox(x - 7.5, y + 1.9, z + 3.5, 5.5, 3.8, 4.5, [0.9, 0.86, 0.78]);
  b.addBox(x - 7.5, y + 4.3, z + 3.5, 6.2, 1.4, 5.2, [0.72, 0.28, 0.22]);
}

function addAmberArch(b, x, y, z) {
  b.addBox(x - 6.2, y + 6.5, z, 3.6, 15, 4.2, [0.56, 0.47, 0.38]);
  b.addBox(x + 6.2, y + 6.5, z, 3.6, 15, 4.2, [0.56, 0.47, 0.38]);
  b.addBox(x, y + 14.5, z, 17.5, 3.2, 4.8, [0.64, 0.52, 0.4]);
  b.addBox(x, y + 17.0, z, 14.2, 2.0, 3.8, [0.76, 0.52, 0.26]);
  // Twin glowing amber lanterns
  b.addOctahedron(x - 6.2, y + 18.2, z, 1.0, 1.35, [0.98, 0.66, 0.22]);
  b.addOctahedron(x + 6.2, y + 18.2, z, 1.0, 1.35, [0.98, 0.66, 0.22]);
  // Flanking giant redwood pillars
  b.addCylinder(x - 13, y - 1, z - 4, 1.4, 0.8, 17, 7, [0.42, 0.22, 0.14]);
  b.addCone(x - 13, y + 10, z - 4, 5.4, 12, 8, [0.78, 0.42, 0.18]);
  b.addCylinder(x + 13, y - 1, z + 3, 1.3, 0.75, 16, 7, [0.42, 0.22, 0.14]);
  b.addCone(x + 13, y + 9, z + 3, 5.0, 11, 8, [0.84, 0.5, 0.2]);
}

function addOchreBridge(b, x, y, z) {
  // Terracotta viaduct arch spanning the southern approach
  b.addBox(x - 8.5, y + 5.5, z, 4.5, 13, 5.8, [0.68, 0.37, 0.25]);
  b.addBox(x + 8.5, y + 5.5, z, 4.5, 13, 5.8, [0.68, 0.37, 0.25]);
  b.addBox(x, y + 11.2, z, 22.0, 2.4, 6.2, [0.76, 0.44, 0.29]);
  b.addBox(x - 9.2, y + 13.6, z, 2.2, 2.4, 2.2, [0.86, 0.56, 0.34]);
  b.addBox(x + 9.2, y + 13.6, z, 2.2, 2.4, 2.2, [0.86, 0.56, 0.34]);
  // Desert sail banner poles
  b.addCylinder(x - 9.2, y + 14.8, z, 0.22, 0.18, 6.5, 6, [0.35, 0.24, 0.16]);
  b.addBox(x - 7.8, y + 18.6, z, 2.8, 3.2, 0.15, [0.95, 0.72, 0.3]);
  b.addCylinder(x + 9.2, y + 14.8, z, 0.22, 0.18, 6.5, 6, [0.35, 0.24, 0.16]);
  b.addBox(x + 7.8, y + 18.6, z, 2.8, 3.2, 0.15, [0.95, 0.72, 0.3]);
}

function addObservatory(b, x, y, z) {
  b.addCylinder(x, y - 2, z, 9.6, 8.6, 3.2, 14, [0.46, 0.49, 0.56]);
  b.addCylinder(x, y + 1.2, z, 7.2, 6.4, 9.5, 14, [0.84, 0.87, 0.92]);
  b.addCylinder(x, y + 10.7, z, 6.8, 6.8, 1.4, 14, [0.28, 0.38, 0.5]);
  // Observatory dome
  b.addCone(x, y + 12.1, z, 6.2, 6.8, 14, [0.24, 0.42, 0.58]);
  // Spire
  b.addCylinder(x, y + 18.4, z, 0.45, 0.15, 7.8, 8, [0.92, 0.82, 0.56]);
  b.addTorusRing(x, y + 21.5, z, 4.8, 0.38, 18, 8, [0.95, 0.78, 0.38], true);
  b.addOctahedron(x, y + 26.8, z, 1.25, 1.5, [0.68, 0.92, 1.0]);
}

function addHarborGate(b) {
  const gx = -4, gz = 40;
  const gy = getTerrainHeight(gx, gz);
  b.addBox(gx - 5.8, gy + 3.4, gz, 1.8, 7.6, 2.0, [0.78, 0.7, 0.58]);
  b.addBox(gx + 5.8, gy + 3.4, gz, 1.8, 7.6, 2.0, [0.78, 0.7, 0.58]);
  b.addBox(gx, gy + 7.4, gz, 14.8, 1.35, 2.2, [0.82, 0.74, 0.6]);
  b.addBox(gx, gy + 8.5, gz, 11.8, 0.9, 1.6, [0.82, 0.44, 0.24]);
  // Hanging warm lanterns
  b.addBox(gx - 4.0, gy + 6.1, gz, 0.55, 0.72, 0.55, [1.0, 0.86, 0.46]);
  b.addBox(gx + 4.0, gy + 6.1, gz, 0.55, 0.72, 0.55, [1.0, 0.86, 0.46]);
}

export function buildStaticWorldProps(seed = 1) {
  const b = new MeshBuilder();
  const rng = createRng(seed * 997 + 13);

  // Landmarks
  for (const lm of LANDMARKS) {
    const y = getTerrainHeight(lm.x, lm.z);
    if (lm.kind === 'windmill') addWindmill(b, lm.x, y, lm.z);
    else if (lm.kind === 'lighthouse') addLighthouse(b, lm.x, y, lm.z);
    else if (lm.kind === 'arch') addAmberArch(b, lm.x, y, lm.z);
    else if (lm.kind === 'bridge') addOchreBridge(b, lm.x, y, lm.z);
    else if (lm.kind === 'observatory') addObservatory(b, lm.x, y, lm.z);
  }

  addHarborGate(b);

  // Waypoint stone lanterns along primary roads
  for (let r = 0; r < 3; r++) {
    const pts = ROADS[r];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      const lx = (ax + bx) * 0.5 + nx * 4.9;
      const lz = (az + bz) * 0.5 + nz * 4.9;
      const ly = getTerrainHeight(lx, lz);
      if (ly > WORLD.seaLevel + 0.5) {
        b.addCylinder(lx, ly - 0.3, lz, 0.35, 0.24, 3.4, 6, [0.46, 0.44, 0.42]);
        b.addBox(lx, ly + 3.4, lz, 0.62, 0.62, 0.62, [1.0, 0.82, 0.38]);
      }
    }
  }

  // Biome-aware trees and rocks scattered cleanly off roads & landmark pads
  for (let i = 0; i < 360; i++) {
    const x = (rng() - 0.5) * 430;
    const z = (rng() - 0.5) * 430;
    if (Math.hypot(x, z) > 228) continue;
    if (getRoadDistance(x, z) < 7.5) continue;

    let nearLm = false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.radius + 7) {
        nearLm = true;
        break;
      }
    }
    if (nearLm) continue;
    if (Math.hypot(x - WORLD.spawn.x, z - WORLD.spawn.z) < 13) continue;

    const y = getTerrainHeight(x, z);
    if (y < WORLD.seaLevel + 0.8) continue;
    const norm = getTerrainNormal(x, z);
    if (norm[1] < 0.72) continue;

    const biome = getBiome(x, z, y);
    const scale = 0.85 + rng() * 0.85;

    if (rng() < 0.24 || biome === 'ochre') {
      // Stylized boulder / rock spire
      const col = biome === 'ochre'
        ? [0.68 + rng() * 0.08, 0.38, 0.24]
        : [0.46 + rng() * 0.08, 0.47, 0.48];
      b.addOctahedron(x, y + 0.6 * scale, z, 1.5 * scale, 0.85 + rng() * 0.8, col);
      continue;
    }

    if (biome === 'amber') {
      b.addCylinder(x, y - 0.4, z, 0.55 * scale, 0.32 * scale, 7.2 * scale, 6, [0.42, 0.23, 0.14]);
      b.addCone(x, y + 4.4 * scale, z, 3.1 * scale, 7.8 * scale, 7, [0.78 + rng() * 0.12, 0.44 + rng() * 0.12, 0.16]);
    } else if (biome === 'alpine') {
      b.addCylinder(x, y - 0.3, z, 0.42 * scale, 0.22 * scale, 4.6 * scale, 6, [0.34, 0.25, 0.18]);
      b.addCone(x, y + 2.8 * scale, z, 2.5 * scale, 5.8 * scale, 7, [0.22, 0.38, 0.3]);
      b.addCone(x, y + 5.6 * scale, z, 1.75 * scale, 4.2 * scale, 7, [0.84, 0.88, 0.92]);
    } else if (biome === 'meadow' || biome === 'coast') {
      b.addCylinder(x, y - 0.3, z, 0.42 * scale, 0.24 * scale, 3.8 * scale, 6, [0.4, 0.26, 0.16]);
      b.addCone(x, y + 2.6 * scale, z, 2.4 * scale, 4.8 * scale, 7, [0.24 + rng() * 0.08, 0.48 + rng() * 0.1, 0.22]);
      b.addCone(x, y + 4.8 * scale, z, 1.7 * scale, 3.4 * scale, 7, [0.3 + rng() * 0.08, 0.56 + rng() * 0.1, 0.26]);
    }
  }

  return b.build();
}

export function generateWindShards() {
  const coords = [
    // Near central road (visible in early exploration & cover)
    [0, 28], [2, -6], [-3, -44],
    // East coast route & bluff
    [34, 21], [72, 16], [96, 12], [98, -28], [74, -48],
    // West Amber Grove shortcut
    [-38, 17], [-76, 3], [-102, -48], [-78, -78],
    // South Ochre Canyon
    [6, 76], [18, 102], [44, 114],
    // Alpine ridge ascent
    [-22, -96], [-18, -124], [8, -138],
  ];
  return coords.map(([x, z], i) => ({
    id: i,
    x,
    z,
    y: getTerrainHeight(x, z) + 2.2,
    collected: false,
  }));
}
