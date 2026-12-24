// Central configuration for Windvane Valley: world bounds, landmarks, routes, and tuning.

export const WORLD = {
  size: 520,
  half: 260,
  gridRes: 148,
  seaLevel: -1.8,
  spawn: { x: -4, z: 54, yaw: 0.08 },
};

export const PLAYER = {
  walkSpeed: 11.5,
  sprintSpeed: 18.0,
  jumpSpeed: 9.8,
  gravity: 24.5,
  radius: 0.8,
  eyeHeight: 2.3,
  skiffBaseSpeed: 24.0,
  skiffBoostSpeed: 37.5,
  skiffAccel: 26.0,
  skiffTurnRate: 2.45,
  skiffRoadBonus: 1.24,
  maxStamina: 100,
};

export const LANDMARKS = [
  {
    id: 'sunmill',
    name: 'Sunmill Spire',
    region: 'Meadow Crossroads',
    kind: 'windmill',
    x: 2,
    z: -24,
    radius: 10.5,
    triggerRadius: 11.5,
    color: [0.95, 0.72, 0.34],
    beamHeight: 74,
    hint: 'Follow the north stone road across the meadow.',
  },
  {
    id: 'saltwind',
    name: 'Saltwind Beacon',
    region: 'Saltwind Coast',
    kind: 'lighthouse',
    x: 118,
    z: 6,
    radius: 10.0,
    triggerRadius: 12.0,
    color: [0.92, 0.42, 0.34],
    beamHeight: 82,
    hint: 'Ride the east causeway out to the sea headland.',
  },
  {
    id: 'amber',
    name: 'Amber Archway',
    region: 'Amber Grove',
    kind: 'arch',
    x: -116,
    z: -10,
    radius: 10.5,
    triggerRadius: 12.5,
    color: [0.96, 0.58, 0.22],
    beamHeight: 72,
    hint: 'Take the western forest path beneath the redwoods.',
  },
  {
    id: 'ochre',
    name: 'Ochre Bridge',
    region: 'Ochre Canyon',
    kind: 'bridge',
    x: 26,
    z: 126,
    radius: 11.0,
    triggerRadius: 12.5,
    color: [0.9, 0.48, 0.32],
    beamHeight: 76,
    hint: 'Head south past the stone gate into the terracotta canyon.',
  },
  {
    id: 'highvane',
    name: 'Highvane Observatory',
    region: 'Alpine Ridge',
    kind: 'observatory',
    x: -14,
    z: -148,
    radius: 12.0,
    triggerRadius: 14.0,
    color: [0.58, 0.85, 1.0],
    beamHeight: 110,
    hint: 'Climb the northern ridge path to the summit dome.',
  },
];

export const OVERLOOKS = [
  { id: 'gate', name: 'Harbor Gate Overlook', x: -4, z: 54, radius: 13 },
  { id: 'bluff', name: 'Eastwind Bluff', x: 74, z: -48, radius: 12 },
  { id: 'pine', name: 'Redwood Ridge', x: -78, z: -78, radius: 12 },
];

// Smooth polyline roads connecting Harbor Gate, Crossroads, and all 5 landmarks.
export const ROADS = [
  // Central Spine: Ochre Bridge -> Harbor Gate -> Sunmill -> Highvane Summit
  [
    [26, 126],
    [16, 98],
    [4, 74],
    [-4, 54],
    [0, 26],
    [2, 2],
    [2, -24],
    [-6, -64],
    [-24, -98],
    [-18, -124],
    [-14, -148],
  ],
  // East Coast Road: Crossroads -> Saltwind Beacon
  [
    [0, 26],
    [32, 22],
    [66, 18],
    [94, 12],
    [118, 6],
  ],
  // West Forest Road: Crossroads -> Amber Archway
  [
    [0, 26],
    [-34, 18],
    [-68, 6],
    [-94, -2],
    [-116, -10],
  ],
  // Scenic North-East Ridge Loop: Saltwind -> Eastwind Bluff -> Sunmill
  [
    [118, 6],
    [104, -26],
    [74, -48],
    [38, -40],
    [2, -24],
  ],
  // Scenic West-North Shortcut: Amber Archway -> Redwood Ridge -> Highvane
  [
    [-116, -10],
    [-104, -46],
    [-78, -78],
    [-48, -112],
    [-14, -148],
  ],
];

// Boost rings placed along scenic roads and shortcuts.
export const BOOST_RINGS = [
  { x: 0, z: 10, yaw: 0.05 },
  { x: 52, z: 20, yaw: Math.PI * 0.52 },
  { x: 88, z: -38, yaw: -0.68 },
  { x: -58, z: 9, yaw: -Math.PI * 0.45 },
  { x: -64, z: -96, yaw: 0.62 },
  { x: 10, z: 86, yaw: -0.2 },
  { x: -16, z: -84, yaw: 0.25 },
];
