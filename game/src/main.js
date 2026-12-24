// Main game loop, camera rig, world assembly, UI state, and deterministic screenshot views.

import { BOOST_RINGS, LANDMARKS, WORLD } from './config.js';
import { SoundEngine } from './audio.js';
import { createPlayerState, resetPlayerToGate, updatePlayer } from './entities.js';
import { HudRenderer } from './hud.js';
import { InputController } from './input.js';
import { buildStaticWorldProps, buildTerrainMesh, buildWaterMesh, generateWindShards } from './landmarks.js';
import {
  buildBeamMesh,
  buildCharacterMesh,
  buildRingMesh,
  buildShardMesh,
  buildSkiffMesh,
  buildWindmillBladeMesh,
} from './meshes.js';
import { createQuestState, getLitCount, getSkyState, updateQuests } from './quests.js';
import { getTerrainHeight } from './terrain.js';
import { mat4Identity, mat4TRS, WebGLRenderer } from './webgl.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 1);

const glCanvas = document.getElementById('gl-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const completeOverlay = document.getElementById('complete-overlay');
const completeStats = document.getElementById('complete-stats');

const renderer = new WebGLRenderer(glCanvas);
const hud = new HudRenderer(hudCanvas);
const input = new InputController(glCanvas);
const sound = new SoundEngine();

// Upload procedural meshes
const terrainMesh = renderer.uploadMesh(buildTerrainMesh());
const waterMesh = renderer.uploadMesh(buildWaterMesh());
const propsMesh = renderer.uploadMesh(buildStaticWorldProps(seed));
const characterMesh = renderer.uploadMesh(buildCharacterMesh());
const skiffMesh = renderer.uploadMesh(buildSkiffMesh());
const windmillBladeMesh = renderer.uploadMesh(buildWindmillBladeMesh());
const shardMesh = renderer.uploadMesh(buildShardMesh());
const ringMesh = renderer.uploadMesh(buildRingMesh());
const beamMesh = renderer.uploadMesh(buildBeamMesh());

const player = createPlayerState();
const quest = createQuestState();
const shards = generateWindShards();

let mode = 'title'; // 'title' | 'play' | 'pause'
let showMap = false;
let elapsed = 0;
let aspect = 16 / 9;

// Smooth camera state
const camPos = [player.x, player.y + 8, player.z + 18];
const camTarget = [player.x, player.y + 2, player.z - 12];

function handleResize() {
  const info = renderer.resize(window.innerWidth, window.innerHeight);
  hud.resize(window.innerWidth, window.innerHeight);
  aspect = info.aspect;
}
window.addEventListener('resize', handleResize);
handleResize();

function applyShotPreset(shot) {
  if (!shot) return;
  titleOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  completeOverlay.classList.add('hidden');
  mode = 'play';

  if (shot === 'cover') {
    player.x = 1;
    player.z = 26;
    player.y = getTerrainHeight(player.x, player.z) + 0.35;
    player.yaw = 0.02;
    player.camYaw = 0.02;
    player.camPitch = 0.2;
    player.onSkiff = true;
    player.speed = 18;
    player.trail = [[-12, 82], [-6, 62], [-2, 42], [1, 26]];
    quest.lit.ochre = true;
    quest.shardsCollected = 3;
    shards[0].collected = true;
  } else if (shot === 'coast') {
    player.x = 80;
    player.z = 16;
    player.y = getTerrainHeight(player.x, player.z) + 0.35;
    player.yaw = -Math.PI * 0.48;
    player.camYaw = -Math.PI * 0.44;
    player.camPitch = 0.16;
    player.onSkiff = true;
    player.speed = 26;
    player.boostTimer = 2.0;
    player.trail = [[-4, 52], [0, 26], [32, 22], [58, 19], [80, 16]];
    quest.lit.sunmill = true;
    quest.lit.ochre = true;
    quest.shardsCollected = 7;
    shards[4].collected = true;
  } else if (shot === 'map') {
    player.x = -10;
    player.z = -18;
    player.y = getTerrainHeight(player.x, player.z) + 0.35;
    player.yaw = 0.35;
    player.camYaw = 0.35;
    player.trail = [[-4, 52], [0, 26], [2, -24], [-10, -18]];
    quest.lit.sunmill = true;
    quest.lit.saltwind = true;
    quest.lit.ochre = true;
    quest.overlooksFound.gate = true;
    quest.overlooksFound.bluff = true;
    quest.shardsCollected = 10;
    showMap = true;
  } else if (shot === 'summit') {
    player.x = -14;
    player.z = -104;
    player.y = getTerrainHeight(player.x, player.z) + 0.35;
    player.yaw = 0.0;
    player.camYaw = 0.0;
    player.camPitch = 0.14;
    player.onSkiff = false;
    player.speed = 8;
    player.trail = [[-4, 52], [0, 26], [2, -24], [-6, -64], [-14, -104]];
    LANDMARKS.forEach((lm) => { quest.lit[lm.id] = true; });
    quest.shardsCollected = 14;
    shards[15].collected = true;
    quest.bannerText = 'Highvane Observatory Relit';
    quest.bannerSub = 'Alpine Ridge — 5 / 5 Beacons';
    quest.bannerTimer = 3.5;
  }
}

applyShotPreset(shotMode);

// UI buttons
document.getElementById('play-btn').addEventListener('click', () => {
  sound.unlock();
  titleOverlay.classList.add('hidden');
  mode = 'play';
});

document.getElementById('resume-btn').addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  mode = 'play';
});

document.getElementById('continue-btn').addEventListener('click', () => {
  completeOverlay.classList.add('hidden');
  mode = 'play';
});

input.handlers.onToggleSkiff = () => {
  if (mode !== 'play') return;
  player.onSkiff = !player.onSkiff;
  sound.playTone(player.onSkiff ? 290 : 210, 0.18, 0.08, 'triangle');
};

input.handlers.onToggleMap = () => {
  if (mode !== 'play') return;
  showMap = !showMap;
};

input.handlers.onReset = () => {
  if (mode !== 'play') return;
  resetPlayerToGate(player);
};

input.handlers.onEscape = () => {
  if (showMap) {
    showMap = false;
    return;
  }
  if (mode === 'play') {
    mode = 'pause';
    pauseOverlay.classList.remove('hidden');
  } else if (mode === 'pause') {
    mode = 'play';
    pauseOverlay.classList.add('hidden');
  }
};

function updateCamera(dt) {
  if (mode === 'title') {
    // Sweeping scenic orbit showcasing Harbor Gate, Sunmill Spire, Coast, and Alpine Ridge
    const ang = elapsed * 0.14;
    const radius = 34;
    const cx = -4 + Math.sin(ang) * radius * 0.55;
    const cz = 66 + Math.cos(ang) * 14;
    const cy = Math.max(getTerrainHeight(cx, cz) + 8, 19);
    camPos[0] = cx;
    camPos[1] = cy;
    camPos[2] = cz;
    camTarget[0] = 2;
    camTarget[1] = 12;
    camTarget[2] = -36;
    return;
  }

  const dist = player.onSkiff ? 13.8 : 9.8;
  const height = (player.onSkiff ? 4.8 : 3.8) + Math.sin(player.camPitch) * dist * 0.68;
  const desiredX = player.x + Math.sin(player.camYaw) * dist;
  const desiredZ = player.z + Math.cos(player.camYaw) * dist;
  const minY = getTerrainHeight(desiredX, desiredZ) + 2.2;
  const desiredY = Math.max(minY, player.y + height);

  const smooth = shotMode ? 1 : Math.min(1, dt * 8.5);
  camPos[0] += (desiredX - camPos[0]) * smooth;
  camPos[1] += (desiredY - camPos[1]) * smooth;
  camPos[2] += (desiredZ - camPos[2]) * smooth;

  const lookAheadX = player.x - Math.sin(player.camYaw) * 12;
  const lookAheadZ = player.z - Math.cos(player.camYaw) * 12;
  const lookAheadY = player.y + (player.onSkiff ? 3.0 : 2.5);

  camTarget[0] += (lookAheadX - camTarget[0]) * smooth;
  camTarget[1] += (lookAheadY - camTarget[1]) * smooth;
  camTarget[2] += (lookAheadZ - camTarget[2]) * smooth;
}

const identity = mat4Identity();

function renderScene() {
  const litCount = getLitCount(quest);
  const sky = getSkyState(litCount);
  const fov = (player.boostTimer > 0 ? 64 : 56) * (Math.PI / 180);

  renderer.beginFrame(sky, camPos, camTarget, fov, aspect, elapsed);

  // Terrain, water, landmarks, and biome props
  renderer.drawLit(terrainMesh, identity, 0);
  const waterMat = mat4TRS(0, Math.sin(elapsed * 0.9) * 0.08, 0);
  renderer.drawLit(waterMesh, waterMat, 0.14);
  renderer.drawLit(propsMesh, identity, 0);

  // Rotating Windmill blades on Sunmill Spire
  const sunmill = LANDMARKS[0];
  const smY = getTerrainHeight(sunmill.x, sunmill.z) + 12.6;
  const bladeMat = mat4TRS(sunmill.x, smY, sunmill.z + 3.9, 0, 0, elapsed * 0.85);
  renderer.drawLit(windmillBladeMesh, bladeMat, 0);

  // Boost rings
  for (let i = 0; i < BOOST_RINGS.length; i++) {
    const r = BOOST_RINGS[i];
    const ry = getTerrainHeight(r.x, r.z);
    const mat = mat4TRS(r.x, ry + 0.1, r.z, r.yaw, 0, 0);
    renderer.drawLit(ringMesh, mat, 0.45);
  }

  // Wind shards
  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    if (s.collected) continue;
    const hover = Math.sin(elapsed * 2.4 + i) * 0.45;
    const mat = mat4TRS(s.x, s.y + hover, s.z, elapsed * 1.4 + i, 0, 0);
    renderer.drawLit(shardMesh, mat, 0.72);
  }

  // Player & Wind Skiff
  const bob = Math.sin(player.bobPhase) * (player.onSkiff ? 0.12 : 0.09);
  if (player.onSkiff) {
    const bank = Math.max(-0.22, Math.min(0.22, (player.camYaw - player.yaw) * 0.4));
    const skiffMat = mat4TRS(player.x, player.y + bob, player.z, player.yaw, 0, bank);
    renderer.drawLit(skiffMesh, skiffMat, 0);
    const riderMat = mat4TRS(player.x, player.y + 0.55 + bob, player.z + 0.15, player.yaw, 0, bank * 0.7, 0.88, 0.88, 0.88);
    renderer.drawLit(characterMesh, riderMat, 0);
  } else {
    const charMat = mat4TRS(player.x, player.y + bob * 0.5, player.z, player.yaw, 0, 0);
    renderer.drawLit(characterMesh, charMat, 0);
  }

  // Landmark beacon sky beams (subtle cool glow when unlit, bright warm pillar when lit)
  for (const lm of LANDMARKS) {
    const ly = getTerrainHeight(lm.x, lm.z) + 12;
    const lit = quest.lit[lm.id];
    const beamMat = mat4TRS(lm.x, ly, lm.z, 0, 0, 0, lit ? 1.5 : 0.7, lm.beamHeight, lit ? 1.5 : 0.7);
    const beamCol = lit ? [1.0, 0.82, 0.42] : [0.45, 0.86, 1.0];
    renderer.drawBeam(beamMesh, beamMat, beamCol, lit ? 0.56 : 0.24);
  }

  // Draw crisp 2D HUD and 1:1 terrain minimap
  hud.render(player, quest, shards, showMap, mode === 'title');
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (mode === 'play' && !showMap && !shotMode) {
    updatePlayer(player, input, dt, shards, {
      onJump: () => sound.playJump(),
      onShard: () => {
        quest.shardsCollected += 1;
        sound.playShard();
      },
      onBoost: () => sound.playBoost(),
    });
    updateQuests(quest, player, dt, {
      onBeaconLit: () => sound.playBeaconLit(),
      onAllLit: () => {
        completeStats.textContent = `You relit all ${LANDMARKS.length} Wind Beacons and collected ${quest.shardsCollected} of ${shards.length} Wind Shards.`;
        completeOverlay.classList.remove('hidden');
      },
    });
    sound.updateWind(player.speed);
  }

  updateCamera(dt);
  renderScene();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
