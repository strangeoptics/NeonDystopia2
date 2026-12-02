import { ItemTemplateId, spawnItem } from '../data/items';
import { NpcTemplateId, spawnNpc } from '../data/npcs';
import { Entity, LightSource, RGB, Tile, Vehicle, WorldItem } from '../types';
import {
  acidPoolTile,
  B2_Z,
  B3_Z,
  B4_Z,
  bedTile,
  C_NEON_CYAN,
  counterTile,
  doorTile,
  drawBoxWalls,
  electrifiedWaterTile,
  fillRect,
  floorTile,
  GROUND_Z,
  landingTile,
  makeTile,
  placeNeonHorizontal,
  setTile,
  stairsDownTile,
  stairsUpTile,
  steamVentTile,
  terminalTile,
  wallTile,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './tiles';

// --- Deterministic Seeded PRNG (Mulberry32) ---

interface Rng {
  next: () => number;
  int: (min: number, max: number) => number;
  chance: (prob: number) => boolean;
  pick: <T>(arr: readonly T[]) => T;
}

export function createRng(seed: number): Rng {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (prob) => next() < prob,
    pick: <T>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)],
  };
}

interface Room {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  isAnchor?: boolean;
}

function makeRoom(x1: number, y1: number, x2: number, y2: number, isAnchor = false): Room {
  const rx1 = Math.max(2, Math.min(WORLD_WIDTH - 4, x1));
  const ry1 = Math.max(2, Math.min(WORLD_HEIGHT - 4, y1));
  const rx2 = Math.max(rx1 + 1, Math.min(WORLD_WIDTH - 3, x2));
  const ry2 = Math.max(ry1 + 1, Math.min(WORLD_HEIGHT - 3, y2));
  return {
    x1: rx1,
    y1: ry1,
    x2: rx2,
    y2: ry2,
    cx: Math.floor((rx1 + rx2) / 2),
    cy: Math.floor((ry1 + ry2) / 2),
    isAnchor,
  };
}

function roomsOverlap(a: Room, b: Room, pad = 2): boolean {
  return a.x1 - pad <= b.x2 && a.x2 + pad >= b.x1 && a.y1 - pad <= b.y2 && a.y2 + pad >= b.y1;
}

/**
 * Computes a Minimum Spanning Tree over rooms plus `extraLoops` random short-cycle edges
 * so every anchor and chamber is 100% reachable with looping tactical routes.
 */
function buildRoomEdges(rooms: Room[], rng: Rng, extraLoops: number): Array<[number, number]> {
  const n = rooms.length;
  if (n <= 1) return [];

  const connected = new Set<number>([0]);
  const edges: Array<[number, number]> = [];
  const edgeKeys = new Set<string>();

  const addEdge = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (edgeKeys.has(key)) return false;
    edgeKeys.add(key);
    edges.push([a, b]);
    return true;
  };

  while (connected.size < n) {
    let bestA = -1;
    let bestB = -1;
    let bestDist = Infinity;

    for (const a of connected) {
      for (let b = 0; b < n; b++) {
        if (connected.has(b)) continue;
        const d = Math.hypot(rooms[a].cx - rooms[b].cx, rooms[a].cy - rooms[b].cy);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestA === -1 || bestB === -1) break;
    connected.add(bestB);
    addEdge(bestA, bestB);
  }

  // Add extra loop corridors between nearby rooms for non-linear exploration
  let added = 0;
  for (let tries = 0; tries < extraLoops * 8 && added < extraLoops; tries++) {
    const a = rng.int(0, n - 1);
    const b = rng.int(0, n - 1);
    if (a === b) continue;
    const d = Math.hypot(rooms[a].cx - rooms[b].cx, rooms[a].cy - rooms[b].cy);
    if (d <= 36 && addEdge(a, b)) {
      added++;
    }
  }

  return edges;
}

/**
 * Wraps every carved walkable/water tile with themed wall masonry on adjacent void rock cells.
 */
function wrapCarvedWalls(grid: Tile[][], wallFactory: () => Tile): void {
  const toWall: Array<[number, number]> = [];
  for (let y = 1; y < WORLD_HEIGHT - 1; y++) {
    for (let x = 1; x < WORLD_WIDTH - 1; x++) {
      const t = grid[y][x];
      if (t.kind !== 'wall' || t.glyph !== ' ') continue;
      let touchesOpen = false;
      for (let oy = -1; oy <= 1 && !touchesOpen; oy++) {
        for (let ox = -1; ox <= 1 && !touchesOpen; ox++) {
          if (ox === 0 && oy === 0) continue;
          const nb = grid[y + oy][x + ox];
          if (nb.walkable || nb.kind === 'water') {
            touchesOpen = true;
          }
        }
      }
      if (touchesOpen) toWall.push([x, y]);
    }
  }
  for (const [x, y] of toWall) {
    grid[y][x] = wallFactory();
  }
}

/**
 * Places deterministic environmental hazard patches (acid puddles, electrified runoff,
 * and leaking steam pipes) on plain walkable floor tiles away from ladder anchors and spawns.
 */
function placeHazardPatches(
  grid: Tile[][],
  rng: Rng,
  anchors: Array<[number, number]>,
  usedSpawns: Set<string>,
  zLevel: number,
  lights: LightSource[],
  counts: { acid: number; shock: number; steam: number; isPlasmaSteam?: boolean }
): void {
  const candidates: Array<[number, number]> = [];
  for (let y = 2; y < WORLD_HEIGHT - 2; y++) {
    for (let x = 2; x < WORLD_WIDTH - 2; x++) {
      if (grid[y][x].kind !== 'floor') continue;
      if (usedSpawns.has(`${x},${y}`)) continue;
      let tooClose = false;
      for (const [ax, ay] of anchors) {
        if (Math.hypot(x - ax, y - ay) < 3.5) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) candidates.push([x, y]);
    }
  }
  if (candidates.length === 0) return;

  const placed = new Set<string>();
  const canPlace = (x: number, y: number): boolean => {
    if (x < 2 || y < 2 || x >= WORLD_WIDTH - 2 || y >= WORLD_HEIGHT - 2) return false;
    const key = `${x},${y}`;
    if (placed.has(key) || usedSpawns.has(key)) return false;
    if (grid[y][x].kind !== 'floor') return false;
    for (const [ax, ay] of anchors) {
      if (Math.hypot(x - ax, y - ay) < 3.5) return false;
    }
    return true;
  };

  const spawnCluster = (
    count: number,
    maxSize: number,
    factory: () => Tile,
    lightColor?: RGB,
    flicker = false
  ) => {
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let i = 0; i < count; i++) {
      let cx = -1;
      let cy = -1;
      for (let tries = 0; tries < 25; tries++) {
        const [rx, ry] = rng.pick(candidates);
        if (canPlace(rx, ry)) {
          cx = rx;
          cy = ry;
          break;
        }
      }
      if (cx === -1) continue;

      grid[cy][cx] = factory();
      placed.add(`${cx},${cy}`);
      if (lightColor) {
        lights.push({ x: cx, y: cy, z: zLevel, radius: 3.4, intensity: 0.45, color: lightColor, flicker });
      }

      const targetSize = maxSize > 1 ? rng.int(1, maxSize) : 1;
      let curX = cx;
      let curY = cy;
      for (let s = 1; s < targetSize; s++) {
        const [dx, dy] = rng.pick(dirs);
        const nx = curX + dx;
        const ny = curY + dy;
        if (canPlace(nx, ny)) {
          grid[ny][nx] = factory();
          placed.add(`${nx},${ny}`);
          curX = nx;
          curY = ny;
        }
      }
    }
  };

  spawnCluster(counts.acid, 3, acidPoolTile, { r: 95, g: 245, b: 68 }, false);
  spawnCluster(counts.shock, 3, electrifiedWaterTile, { r: 85, g: 215, b: 255 }, true);
  spawnCluster(counts.steam, 1, () => steamVentTile(Boolean(counts.isPlasmaSteam)));
}

/**
 * Carves an L-shaped corridor (width 2 or 3) between two room centers.
 */
function carveCorridor(
  grid: Tile[][],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth: number,
  floorFactory: () => Tile,
  horizFirst: boolean,
  protectedWaterMask?: Set<string>
): void {
  const paintBrush = (cx: number, cy: number) => {
    for (let oy = -halfWidth; oy <= halfWidth; oy++) {
      for (let ox = -halfWidth; ox <= halfWidth; ox++) {
        const tx = cx + ox;
        const ty = cy + oy;
        if (tx <= 1 || ty <= 1 || tx >= WORLD_WIDTH - 2 || ty >= WORLD_HEIGHT - 2) continue;
        if (grid[ty][tx].kind === 'wall') {
          grid[ty][tx] = floorFactory();
        }
      }
    }
    protectedWaterMask?.add(`${cx},${cy}`);
  };

  let cx = x1;
  let cy = y1;
  paintBrush(cx, cy);

  if (horizFirst) {
    while (cx !== x2) {
      cx += Math.sign(x2 - cx);
      paintBrush(cx, cy);
    }
    while (cy !== y2) {
      cy += Math.sign(y2 - cy);
      paintBrush(cx, cy);
    }
  } else {
    while (cy !== y2) {
      cy += Math.sign(y2 - cy);
      paintBrush(cx, cy);
    }
    while (cx !== x2) {
      cx += Math.sign(x2 - cx);
      paintBrush(cx, cy);
    }
  }
}

/**
 * Collects walkable floor tiles suitable for spawning creatures or items,
 * respecting minimum distance from stair/manhole anchors and existing spawns.
 */
function findSpawnTile(
  grid: Tile[][],
  rng: Rng,
  avoidPoints: Array<[number, number]>,
  minDistFromAvoid: number,
  usedKeys: Set<string>,
  preferredRoom?: Room
): [number, number] | null {
  const candidates: Array<[number, number]> = [];
  const xMin = preferredRoom ? preferredRoom.x1 : 2;
  const xMax = preferredRoom ? preferredRoom.x2 : WORLD_WIDTH - 3;
  const yMin = preferredRoom ? preferredRoom.y1 : 2;
  const yMax = preferredRoom ? preferredRoom.y2 : WORLD_HEIGHT - 3;

  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const t = grid[y][x];
      if (t.kind !== 'floor' && t.kind !== 'carpet') continue;
      const key = `${x},${y}`;
      if (usedKeys.has(key)) continue;
      let tooClose = false;
      for (const [ax, ay] of avoidPoints) {
        if (Math.hypot(x - ax, y - ay) < minDistFromAvoid) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) candidates.push([x, y]);
    }
  }

  if (candidates.length === 0) return null;
  const chosen = rng.pick(candidates);
  usedKeys.add(`${chosen[0]},${chosen[1]}`);
  return chosen;
}

/**
 * B1 — Undercity Metro Station (z = 3):
 * Connects Main Ave SUB kiosk (41,26) and East Kowloon SUB kiosk (68,28)
 * with a live 16-tile Maglev Express train racing through the tunnel.
 */
export function buildSubwayStation(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  vehicles: Vehicle[],
  items: WorldItem[]
): Tile[][] {
  const rockTile = () =>
    makeTile('wall', ' ', { r: 22, g: 24, b: 28 }, false, true, 'Subterranean Concrete', 'Dense underground foundation wall.', true);
  const trackBedBg: RGB = { r: 16, g: 18, b: 24 };
  const trackTile = (glyph: string, fg: RGB, name = 'Subway Track') =>
    makeTile('asphalt', glyph, fg, true, false, name, 'Electrified maglev metro rail bed. Watch for express trains!', true, trackBedBg);
  const safetyEdgeTile = () =>
    makeTile('carpet', '═', { r: 245, g: 215, b: 48 }, true, false, 'Platform Safety Line', 'Yellow tactile warning strip along the subway platform edge.', true);

  const b1: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => rockTile())),
  ];

  // East-West Subway Tunnel & Tracks
  for (let x = 0; x < WORLD_WIDTH; x++) {
    setTile(b1, 0, x, 31, wallTile('═', true, 'Tunnel Wall'));
    setTile(b1, 0, x, 32, trackTile('·', { r: 58, g: 64, b: 74 }, 'Track Gravel'));
    setTile(b1, 0, x, 33, trackTile('═', { r: 118, g: 132, b: 148 }, 'Steel Metro Rail'));
    setTile(b1, 0, x, 34, trackTile('·', { r: 64, g: 72, b: 84 }, 'Maglev Rail Bed'));
    setTile(b1, 0, x, 35, trackTile('═', { r: 118, g: 132, b: 148 }, 'Steel Metro Rail'));
    setTile(b1, 0, x, 36, trackTile('·', { r: 58, g: 64, b: 74 }, 'Track Gravel'));
    setTile(b1, 0, x, 37, wallTile('═', true, 'Tunnel Wall'));
  }

  // Concourse & Platform
  fillRect(b1, 0, 25, 24, 75, 30, () =>
    floorTile(true, 'Metro Station Tile', 'Grimy tiled underground concourse echoing with distant train hum.')
  );
  drawBoxWalls(b1, 0, 24, 23, 76, 31, true, true);
  for (let x = 25; x <= 75; x++) setTile(b1, 0, x, 31, safetyEdgeTile());

  for (let x = 35; x <= 75; x++) {
    setTile(b1, 0, x, 29, counterTile('─', 'Ticket Barrier', 'Automated metro turnstile barrier.'));
  }
  for (const gx of [42, 52, 62, 68]) setTile(b1, 0, gx, 29, doorTile(true));

  // West Maintenance Room
  for (let y = 24; y <= 29; y++) setTile(b1, 0, 34, y, wallTile('║', true, 'Maintenance Bulkhead'));
  for (let x = 25; x <= 33; x++) setTile(b1, 0, x, 29, wallTile('═', true, 'Maintenance Bulkhead'));
  setTile(b1, 0, 34, 26, doorTile(false));
  setTile(b1, 0, 26, 25, terminalTile('Transit Control', 'Routing console for Undercity Metro Line 4.'));
  setTile(b1, 0, 27, 25, terminalTile('Power Breaker', 'High-voltage rail substation panel.'));

  // Main & East Stairwells UP to GF
  setTile(b1, 0, 40, 26, landingTile());
  setTile(b1, 0, 41, 26, stairsUpTile());
  setTile(b1, 0, 42, 26, stairsUpTile());
  setTile(b1, 0, 40, 28, landingTile());
  setTile(b1, 0, 41, 28, stairsUpTile());
  setTile(b1, 0, 42, 28, stairsUpTile());

  setTile(b1, 0, 67, 28, landingTile());
  setTile(b1, 0, 68, 28, stairsUpTile());
  setTile(b1, 0, 69, 28, stairsUpTile());

  placeNeonHorizontal(b1, 0, 47, 23, 'METRO LINE 4', C_NEON_CYAN);
  setTile(b1, 0, 45, 24, terminalTile('Ticket Kiosk', 'Dispenses single-ride Undercity Metro passes.'));
  setTile(b1, 0, 46, 24, terminalTile('Ticket Kiosk', 'Dispenses single-ride Undercity Metro passes.'));
  setTile(b1, 0, 58, 24, terminalTile('Synth-Drink Vending', 'Glowing blue beverage machine humming softly.'));
  setTile(b1, 0, 63, 24, terminalTile('Transit Map', 'Flickering holographic subway route display.'));

  for (const bx of [38, 39, 49, 50, 60, 61]) {
    setTile(b1, 0, bx, 30, bedTile('Metro Bench', 'Cold riveted steel platform bench.'));
  }

  lights.push(
    { x: 29, y: 26, z: zLevel, radius: 6.5, intensity: 0.78, color: { r: 255, g: 190, b: 105 }, flicker: true },
    { x: 42, y: 27, z: zLevel, radius: 8.5, intensity: 0.92, color: { r: 165, g: 235, b: 255 } },
    { x: 52, y: 26, z: zLevel, radius: 9.0, intensity: 0.9, color: { r: 170, g: 235, b: 255 } },
    { x: 63, y: 27, z: zLevel, radius: 8.5, intensity: 0.88, color: { r: 165, g: 235, b: 255 } },
    { x: 70, y: 29, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 165, g: 235, b: 255 } },
    { x: 35, y: 31, z: zLevel, radius: 7.5, intensity: 0.75, color: { r: 225, g: 235, b: 245 } },
    { x: 54, y: 31, z: zLevel, radius: 8.0, intensity: 0.78, color: { r: 225, g: 235, b: 245 } }
  );

  entities.push(
    spawnNpc('citizen', 47, 30, zLevel, {
      name: 'Metro Commuter',
      description: 'Staring blankly at the tracks while waiting for the next express.',
    }),
    spawnNpc('citizen', 56, 26, zLevel, {
      name: 'Night-Shift Worker',
      description: 'Clutching a lunchbox beneath the flickering subway fluorescents.',
    }),
    spawnNpc('chrome_ganger', 65, 30, zLevel, {
      name: 'Tunnel Ganger',
      description: 'A chrome-jawed subway stalker eyeing late-night passengers.',
      lootCryptos: 18,
    }),
    spawnNpc('rogue_drone', 30, 26, zLevel, {
      description: 'A sparking transit security drone guarding the west maintenance room.',
      lootCryptos: 22,
    })
  );

  vehicles.push({
    id: 'metro-train-1',
    kind: 'train',
    name: 'Undercity Maglev Express',
    description: 'A high-speed three-car cyberpunk subway train humming with electric blue arcs.',
    x: 4,
    y: 33,
    z: zLevel,
    width: 16,
    height: 3,
    dx: 1,
    dy: 0,
    speed: 11.5,
    bodyColor: { r: 175, g: 205, b: 225 },
    chassisBg: { r: 20, g: 34, b: 48 },
    glassColor: { r: 120, g: 235, b: 255 },
    trimColor: { r: 255, g: 180, b: 64 },
  });

  items.push(
    spawnItem('thermal_katana', 26, 27, zLevel),
    spawnItem('synth_stim', 55, 25, zLevel, { description: 'Emergency stimpack left near the metro vending machines (+25 HP).' })
  );

  return b1[0];
}

export const B2_MANHOLES: Array<[number, number]> = [
  [7, 20],
  [52, 22],
  [15, 49],
  [58, 51],
  [89, 17],
];

export const B2_B3_SHAFTS: Array<[number, number]> = [
  [16, 29],
  [52, 37],
  [82, 30],
];

export const B3_B4_SHAFTS: Array<[number, number]> = [
  [50, 36],
  [83, 36],
];

/**
 * B2 — Upper Sewers (z = 2) — Procedurally Generated!
 * Guarantees full connectivity between all 5 street manholes (GF) and 3 drain shafts (B3),
 * weaving procedural cisterns, drainage canals, catwalk bridges, lights, loot, and Tier-1 creatures.
 */
export function buildUpperSewers(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[],
  seed = 2077
): Tile[][] {
  const rng = createRng(seed ^ 0x2b2b2b2b);
  const rockTile = () =>
    makeTile('wall', ' ', { r: 18, g: 22, b: 20 }, false, true, 'Sewer Masonry', 'Damp mossy brick-and-concrete sewer wall.', true);
  const sewerWall = () =>
    makeTile('wall', '▓', { r: 92, g: 108, b: 96 }, false, true, 'Damp Sewer Wall', 'Slime-coated concrete drainage wall.', true);
  const walkway = () =>
    makeTile('floor', '·', { r: 112, g: 126, b: 114 }, true, false, 'Sewer Walkway', 'Slick concrete drainage ledge beside the foul canal.', true);
  const catwalk = () =>
    makeTile('carpet', '░', { r: 140, g: 152, b: 138 }, true, false, 'Rusted Catwalk', 'Creaking iron grate spanning the sewer channel.', true);
  const canalWater = () =>
    makeTile('water', '~', { r: 78, g: 168, b: 108 }, false, false, 'Murky Sewer Water', 'Slow-moving green industrial runoff smelling of ozone and rust.', true, { r: 14, g: 34, b: 24 });

  const grid: Tile[][] = Array.from({ length: WORLD_HEIGHT }, () =>
    Array.from({ length: WORLD_WIDTH }, () => rockTile())
  );

  const rooms: Room[] = [];
  const anchors: Array<[number, number]> = [...B2_MANHOLES, ...B2_B3_SHAFTS];

  // 1. Create anchor junction rooms around every manhole & drain shaft
  for (const [ax, ay] of anchors) {
    const rw = rng.int(2, 3);
    const rh = rng.int(2, 3);
    rooms.push(makeRoom(ax - rw, ay - rh, ax + rw, ay + rh, true));
  }

  // 2. Generate 11..15 procedural sewer cisterns & junction chambers
  const targetExtraRooms = rng.int(11, 15);
  for (let tries = 0; tries < 140 && rooms.length < anchors.length + targetExtraRooms; tries++) {
    const w = rng.int(5, 11);
    const h = rng.int(4, 8);
    const x1 = rng.int(5, WORLD_WIDTH - w - 6);
    const y1 = rng.int(10, WORLD_HEIGHT - h - 7);
    const candidate = makeRoom(x1, y1, x1 + w, y1 + h, false);
    if (rooms.some((r) => roomsOverlap(r, candidate, 2))) continue;
    rooms.push(candidate);
  }

  // 3. Carve rooms
  for (const r of rooms) {
    for (let y = r.y1; y <= r.y2; y++) {
      for (let x = r.x1; x <= r.x2; x++) {
        grid[y][x] = walkway();
      }
    }
  }

  // 4. Connect all rooms via MST + 5 procedural loop corridors
  const protectedPath = new Set<string>();
  const edges = buildRoomEdges(rooms, rng, 5);
  for (const [ai, bi] of edges) {
    const a = rooms[ai];
    const b = rooms[bi];
    carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, 1, walkway, rng.chance(0.5), protectedPath);
  }

  // 5. Add murky sewer cistern pools + rusted catwalk bridges inside non-anchor rooms
  for (const r of rooms) {
    if (r.isAnchor) continue;
    const w = r.x2 - r.x1 + 1;
    const h = r.y2 - r.y1 + 1;
    if (w >= 7 && h >= 5 && rng.chance(0.68)) {
      const wx1 = r.x1 + 2;
      const wx2 = r.x2 - 2;
      const wy1 = r.y1 + 2;
      const wy2 = r.y2 - 2;
      for (let y = wy1; y <= wy2; y++) {
        for (let x = wx1; x <= wx2; x++) {
          if (!protectedPath.has(`${x},${y}`)) {
            grid[y][x] = canalWater();
          }
        }
      }
      // Always place a catwalk bridge across the pool center
      if (w >= h) {
        for (let y = wy1; y <= wy2; y++) grid[y][r.cx] = catwalk();
      } else {
        for (let x = wx1; x <= wx2; x++) grid[r.cy][x] = catwalk();
      }
    }
  }

  // 6. Wrap carved floors in damp sewer masonry
  wrapCarvedWalls(grid, sewerWall);

  // 7. Place 5 Manhole Ladders UP to GF & 3 Drain Shafts DOWN to B3
  for (const [mx, my] of B2_MANHOLES) {
    grid[my][mx] = stairsUpTile(
      GROUND_Z,
      'Manhole Ladder (Up to Street)',
      'Rusted iron rungs climbing straight up to the street manhole. Press < or E.'
    );
    lights.push({ x: mx, y: my, z: zLevel, radius: 5.5, intensity: 0.72, color: { r: 165, g: 215, b: 185 } });
  }

  for (const [sx, sy] of B2_B3_SHAFTS) {
    grid[sy][sx] = stairsDownTile(
      B3_Z,
      'Abyssal Drain Shaft (Down to B3)',
      'A dark, echoing shaft descending into the deep bio-luminous sump. Press > or E.'
    );
    lights.push({ x: sx, y: sy, z: zLevel, radius: 5.5, intensity: 0.75, color: { r: 115, g: 245, b: 180 }, flicker: true });
  }

  // 8. Procedural ambient sewer lights in side cisterns
  const procRooms = rooms.filter((r) => !r.isAnchor);
  for (let i = 0; i < procRooms.length; i++) {
    if (i % 2 === 0 || rng.chance(0.45)) {
      const r = procRooms[i];
      lights.push({
        x: r.cx,
        y: r.cy,
        z: zLevel,
        radius: rng.int(5, 7),
        intensity: 0.68,
        color: rng.chance(0.75) ? { r: 145, g: 225, b: 155 } : { r: 220, g: 195, b: 110 },
        flicker: rng.chance(0.35),
      });
    }
  }

  // 9. Procedural Tier-1 Sewer Creatures & Loot
  const usedSpawns = new Set<string>();
  const creatureList: NpcTemplateId[] = [
    'chrome_rat',
    'chrome_rat',
    'chrome_rat',
    'toxic_slime',
    'toxic_slime',
    'sewer_scavenger',
    'bloat_gator',
    'bloat_gator',
  ];
  for (const tpl of creatureList) {
    const pos = findSpawnTile(grid, rng, anchors, 5, usedSpawns);
    if (pos) entities.push(spawnNpc(tpl, pos[0], pos[1], zLevel));
  }

  const b2Loot: ItemTemplateId[] = ['antitox_stim', 'pipe_wrench', 'synth_stim', 'flashbang', 'ammo_cell'];
  for (const itemTpl of b2Loot) {
    const pos = findSpawnTile(grid, rng, anchors, 4, usedSpawns);
    if (pos) items.push(spawnItem(itemTpl, pos[0], pos[1], zLevel));
  }

  placeHazardPatches(grid, rng, anchors, usedSpawns, zLevel, lights, { acid: 4, shock: 3, steam: 4 });

  return grid;
}

/**
 * B3 — Abyssal Sump (z = 1) — Procedurally Generated!
 * Organic bioluminescent caverns, glowing sludge pools with bone-pipe bridges,
 * connecting all 3 B2 drain shafts and 2 B4 bio-reactor chutes.
 */
export function buildAbyssalSump(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[],
  seed = 2077
): Tile[][] {
  const rng = createRng(seed ^ 0x3c3c3c3c);
  const voidRock = () =>
    makeTile('wall', ' ', { r: 14, g: 14, b: 22 }, false, true, 'Abyssal Bedrock', 'Ancient, damp sub-foundation rock.', true);
  const cavernWall = () =>
    makeTile('wall', '▓', { r: 86, g: 76, b: 112 }, false, true, 'Fungal Cavern Wall', 'Cracked concrete overgrown with glowing violet mycelium.', true);
  const sumpFloor = () =>
    makeTile('floor', '·', { r: 104, g: 118, b: 132 }, true, false, 'Sump Stone', 'Slippery moss-stained concrete deep beneath the megacity.', true);
  const bridge = () =>
    makeTile('carpet', '░', { r: 148, g: 128, b: 175 }, true, false, 'Bone-Pipe Walkway', 'Jury-rigged walkway over glowing abyssal sludge.', true);
  const abyssWater = () =>
    makeTile('water', '~', { r: 95, g: 240, b: 210 }, false, false, 'Bioluminescent Sludge', 'Eerie glowing teal-violet chemical soup humming with static.', true, { r: 14, g: 30, b: 38 });

  const grid: Tile[][] = Array.from({ length: WORLD_HEIGHT }, () =>
    Array.from({ length: WORLD_WIDTH }, () => voidRock())
  );

  const rooms: Room[] = [];
  const anchors: Array<[number, number]> = [...B2_B3_SHAFTS, ...B3_B4_SHAFTS];

  // 1. Anchor caverns around all B2->B3 and B3->B4 shafts
  for (const [ax, ay] of anchors) {
    const rx = rng.int(3, 4);
    const ry = rng.int(3, 4);
    rooms.push(makeRoom(ax - rx, ay - ry, ax + rx, ay + ry, true));
  }

  // 2. Generate 9..12 organic fungal caverns
  const targetExtra = rng.int(9, 12);
  for (let tries = 0; tries < 140 && rooms.length < anchors.length + targetExtra; tries++) {
    const w = rng.int(7, 13);
    const h = rng.int(6, 10);
    const x1 = rng.int(6, WORLD_WIDTH - w - 7);
    const y1 = rng.int(12, WORLD_HEIGHT - h - 10);
    const candidate = makeRoom(x1, y1, x1 + w, y1 + h, false);
    if (rooms.some((r) => roomsOverlap(r, candidate, 2))) continue;
    rooms.push(candidate);
  }

  // 3. Carve organic rounded caverns (ellipse + jittered corners)
  for (const r of rooms) {
    const rx = Math.max(2, (r.x2 - r.x1) / 2);
    const ry = Math.max(2, (r.y2 - r.y1) / 2);
    for (let y = r.y1; y <= r.y2; y++) {
      for (let x = r.x1; x <= r.x2; x++) {
        const nx = (x - r.cx) / (rx + 0.4);
        const ny = (y - r.cy) / (ry + 0.4);
        if (r.isAnchor || nx * nx + ny * ny <= 1.05 + (rng.next() - 0.5) * 0.22) {
          grid[y][x] = sumpFloor();
        }
      }
    }
  }

  // 4. Connect caverns via MST + 4 organic loop tunnels
  const protectedPath = new Set<string>();
  const edges = buildRoomEdges(rooms, rng, 4);
  for (const [ai, bi] of edges) {
    const a = rooms[ai];
    const b = rooms[bi];
    carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, 1, sumpFloor, rng.chance(0.5), protectedPath);
  }

  // 5. Carve glowing bioluminescent sludge basins + bone-pipe bridges inside larger non-anchor caverns
  const procCaverns = rooms.filter((r) => !r.isAnchor);
  for (const r of procCaverns) {
    const w = r.x2 - r.x1 + 1;
    const h = r.y2 - r.y1 + 1;
    if (w >= 8 && h >= 6 && rng.chance(0.75)) {
      const wx1 = r.x1 + 2;
      const wx2 = r.x2 - 2;
      const wy1 = r.y1 + 2;
      const wy2 = r.y2 - 2;
      for (let y = wy1; y <= wy2; y++) {
        for (let x = wx1; x <= wx2; x++) {
          if (!protectedPath.has(`${x},${y}`) && grid[y][x].walkable) {
            grid[y][x] = abyssWater();
          }
        }
      }
      // Cross bridges + small island in center
      for (let x = wx1; x <= wx2; x++) grid[r.cy][x] = bridge();
      for (let y = wy1; y <= wy2; y++) grid[y][r.cx] = bridge();
      grid[r.cy][r.cx] = sumpFloor();
    }
  }

  wrapCarvedWalls(grid, cavernWall);

  // 6. Place Ladders UP to B2 and Shafts DOWN to B4
  for (const [sx, sy] of B2_B3_SHAFTS) {
    grid[sy][sx] = stairsUpTile(
      B2_Z,
      'Drain Shaft Ladder (Up to B2)',
      'Slimy iron ladder climbing back up to the Upper Sewers. Press < or E.'
    );
    lights.push({ x: sx, y: sy, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 225, g: 95, b: 255 }, flicker: true });
  }

  for (const [bx, by] of B3_B4_SHAFTS) {
    grid[by][bx] = stairsDownTile(
      B4_Z,
      'Bio-Reactor Trench Shaft (Down to B4)',
      'A radiation-marked vertical chute dropping into the deepest corporate bio-reactor trenches. Press > or E.'
    );
    lights.push({ x: bx, y: by, z: zLevel, radius: 5.5, intensity: 0.82, color: { r: 255, g: 165, b: 65 }, flicker: true });
  }

  // 7. Bioluminescent violet/teal cavern lights
  for (const r of procCaverns) {
    if (rng.chance(0.75)) {
      lights.push({
        x: r.cx,
        y: r.cy,
        z: zLevel,
        radius: rng.int(6, 9),
        intensity: 0.8,
        color: rng.chance(0.5) ? { r: 85, g: 245, b: 220 } : { r: 235, g: 85, b: 225 },
        flicker: rng.chance(0.4),
      });
    }
  }

  // 8. Tier-2 Abyssal Creatures (with Sump Leviathan in the largest cavern)
  const usedSpawns = new Set<string>();
  const largestCavern = [...procCaverns].sort(
    (a, b) => (b.x2 - b.x1) * (b.y2 - b.y1) - (a.x2 - a.x1) * (a.y2 - a.y1)
  )[0];

  const leviPos =
    (largestCavern && findSpawnTile(grid, rng, anchors, 5, usedSpawns, largestCavern)) ||
    findSpawnTile(grid, rng, anchors, 5, usedSpawns);
  if (leviPos) entities.push(spawnNpc('sump_leviathan', leviPos[0], leviPos[1], zLevel));

  const b3Creatures: NpcTemplateId[] = ['wire_leech', 'wire_leech', 'spore_walker', 'spore_walker', 'glass_chimera'];
  for (const tpl of b3Creatures) {
    const pos = findSpawnTile(grid, rng, anchors, 5, usedSpawns);
    if (pos) entities.push(spawnNpc(tpl, pos[0], pos[1], zLevel));
  }

  const b3Loot: ItemTemplateId[] = ['void_monoblade', 'biomesh_exosuit', 'abyss_nano_vial', 'emp_grenade', 'cryo_capsule', 'rad_cleanse'];
  for (const itemTpl of b3Loot) {
    const pos = findSpawnTile(grid, rng, anchors, 4, usedSpawns);
    if (pos) items.push(spawnItem(itemTpl, pos[0], pos[1], zLevel));
  }

  placeHazardPatches(grid, rng, anchors, usedSpawns, zLevel, lights, { acid: 5, shock: 5, steam: 4 });

  return grid;
}

/**
 * B4 — Bio-Reactor Trenches (z = 0) — Procedurally Generated!
 * Procedural corporate bio-waste trenches, luminous plasma coolant moats,
 * a randomized Central Core Vault housing the Abyssal Sovereign, and legendary loot.
 */
export function buildBioReactorTrenches(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[],
  seed = 2077
): Tile[][] {
  const rng = createRng(seed ^ 0x4d4d4d4d);
  const voidBedrock = () =>
    makeTile('wall', ' ', { r: 10, g: 8, b: 16 }, false, true, 'Deep Crust Bedrock', 'Crushing subterranean bedrock beneath the megacity.', true);
  const reactorWall = () =>
    makeTile('wall', '▓', { r: 108, g: 64, b: 92 }, false, true, 'Lead-Lined Reactor Wall', 'Corroded radiation shielding streaked with luminous condensation.', true);
  const trenchFloor = () =>
    makeTile('floor', '·', { r: 118, g: 132, b: 148 }, true, false, 'Insulated Trench Grate', 'Reinforced reactor-trench flooring vibrating with deep bass hum.', true);
  const plasmaBridge = () =>
    makeTile('carpet', '░', { r: 185, g: 162, b: 120 }, true, false, 'Cryo-Pipe Catwalk', 'Narrow insulated bridge suspended above glowing reactor coolant.', true);
  const plasmaCoolant = () =>
    makeTile('water', '~', { r: 95, g: 220, b: 255 }, false, false, 'Luminous Reactor Coolant', 'Superheated bio-plasma runoff glowing electric cyan and amber.', true, { r: 12, g: 24, b: 44 });

  const grid: Tile[][] = Array.from({ length: WORLD_HEIGHT }, () =>
    Array.from({ length: WORLD_WIDTH }, () => voidBedrock())
  );

  const rooms: Room[] = [];
  const anchors: Array<[number, number]> = [...B3_B4_SHAFTS];

  // 1. Anchor landing chambers around both B3->B4 shafts
  for (const [ax, ay] of anchors) {
    rooms.push(makeRoom(ax - 4, ay - 4, ax + 4, ay + 4, true));
  }

  // 2. Procedural Core Bio-Reactor Vault (randomized between the two shafts)
  const coreX = rng.int(58, 66);
  const coreY = rng.int(22, 34);
  const coreVault = makeRoom(coreX, coreY, coreX + 14, coreY + 14, false);
  rooms.push(coreVault);

  // 3. Additional 5..8 procedural cryo-vat & coolant trench chambers
  const targetExtra = rng.int(5, 8);
  for (let tries = 0; tries < 120 && rooms.length < anchors.length + 1 + targetExtra; tries++) {
    const w = rng.int(6, 11);
    const h = rng.int(5, 9);
    const x1 = rng.int(18, WORLD_WIDTH - w - 12);
    const y1 = rng.int(12, WORLD_HEIGHT - h - 10);
    const candidate = makeRoom(x1, y1, x1 + w, y1 + h, false);
    if (rooms.some((r) => roomsOverlap(r, candidate, 2))) continue;
    rooms.push(candidate);
  }

  // 4. Carve chambers
  for (const r of rooms) {
    for (let y = r.y1; y <= r.y2; y++) {
      for (let x = r.x1; x <= r.x2; x++) {
        grid[y][x] = trenchFloor();
      }
    }
  }

  // 5. Connect all chambers via MST + 3 maintenance loops
  const protectedPath = new Set<string>();
  const edges = buildRoomEdges(rooms, rng, 3);
  for (const [ai, bi] of edges) {
    const a = rooms[ai];
    const b = rooms[bi];
    carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, 1, trenchFloor, rng.chance(0.5), protectedPath);
  }

  // 6. Sculpt the Core Bio-Reactor Vault moat + central core dais + 4 cryo-pipe catwalks
  for (let y = coreVault.y1 + 2; y <= coreVault.y2 - 2; y++) {
    for (let x = coreVault.x1 + 2; x <= coreVault.x2 - 2; x++) {
      grid[y][x] = plasmaCoolant();
    }
  }
  for (let y = coreVault.cy - 2; y <= coreVault.cy + 2; y++) {
    for (let x = coreVault.cx - 2; x <= coreVault.cx + 2; x++) {
      grid[y][x] = trenchFloor();
    }
  }
  for (let x = coreVault.x1 + 2; x <= coreVault.cx - 3; x++) grid[coreVault.cy][x] = plasmaBridge();
  for (let x = coreVault.cx + 3; x <= coreVault.x2 - 2; x++) grid[coreVault.cy][x] = plasmaBridge();
  for (let y = coreVault.y1 + 2; y <= coreVault.cy - 3; y++) grid[y][coreVault.cx] = plasmaBridge();
  for (let y = coreVault.cy + 3; y <= coreVault.y2 - 2; y++) grid[y][coreVault.cx] = plasmaBridge();

  // 7. Add coolant trenches in side chambers
  for (const r of rooms) {
    if (r.isAnchor || r === coreVault) continue;
    const w = r.x2 - r.x1 + 1;
    const h = r.y2 - r.y1 + 1;
    if (w >= 7 && h >= 6 && rng.chance(0.65)) {
      for (let y = r.y1 + 2; y <= r.y2 - 2; y++) {
        for (let x = r.x1 + 2; x <= r.x2 - 2; x++) {
          if (!protectedPath.has(`${x},${y}`)) grid[y][x] = plasmaCoolant();
        }
      }
      for (let x = r.x1 + 2; x <= r.x2 - 2; x++) grid[r.cy][x] = plasmaBridge();
      for (let y = r.y1 + 2; y <= r.y2 - 2; y++) grid[y][r.cx] = plasmaBridge();
    }
  }

  wrapCarvedWalls(grid, reactorWall);

  // 8. Place Ascent Ladders UP to B3 & Bio-Vat Terminals
  for (const [bx, by] of B3_B4_SHAFTS) {
    grid[by][bx] = stairsUpTile(
      B3_Z,
      'Bio-Reactor Shaft Ladder (Up to B3)',
      'Reinforced ladder climbing back up to the Abyssal Sump. Press < or E.'
    );
    lights.push({ x: bx, y: by, z: zLevel, radius: 8.0, intensity: 0.9, color: { r: 95, g: 225, b: 255 } });
  }

  // Place terminals on safe corner tiles
  grid[coreVault.y1 + 1][coreVault.x1 + 1] = terminalTile(
    'Core Telemetry',
    'Warning: Unclassified apex biomass detected in Vault.'
  );
  grid[B3_B4_SHAFTS[0][1] - 3][B3_B4_SHAFTS[0][0] - 3] = terminalTile(
    'Bio-Vat Console',
    'Displays ruptured containment logs from 2079.'
  );
  grid[B3_B4_SHAFTS[1][1] - 3][B3_B4_SHAFTS[1][0] + 3] = terminalTile(
    'Cryo Regulator',
    'Maintaining sub-zero coolant pressure in Trench 4.'
  );

  // 9. Dramatic reactor lighting
  lights.push(
    { x: coreVault.cx, y: coreVault.cy, z: zLevel, radius: 11.0, intensity: 1.05, color: { r: 255, g: 195, b: 85 }, flicker: true },
    { x: coreVault.x1 + 2, y: coreVault.y1 + 2, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 255, g: 75, b: 125 } },
    { x: coreVault.x2 - 2, y: coreVault.y2 - 2, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 95, g: 225, b: 255 } }
  );
  for (const r of rooms) {
    if (r.isAnchor || r === coreVault) continue;
    lights.push({
      x: r.cx,
      y: r.cy,
      z: zLevel,
      radius: 7.5,
      intensity: 0.85,
      color: rng.chance(0.5) ? { r: 195, g: 145, b: 255 } : { r: 95, g: 225, b: 255 },
      flicker: rng.chance(0.45),
    });
  }

  // 10. Apex B4 Abominations & Legendary Loot
  const usedSpawns = new Set<string>();
  // Place Abyssal Sovereign on the Core Vault central dais
  usedSpawns.add(`${coreVault.cx},${coreVault.cy}`);
  entities.push(spawnNpc('abyssal_sovereign', coreVault.cx, coreVault.cy, zLevel));

  const b4Creatures: NpcTemplateId[] = ['plasma_nautilus', 'plasma_nautilus', 'cryo_seraph', 'null_hydra'];
  for (const tpl of b4Creatures) {
    const pos = findSpawnTile(grid, rng, anchors, 5, usedSpawns);
    if (pos) entities.push(spawnNpc(tpl, pos[0], pos[1], zLevel));
  }

  // Legendary loot inside/near the Core Vault + nano-vials in side chambers
  const scalpelPos = findSpawnTile(grid, rng, anchors, 3, usedSpawns, coreVault) ?? [coreVault.cx + 1, coreVault.cy];
  items.push(spawnItem('singularity_scalpel', scalpelPos[0], scalpelPos[1], zLevel));
  const aegisPos = findSpawnTile(grid, rng, anchors, 3, usedSpawns, coreVault) ?? [coreVault.cx - 1, coreVault.cy];
  items.push(spawnItem('reactor_aegis', aegisPos[0], aegisPos[1], zLevel));

  for (let i = 0; i < 2; i++) {
    const vialPos = findSpawnTile(grid, rng, anchors, 4, usedSpawns);
    if (vialPos) items.push(spawnItem('abyss_nano_vial', vialPos[0], vialPos[1], zLevel));
  }
  const b4Tactical: ItemTemplateId[] = ['cryo_capsule', 'harpoon_net', 'ammo_cell', 'rad_cleanse'];
  for (const tpl of b4Tactical) {
    const pos = findSpawnTile(grid, rng, anchors, 4, usedSpawns);
    if (pos) items.push(spawnItem(tpl, pos[0], pos[1], zLevel));
  }

  placeHazardPatches(grid, rng, anchors, usedSpawns, zLevel, lights, {
    acid: 3,
    shock: 4,
    steam: 6,
    isPlasmaSteam: true,
  });

  return grid;
}
