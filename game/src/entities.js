// Player & Wind Skiff physics, terrain grounding, boost rings, and shard pickup.

import { BOOST_RINGS, PLAYER, WORLD } from './config.js';
import { clamp } from './noise.js';
import { getRoadMask, getTerrainHeight } from './terrain.js';

export function createPlayerState() {
  const y = getTerrainHeight(WORLD.spawn.x, WORLD.spawn.z);
  return {
    x: WORLD.spawn.x,
    y,
    z: WORLD.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: WORLD.spawn.yaw,
    camYaw: WORLD.spawn.yaw,
    camPitch: 0.24,
    speed: 0,
    grounded: true,
    onSkiff: true,
    stamina: PLAYER.maxStamina,
    boostTimer: 0,
    bobPhase: 0,
    trail: [[WORLD.spawn.x, WORLD.spawn.z]],
  };
}

export function resetPlayerToGate(player) {
  player.x = WORLD.spawn.x;
  player.z = WORLD.spawn.z;
  player.y = getTerrainHeight(player.x, player.z);
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.yaw = WORLD.spawn.yaw;
  player.camYaw = WORLD.spawn.yaw;
  player.speed = 0;
  player.grounded = true;
  player.boostTimer = 0;
}

export function updatePlayer(player, input, dt, shards, callbacks) {
  // Camera yaw via keyboard Q/E or mouse delta
  if (input.isDown('KeyQ')) player.camYaw += 1.9 * dt;
  if (input.isDown('KeyE')) player.camYaw -= 1.9 * dt;
  player.camYaw -= input.consumeMouseDX() * 0.0042;
  player.camPitch = clamp(player.camPitch + input.consumeMouseDY() * 0.0032, 0.06, 0.62);

  let forward = 0;
  let strafe = 0;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) forward += 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) forward -= 1;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) strafe -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) strafe += 1;

  const sprinting = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
  const roadBonus = 1 + getRoadMask(player.x, player.z) * (PLAYER.skiffRoadBonus - 1);

  if (player.boostTimer > 0) player.boostTimer = Math.max(0, player.boostTimer - dt);

  // Stamina drains when boosting/sprinting, recharges otherwise
  const wantsBoost = sprinting && forward > 0 && player.stamina > 2;
  if (wantsBoost) {
    player.stamina = Math.max(0, player.stamina - (player.onSkiff ? 26 : 20) * dt);
  } else {
    player.stamina = Math.min(PLAYER.maxStamina, player.stamina + 22 * dt);
  }

  const fx = -Math.sin(player.camYaw);
  const fz = -Math.cos(player.camYaw);
  const rx = Math.cos(player.camYaw);
  const rz = -Math.sin(player.camYaw);

  let moveX = fx * forward + rx * strafe;
  let moveZ = fz * forward + rz * strafe;
  const moveLen = Math.hypot(moveX, moveZ);
  if (moveLen > 0.001) {
    moveX /= moveLen;
    moveZ /= moveLen;
  }

  const maxSpeed = player.onSkiff
    ? ((wantsBoost || player.boostTimer > 0 ? PLAYER.skiffBoostSpeed : PLAYER.skiffBaseSpeed) * roadBonus)
    : (wantsBoost ? PLAYER.sprintSpeed : PLAYER.walkSpeed);

  const accel = player.onSkiff ? PLAYER.skiffAccel : 36;
  const targetVx = moveX * maxSpeed;
  const targetVz = moveZ * maxSpeed;

  player.vx += (targetVx - player.vx) * Math.min(1, accel * dt / Math.max(8, maxSpeed));
  player.vz += (targetVz - player.vz) * Math.min(1, accel * dt / Math.max(8, maxSpeed));

  player.x += player.vx * dt;
  player.z += player.vz * dt;

  // Keep inside playable valley radius
  const distFromCenter = Math.hypot(player.x, player.z);
  const maxR = WORLD.half - 24;
  if (distFromCenter > maxR) {
    const s = maxR / distFromCenter;
    player.x *= s;
    player.z *= s;
  }

  const groundY = Math.max(WORLD.seaLevel + 0.15, getTerrainHeight(player.x, player.z));
  const targetGround = groundY + (player.onSkiff ? 0.35 : 0);

  if (input.consumeJump() && player.grounded) {
    player.vy = player.onSkiff ? PLAYER.jumpSpeed * 1.15 : PLAYER.jumpSpeed;
    player.grounded = false;
    callbacks?.onJump?.();
  }

  player.vy -= PLAYER.gravity * dt;
  player.y += player.vy * dt;

  if (player.y <= targetGround) {
    player.y = targetGround;
    player.vy = 0;
    player.grounded = true;
  }

  player.speed = Math.hypot(player.vx, player.vz);
  if (player.speed > 0.6) {
    const desiredYaw = Math.atan2(-player.vx, -player.vz);
    let diff = desiredYaw - player.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.yaw += diff * Math.min(1, (player.onSkiff ? 6.5 : 10) * dt);
    player.bobPhase += player.speed * dt * (player.onSkiff ? 0.35 : 0.85);
  }

  // Record breadcrumb trail for minimap & world map
  const last = player.trail[player.trail.length - 1];
  if (!last || Math.hypot(player.x - last[0], player.z - last[1]) > 5.0) {
    player.trail.push([player.x, player.z]);
    if (player.trail.length > 260) player.trail.shift();
  }

  // Check Wind Shards pickup
  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    if (s.collected) continue;
    const d = Math.hypot(player.x - s.x, player.z - s.z);
    if (d < 4.2) {
      s.collected = true;
      player.stamina = PLAYER.maxStamina;
      player.boostTimer = Math.max(player.boostTimer, 1.4);
      callbacks?.onShard?.(s);
    }
  }

  // Check Boost Rings
  for (let i = 0; i < BOOST_RINGS.length; i++) {
    const ring = BOOST_RINGS[i];
    const ry = getTerrainHeight(ring.x, ring.z);
    if (Math.hypot(player.x - ring.x, player.z - ring.z) < 4.6 && Math.abs(player.y - (ry + 3.2)) < 5.5) {
      if (player.boostTimer < 1.8) {
        player.boostTimer = 2.6;
        player.stamina = PLAYER.maxStamina;
        callbacks?.onBoost?.(ring);
      }
    }
  }
}
