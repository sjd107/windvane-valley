// Quest progression: 5 Wind Beacons, 3 Overlooks, active route target, and dusk-to-gold sky state.

import { LANDMARKS, OVERLOOKS } from './config.js';
import { clamp } from './noise.js';

export function createQuestState() {
  return {
    lit: Object.fromEntries(LANDMARKS.map((lm) => [lm.id, false])),
    overlooksFound: Object.fromEntries(OVERLOOKS.map((o) => [o.id, false])),
    bannerText: '',
    bannerSub: '',
    bannerTimer: 0,
    completed: false,
    shardsCollected: 0,
  };
}

export function getLitCount(quest) {
  let count = 0;
  for (const lm of LANDMARKS) {
    if (quest.lit[lm.id]) count++;
  }
  return count;
}

export function getActiveLandmark(quest, player) {
  let best = null;
  let bestDist = Infinity;
  for (const lm of LANDMARKS) {
    if (quest.lit[lm.id]) continue;
    const d = Math.hypot(player.x - lm.x, player.z - lm.z);
    if (d < bestDist) {
      bestDist = d;
      best = lm;
    }
  }
  return best;
}

export function updateQuests(quest, player, dt, callbacks) {
  if (quest.bannerTimer > 0) {
    quest.bannerTimer = Math.max(0, quest.bannerTimer - dt);
  }

  for (const lm of LANDMARKS) {
    if (quest.lit[lm.id]) continue;
    const d = Math.hypot(player.x - lm.x, player.z - lm.z);
    if (d <= lm.triggerRadius) {
      quest.lit[lm.id] = true;
      quest.bannerText = `${lm.name} Relit`;
      quest.bannerSub = `${lm.region} — ${getLitCount(quest)} / ${LANDMARKS.length} Beacons`;
      quest.bannerTimer = 4.2;
      callbacks?.onBeaconLit?.(lm);

      if (getLitCount(quest) === LANDMARKS.length && !quest.completed) {
        quest.completed = true;
        callbacks?.onAllLit?.();
      }
    }
  }

  for (const ov of OVERLOOKS) {
    if (quest.overlooksFound[ov.id]) continue;
    const d = Math.hypot(player.x - ov.x, player.z - ov.z);
    if (d <= ov.radius) {
      quest.overlooksFound[ov.id] = true;
      if (quest.bannerTimer <= 0.2) {
        quest.bannerText = ov.name;
        quest.bannerSub = 'Overlook Discovered';
        quest.bannerTimer = 3.0;
      }
    }
  }
}

function lerp3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

// Sky smoothly warms from crisp golden-blue twilight to radiant sunlit morning as beacons are lit.
export function getSkyState(litCount) {
  const t = clamp(litCount / LANDMARKS.length, 0, 1);
  const sunDirRaw = [0.58, 0.28 + t * 0.22, -0.76];
  const sl = Math.hypot(sunDirRaw[0], sunDirRaw[1], sunDirRaw[2]);

  return {
    sunDir: [sunDirRaw[0] / sl, sunDirRaw[1] / sl, sunDirRaw[2] / sl],
    zenith: lerp3([0.16, 0.34, 0.58], [0.22, 0.52, 0.82], t),
    horizon: lerp3([0.88, 0.68, 0.5], [0.96, 0.82, 0.62], t),
    sunColor: lerp3([1.0, 0.78, 0.48], [1.0, 0.9, 0.68], t),
    ambientSky: lerp3([0.36, 0.48, 0.66], [0.48, 0.62, 0.78], t),
    ambientGround: lerp3([0.24, 0.2, 0.18], [0.34, 0.28, 0.22], t),
    fogColor: lerp3([0.78, 0.66, 0.56], [0.84, 0.78, 0.68], t),
    fogDensity: 0.0028 - t * 0.0007,
  };
}
