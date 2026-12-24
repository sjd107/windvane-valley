// Procedural low-poly mesh builder for terrain, props, characters, skiff, and landmarks.

export class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
  }

  addTri(a, b, c, color, customNormal = null) {
    const nx = customNormal ? customNormal[0] : (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = customNormal ? customNormal[1] : (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = customNormal ? customNormal[2] : (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / l, ny / l, nz / l];

    this.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    this.colors.push(color[0], color[1], color[2], color[0], color[1], color[2], color[0], color[1], color[2]);
  }

  addQuad(a, b, c, d, color) {
    this.addTri(a, b, c, color);
    this.addTri(a, c, d, color);
  }

  addBox(cx, cy, cz, sx, sy, sz, color, yaw = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const xf = (x, y, z) => [cx + x * cos + z * sin, cy + y, cz - x * sin + z * cos];

    const p000 = xf(-hx, -hy, -hz);
    const p100 = xf( hx, -hy, -hz);
    const p110 = xf( hx,  hy, -hz);
    const p010 = xf(-hx,  hy, -hz);
    const p001 = xf(-hx, -hy,  hz);
    const p101 = xf( hx, -hy,  hz);
    const p111 = xf( hx,  hy,  hz);
    const p011 = xf(-hx,  hy,  hz);

    this.addQuad(p001, p101, p111, p011, color); // front
    this.addQuad(p100, p000, p010, p110, color); // back
    this.addQuad(p011, p111, p110, p010, color); // top
    this.addQuad(p000, p100, p101, p001, color); // bottom
    this.addQuad(p101, p100, p110, p111, color); // right
    this.addQuad(p000, p001, p011, p010, color); // left
  }

  addCylinder(cx, y0, cz, rBottom, rTop, height, segs, color, cap = true) {
    const y1 = y0 + height;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rBottom, y0, cz + Math.sin(a0) * rBottom];
      const p1 = [cx + Math.cos(a1) * rBottom, y0, cz + Math.sin(a1) * rBottom];
      const p2 = [cx + Math.cos(a1) * rTop, y1, cz + Math.sin(a1) * rTop];
      const p3 = [cx + Math.cos(a0) * rTop, y1, cz + Math.sin(a0) * rTop];
      this.addQuad(p1, p0, p3, p2, color);
      if (cap && rTop > 0.001) {
        this.addTri([cx, y1, cz], p2, p3, color, [0, 1, 0]);
      }
      if (cap && rBottom > 0.001) {
        this.addTri([cx, y0, cz], p0, p1, color, [0, -1, 0]);
      }
    }
  }

  addCone(cx, y0, cz, radius, height, segs, color) {
    this.addCylinder(cx, y0, cz, radius, 0, height, segs, color, true);
  }

  addOctahedron(cx, cy, cz, r, sy, color) {
    const top = [cx, cy + r * sy, cz];
    const bot = [cx, cy - r * sy, cz];
    const ring = [
      [cx + r, cy, cz],
      [cx, cy, cz + r],
      [cx - r, cy, cz],
      [cx, cy, cz - r],
    ];
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      this.addTri(a, b, top, color);
      this.addTri(b, a, bot, color);
    }
  }

  addTorusRing(cx, cy, cz, R, r, majorSegs, minorSegs, color, upright = true) {
    for (let i = 0; i < majorSegs; i++) {
      const u0 = (i / majorSegs) * Math.PI * 2;
      const u1 = ((i + 1) / majorSegs) * Math.PI * 2;
      for (let j = 0; j < minorSegs; j++) {
        const v0 = (j / minorSegs) * Math.PI * 2;
        const v1 = ((j + 1) / minorSegs) * Math.PI * 2;
        const pt = (u, v) => {
          const rad = R + r * Math.cos(v);
          const x = rad * Math.cos(u);
          const y = rad * Math.sin(u);
          const z = r * Math.sin(v);
          return upright ? [cx + x, cy + y, cz + z] : [cx + x, cy + z, cz + y];
        };
        this.addQuad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), color);
      }
    }
  }

  build() {
    return {
      positions: this.positions,
      normals: this.normals,
      colors: this.colors,
    };
  }
}

export function buildCharacterMesh() {
  const b = new MeshBuilder();
  // Boots & legs
  b.addBox(-0.22, 0.38, 0, 0.24, 0.76, 0.26, [0.22, 0.2, 0.22]);
  b.addBox( 0.22, 0.38, 0, 0.24, 0.76, 0.26, [0.22, 0.2, 0.22]);
  // Tunic / coat
  b.addBox(0, 1.15, 0, 0.78, 0.92, 0.44, [0.16, 0.38, 0.56]);
  // Flowing courier scarf (signature crimson-gold silhouette)
  b.addBox(0, 1.56, 0.16, 0.66, 0.22, 0.34, [0.92, 0.34, 0.24]);
  b.addBox(0.14, 1.28, 0.38, 0.26, 0.68, 0.08, [0.95, 0.42, 0.24]);
  // Arms
  b.addBox(-0.54, 1.14, 0, 0.24, 0.76, 0.24, [0.19, 0.42, 0.6]);
  b.addBox( 0.54, 1.14, 0, 0.24, 0.76, 0.24, [0.19, 0.42, 0.6]);
  // Pack with brass lantern
  b.addBox(0, 1.22, 0.31, 0.48, 0.58, 0.22, [0.46, 0.3, 0.18]);
  b.addBox(0, 1.55, 0.35, 0.18, 0.22, 0.18, [0.98, 0.84, 0.42]);
  // Head & traveler hat
  b.addBox(0, 1.9, 0, 0.48, 0.48, 0.46, [0.92, 0.78, 0.64]);
  b.addCylinder(0, 2.08, 0, 0.56, 0.56, 0.08, 10, [0.24, 0.2, 0.18]);
  b.addCone(0, 2.16, 0, 0.36, 0.42, 10, [0.24, 0.2, 0.18]);
  return b.build();
}

export function buildSkiffMesh() {
  const b = new MeshBuilder();
  // Twin hover runners / hull
  b.addBox(0, 0.52, 0, 1.85, 0.42, 3.6, [0.82, 0.64, 0.38]);
  b.addBox(0, 0.62, -1.95, 1.15, 0.34, 0.85, [0.76, 0.42, 0.24]);
  b.addBox(-0.85, 0.28, 0.1, 0.32, 0.26, 3.4, [0.28, 0.34, 0.42]);
  b.addBox( 0.85, 0.28, 0.1, 0.32, 0.26, 3.4, [0.28, 0.34, 0.42]);
  // Side canvas wind fins
  b.addBox(-1.18, 0.78, 0.55, 0.65, 0.08, 1.65, [0.96, 0.9, 0.76], 0.22);
  b.addBox( 1.18, 0.78, 0.55, 0.65, 0.08, 1.65, [0.96, 0.9, 0.76], -0.22);
  // Mast & amber wind-sail
  b.addCylinder(0, 0.72, 0.95, 0.09, 0.06, 2.8, 6, [0.36, 0.25, 0.16]);
  b.addBox(0, 2.05, 1.25, 0.08, 1.9, 1.25, [0.95, 0.52, 0.26], 0.12);
  // Headlamp / glow core
  b.addBox(0, 0.76, -1.55, 0.55, 0.22, 0.22, [1.0, 0.86, 0.48]);
  return b.build();
}

export function buildWindmillBladeMesh() {
  const b = new MeshBuilder();
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    // Spar
    const sx = cos * 6.5, sy = sin * 6.5;
    b.addBox(sx * 0.5, sy * 0.5, 0, Math.abs(cos) * 6.8 + 0.35, Math.abs(sin) * 6.8 + 0.35, 0.3, [0.42, 0.27, 0.16]);
    // Sail cloth
    const cx = cos * 4.5 - sin * 0.85;
    const cy = sin * 4.5 + cos * 0.85;
    b.addBox(cx, cy, 0.18, Math.abs(cos) * 4.8 + 1.35, Math.abs(sin) * 4.8 + 1.35, 0.12, [0.96, 0.91, 0.78]);
  }
  b.addCylinder(0, -0.7, 0, 0.8, 0.8, 1.4, 8, [0.35, 0.24, 0.15]);
  return b.build();
}

export function buildShardMesh() {
  const b = new MeshBuilder();
  b.addOctahedron(0, 0, 0, 0.95, 1.65, [0.42, 0.92, 1.0]);
  return b.build();
}

export function buildRingMesh() {
  const b = new MeshBuilder();
  b.addTorusRing(0, 4.4, 0, 4.1, 0.42, 20, 8, [0.98, 0.76, 0.32], true);
  return b.build();
}

export function buildBeamMesh() {
  const b = new MeshBuilder();
  b.addCylinder(0, 0, 0, 2.35, 0.45, 1.0, 14, [1, 1, 1], false);
  return b.build();
}
