// Minimal WebGL1 renderer with matrix helpers, directional sunlight, atmospheric fog,
// sky dome gradient, animated water plane, and additive beacon light shafts.

export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(eye, target, up = [0, 1, 0]) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let zlen = Math.hypot(zx, zy, zz) || 1;
  zx /= zlen; zy /= zlen; zz /= zlen;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xlen = Math.hypot(xx, xy, xz) || 1;
  xx /= xlen; xy /= xlen; xz /= xlen;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const out = new Float32Array(16);
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4TRS(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) {
  const cy = Math.cos(yaw), syaw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);

  const m = new Float32Array(16);
  m[0] = (cy * cr + syaw * sp * sr) * sx;
  m[1] = (cp * sr) * sx;
  m[2] = (-syaw * cr + cy * sp * sr) * sx;
  m[3] = 0;

  m[4] = (-cy * sr + syaw * sp * cr) * sy;
  m[5] = (cp * cr) * sy;
  m[6] = (sr * syaw + cy * sp * cr) * sy;
  m[7] = 0;

  m[8] = (syaw * cp) * sz;
  m[9] = (-sp) * sz;
  m[10] = (cy * cp) * sz;
  m[11] = 0;

  m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
  return m;
}

export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const ai0 = a[i], ai1 = a[i + 4], ai2 = a[i + 8], ai3 = a[i + 12];
    out[i]      = ai0 * b[0]  + ai1 * b[1]  + ai2 * b[2]  + ai3 * b[3];
    out[i + 4]  = ai0 * b[4]  + ai1 * b[5]  + ai2 * b[6]  + ai3 * b[7];
    out[i + 8]  = ai0 * b[8]  + ai1 * b[9]  + ai2 * b[10] + ai3 * b[11];
    out[i + 12] = ai0 * b[12] + ai1 * b[13] + ai2 * b[14] + ai3 * b[15];
  }
  return out;
}

const LIT_VERT = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec3 aCol;

  uniform mat4 uProj;
  uniform mat4 uView;
  uniform mat4 uModel;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec3 vCol;

  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
    vCol = aCol;
    gl_Position = uProj * uView * wp;
  }
`;

const LIT_FRAG = `
  precision mediump float;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec3 vCol;

  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientSky;
  uniform vec3 uAmbientGround;
  uniform vec3 uFogColor;
  uniform vec3 uCamPos;
  uniform float uFogDensity;
  uniform float uEmissive;

  void main() {
    vec3 N = normalize(vNorm);
    float ndl = max(dot(N, uSunDir), 0.0);
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(uAmbientGround, uAmbientSky, hemi);

    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.14;

    vec3 lit = vCol * (ambient + uSunColor * ndl * 1.15) + uSunColor * spec;
    vec3 color = mix(lit, vCol * 1.35, uEmissive);

    float dist = length(vWorldPos - uCamPos);
    float fog = 1.0 - exp(-pow(dist * uFogDensity, 1.45));
    float sunGlow = pow(max(dot(-V, uSunDir), 0.0), 8.0) * 0.25 * fog;
    vec3 finalCol = mix(color, uFogColor + uSunColor * sunGlow, clamp(fog, 0.0, 1.0));
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const SKY_VERT = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.9999, 1.0);
  }
`;

const SKY_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform vec3 uInvZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uCamForward;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uTime;

  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 dir = normalize(uCamForward + uCamRight * (ndc.x * uAspect * uTanHalfFov) + uCamUp * (ndc.y * uTanHalfFov));
    float h = clamp(dir.y, -0.2, 1.0);
    vec3 sky = mix(uHorizon, uInvZenith, pow(clamp(h, 0.0, 1.0), 0.55));
    float sunDot = max(dot(dir, uSunDir), 0.0);
    sky += uSunColor * (pow(sunDot, 12.0) * 0.42 + pow(sunDot, 220.0) * 1.4);

    // Subtle soft drifting cloud bands near the horizon
    if (dir.y > 0.03) {
      vec2 cp = dir.xz / (dir.y + 0.22) * 1.8 + vec2(uTime * 0.015, 0.0);
      float c = sin(cp.x * 1.7 + sin(cp.y * 1.3)) * cos(cp.y * 1.4 - sin(cp.x * 0.9));
      float cloudMask = smoothstep(0.18, 0.72, c) * smoothstep(0.03, 0.22, dir.y) * (1.0 - smoothstep(0.45, 0.9, dir.y));
      sky = mix(sky, mix(uHorizon, vec3(1.0, 0.96, 0.9), 0.65), cloudMask * 0.42);
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const BEAM_VERT = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec3 aCol;
  uniform mat4 uProj;
  uniform mat4 uView;
  uniform mat4 uModel;
  varying float vY;
  void main() {
    vY = aPos.y;
    gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
  }
`;

const BEAM_FRAG = `
  precision mediump float;
  varying float vY;
  uniform vec3 uColor;
  uniform float uAlpha;
  void main() {
    float fade = clamp(1.0 - vY, 0.0, 1.0);
    gl_FragColor = vec4(uColor, fade * fade * uAlpha);
  }
`;

function compileShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(`Shader error: ${gl.getShaderInfoLog(s)}`);
  }
  return s;
}

function createProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`);
  }
  return p;
}

export class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL not supported in this browser.');
    this.gl = gl;

    this.litProg = createProgram(gl, LIT_VERT, LIT_FRAG);
    this.skyProg = createProgram(gl, SKY_VERT, SKY_FRAG);
    this.beamProg = createProgram(gl, BEAM_VERT, BEAM_FRAG);

    this.skyQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.litLocs = {
      aPos: gl.getAttribLocation(this.litProg, 'aPos'),
      aNorm: gl.getAttribLocation(this.litProg, 'aNorm'),
      aCol: gl.getAttribLocation(this.litProg, 'aCol'),
      uProj: gl.getUniformLocation(this.litProg, 'uProj'),
      uView: gl.getUniformLocation(this.litProg, 'uView'),
      uModel: gl.getUniformLocation(this.litProg, 'uModel'),
      uSunDir: gl.getUniformLocation(this.litProg, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.litProg, 'uSunColor'),
      uAmbientSky: gl.getUniformLocation(this.litProg, 'uAmbientSky'),
      uAmbientGround: gl.getUniformLocation(this.litProg, 'uAmbientGround'),
      uFogColor: gl.getUniformLocation(this.litProg, 'uFogColor'),
      uCamPos: gl.getUniformLocation(this.litProg, 'uCamPos'),
      uFogDensity: gl.getUniformLocation(this.litProg, 'uFogDensity'),
      uEmissive: gl.getUniformLocation(this.litProg, 'uEmissive'),
    };

    this.skyLocs = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uInvZenith: gl.getUniformLocation(this.skyProg, 'uInvZenith'),
      uHorizon: gl.getUniformLocation(this.skyProg, 'uHorizon'),
      uSunColor: gl.getUniformLocation(this.skyProg, 'uSunColor'),
      uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
      uCamForward: gl.getUniformLocation(this.skyProg, 'uCamForward'),
      uCamRight: gl.getUniformLocation(this.skyProg, 'uCamRight'),
      uCamUp: gl.getUniformLocation(this.skyProg, 'uCamUp'),
      uTanHalfFov: gl.getUniformLocation(this.skyProg, 'uTanHalfFov'),
      uAspect: gl.getUniformLocation(this.skyProg, 'uAspect'),
      uTime: gl.getUniformLocation(this.skyProg, 'uTime'),
    };

    this.beamLocs = {
      aPos: gl.getAttribLocation(this.beamProg, 'aPos'),
      uProj: gl.getUniformLocation(this.beamProg, 'uProj'),
      uView: gl.getUniformLocation(this.beamProg, 'uView'),
      uModel: gl.getUniformLocation(this.beamProg, 'uModel'),
      uColor: gl.getUniformLocation(this.beamProg, 'uColor'),
      uAlpha: gl.getUniformLocation(this.beamProg, 'uAlpha'),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  uploadMesh(data) {
    const gl = this.gl;
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);

    const colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.colors), gl.STATIC_DRAW);

    return {
      posBuf,
      normBuf,
      colBuf,
      count: data.positions.length / 3,
    };
  }

  resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(width * dpr));
    const h = Math.max(1, Math.floor(height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    return { width: w, height: h, aspect: w / h };
  }

  beginFrame(skyState, camPos, camTarget, fovRad, aspect, time) {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Camera basis for sky dome
    let fx = camTarget[0] - camPos[0], fy = camTarget[1] - camPos[1], fz = camTarget[2] - camPos[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; rz /= rl;

    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    // Sky pass
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
    gl.enableVertexAttribArray(this.skyLocs.aPos);
    gl.vertexAttribPointer(this.skyLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.skyLocs.uInvZenith, skyState.zenith);
    gl.uniform3fv(this.skyLocs.uHorizon, skyState.horizon);
    gl.uniform3fv(this.skyLocs.uSunColor, skyState.sunColor);
    gl.uniform3fv(this.skyLocs.uSunDir, skyState.sunDir);
    gl.uniform3f(this.skyLocs.uCamForward, fx, fy, fz);
    gl.uniform3f(this.skyLocs.uCamRight, rx, ry, rz);
    gl.uniform3f(this.skyLocs.uCamUp, ux, uy, uz);
    gl.uniform1f(this.skyLocs.uTanHalfFov, Math.tan(fovRad / 2));
    gl.uniform1f(this.skyLocs.uAspect, aspect);
    gl.uniform1f(this.skyLocs.uTime, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);

    const proj = mat4Perspective(fovRad, aspect, 0.5, 620);
    const view = mat4LookAt(camPos, camTarget);

    // Prepare lit shader uniforms
    gl.useProgram(this.litProg);
    gl.uniformMatrix4fv(this.litLocs.uProj, false, proj);
    gl.uniformMatrix4fv(this.litLocs.uView, false, view);
    gl.uniform3fv(this.litLocs.uSunDir, skyState.sunDir);
    gl.uniform3fv(this.litLocs.uSunColor, skyState.sunColor);
    gl.uniform3fv(this.litLocs.uAmbientSky, skyState.ambientSky);
    gl.uniform3fv(this.litLocs.uAmbientGround, skyState.ambientGround);
    gl.uniform3fv(this.litLocs.uFogColor, skyState.fogColor);
    gl.uniform3fv(this.litLocs.uCamPos, camPos);
    gl.uniform1f(this.litLocs.uFogDensity, skyState.fogDensity);

    this._proj = proj;
    this._view = view;
  }

  drawLit(mesh, modelMatrix, emissive = 0) {
    const gl = this.gl;
    gl.useProgram(this.litProg);
    gl.uniformMatrix4fv(this.litLocs.uModel, false, modelMatrix);
    gl.uniform1f(this.litLocs.uEmissive, emissive);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.enableVertexAttribArray(this.litLocs.aPos);
    gl.vertexAttribPointer(this.litLocs.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
    gl.enableVertexAttribArray(this.litLocs.aNorm);
    gl.vertexAttribPointer(this.litLocs.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.colBuf);
    gl.enableVertexAttribArray(this.litLocs.aCol);
    gl.vertexAttribPointer(this.litLocs.aCol, 3, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  drawBeam(mesh, modelMatrix, color, alpha) {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    gl.useProgram(this.beamProg);
    gl.uniformMatrix4fv(this.beamLocs.uProj, false, this._proj);
    gl.uniformMatrix4fv(this.beamLocs.uView, false, this._view);
    gl.uniformMatrix4fv(this.beamLocs.uModel, false, modelMatrix);
    gl.uniform3fv(this.beamLocs.uColor, color);
    gl.uniform1f(this.beamLocs.uAlpha, alpha);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.enableVertexAttribArray(this.beamLocs.aPos);
    gl.vertexAttribPointer(this.beamLocs.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);

    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
