// Unified terrain heightfield, road distance field, biome classification, and vertex colors.
// Both the 3D world mesh and the 2D minimap/world map query this exact module.

import { LANDMARKS, ROADS, WORLD } from './config.js';
import { clamp, fbm2, smoothstep } from './noise.js';

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  const qx = ax + t * dx;
  const qz = az + t * dz;
  return Math.hypot(px - qx, pz - qz);
}

export function getRoadDistance(x, z) {
  let minD = Infinity;
  for (let r = 0; r < ROADS.length; r++) {
    const pts = ROADS[r];
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

export function getRoadMask(x, z) {
  const d = getRoadDistance(x, z);
  return 1 - smoothstep(3.2, 6.2, d);
}

function baseTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  // Gentle rolling valley floor
  let h = 2.6 + fbm2(x * 0.014, z * 0.014, 4, 101) * 7.2;
  h += fbm2(x * 0.045, z * 0.045, 2, 207) * 1.4;

  // Northern Alpine Ridge rising toward Highvane Observatory
  const northBias = smoothstep(-24, -170, z);
  const ridgeWave = Math.abs(fbm2(x * 0.012 + 3.1, z * 0.012, 3, 303));
  h += northBias * (22 + ridgeWave * 18);

  // Summit plateau under Highvane Observatory
  const summitD = Math.hypot(x - (-14), z - (-148));
  const summitBlend = 1 - smoothstep(10, 42, summitD);
  h = h * (1 - summitBlend) + 27.5 * summitBlend;

  // West Amber Grove rolling hills
  const westBias = smoothstep(-20, -145, x) * (1 - smoothstep(45, 130, Math.abs(z)));
  h += westBias * (4.5 + fbm2(x * 0.025, z * 0.025, 2, 411) * 4.5);

  // South Ochre Canyon mesas
  const southBias = smoothstep(48, 155, z);
  const canyonNoise = fbm2(x * 0.019, z * 0.019, 3, 513);
  h += southBias * (7.5 + Math.round(canyonNoise * 3.2) * 2.1);

  // East Saltwind Coast drops to shallow sea with a raised headland for the lighthouse
  const eastSea = smoothstep(74, 156, x);
  const headland = 1 - smoothstep(9, 28, Math.hypot(x - 118, z - 6));
  const eastBluff = 1 - smoothstep(14, 42, Math.hypot(x - 74, z - (-48)));
  h -= eastSea * 12.2;
  h += headland * 14.5;
  h += eastBluff * 6.0;

  // Central Harbor Gate slight overlook rise so the cover shot frames the valley
  const gateRise = 1 - smoothstep(8, 30, Math.hypot(x - (-4), z - 54));
  h = h * (1 - gateRise * 0.72) + 8.8 * (gateRise * 0.72);

  // Sunmill hillock
  const millRise = 1 - smoothstep(9, 28, Math.hypot(x - 2, z - (-24)));
  h = h * (1 - millRise * 0.65) + 7.2 * (millRise * 0.65);

  // Outer coastal rim / distant cliffs except east ocean
  const outerRim = smoothstep(182, 248, r);
  const isEastOcean = smoothstep(55, 125, x) * (1 - smoothstep(115, 185, Math.abs(z)));
  h += outerRim * (1 - isEastOcean) * 18;
  h -= outerRim * isEastOcean * 4.5;

  // Subtle creek carved south-east of central meadow
  const riverX = 48 + Math.sin(z * 0.032) * 16;
  const riverD = Math.abs(x - riverX);
  if (z > 20 && z < 165) {
    const carve = (1 - smoothstep(4, 15, riverD)) * smoothstep(20, 48, z);
    h -= carve * 6.4;
  }

  return h;
}

export function getTerrainHeight(x, z) {
  let h = baseTerrainHeight(x, z);

  // Gently flatten landmark pads for clean architecture footing
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < lm.radius + 14) {
      const target = lm.id === 'highvane' ? 27.5
        : lm.id === 'saltwind' ? 6.8
        : lm.id === 'sunmill' ? 7.2
        : lm.id === 'amber' ? 6.6
        : 6.4;
      const w = 1 - smoothstep(lm.radius * 0.65, lm.radius + 13, d);
      h = h * (1 - w) + target * w;
    }
  }

  // Keep roads safely above water as gentle causeways/bridges
  const roadMask = getRoadMask(x, z);
  if (roadMask > 0.01) {
    const roadFloor = WORLD.seaLevel + 2.35;
    if (h < roadFloor) {
      h = h * (1 - roadMask) + roadFloor * roadMask;
    }
  }

  return h;
}

export function getTerrainNormal(x, z) {
  const e = 1.4;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  const nx = hL - hR;
  const ny = 2 * e;
  const nz = hD - hU;
  const inv = 1 / Math.hypot(nx, ny, nz);
  return [nx * inv, ny * inv, nz * inv];
}

export function getBiome(x, z, h) {
  if (h < WORLD.seaLevel + 0.35) return 'water';
  if (h < WORLD.seaLevel + 1.5 && x > 55) return 'sand';
  const wx = x + fbm2(x * 0.015, z * 0.015, 2, 811) * 26;
  const wz = z + fbm2(x * 0.015 + 7.3, z * 0.015, 2, 823) * 26;
  if (wz < -86 && h > 14.5) return 'alpine';
  if (wx < -52 && wz > -92 && wz < 72) return 'amber';
  if (wz > 66) return 'ochre';
  if (wx > 56) return 'coast';
  return 'meadow';
}

function mix3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function getTerrainColor(x, z, h, normalY) {
  const road = getRoadMask(x, z);
  const n = fbm2(x * 0.065, z * 0.065, 2, 709) * 0.055;
  // Organic domain warp so biome transitions curve naturally like a real valley
  const wx = x + fbm2(x * 0.012, z * 0.012, 3, 911) * 32;
  const wz = z + fbm2(x * 0.012 + 4.7, z * 0.012, 3, 929) * 32;

  // Base sunlit meadow green
  let col = [0.39, 0.56, 0.27];

  // East coastal grass blend
  const coastW = smoothstep(32, 78, wx);
  col = mix3(col, [0.46, 0.59, 0.34], coastW);

  // West Amber Grove warm mossy gold
  const amberW = smoothstep(-28, -76, wx) * (1 - smoothstep(42, 95, Math.abs(wz)));
  col = mix3(col, [0.51, 0.45, 0.21], amberW);

  // South Ochre Canyon terracotta strata
  const ochreW = smoothstep(42, 92, wz);
  const band = Math.sin(h * 0.85) * 0.045;
  col = mix3(col, [0.73 + band, 0.43 + band * 0.5, 0.26], ochreW);

  // North Alpine rock and snow blend
  const alpineW = smoothstep(-58, -112, wz) * smoothstep(10.5, 20.5, h);
  const snow = smoothstep(19.5, 28.5, h) * smoothstep(0.58, 0.84, normalY);
  const alpineCol = [0.44 + snow * 0.47, 0.48 + snow * 0.45, 0.53 + snow * 0.43];
  col = mix3(col, alpineCol, alpineW);

  // Warm sandy beaches near sea level
  const sandW = (1 - smoothstep(WORLD.seaLevel + 0.4, WORLD.seaLevel + 2.2, h)) * smoothstep(35, 72, x);
  col = mix3(col, [0.8, 0.72, 0.52], sandW);

  // Steep cliffs shift toward warm slate/terracotta rock
  const rockMask = 1 - smoothstep(0.65, 0.86, normalY);
  if (rockMask > 0.01 && h > WORLD.seaLevel + 0.5) {
    const rockCol = mix3([0.46, 0.44, 0.43], [0.6, 0.36, 0.25], ochreW);
    col = mix3(col, rockCol, rockMask);
  }

  // Deep water floor tint
  if (h < WORLD.seaLevel + 0.35) {
    col = [0.16, 0.36, 0.49];
  }

  // Stone road overlay (warm sunlit flagstone)
  if (road > 0.01) {
    col = mix3(col, [0.79, 0.71, 0.55], road);
  }

  return [clamp(col[0] + n, 0, 1), clamp(col[1] + n, 0, 1), clamp(col[2] + n, 0, 1)];
}
