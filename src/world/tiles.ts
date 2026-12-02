import { LightSource, RGB, Tile, TileKind } from '../types';

export const WORLD_WIDTH = 108;
export const WORLD_HEIGHT = 64;
export const WORLD_LEVELS = 8; // 0: B4 Bio-Reactor, 1: B3 Abyssal Sump, 2: B2 Sewers, 3: B1 Metro, 4: GF, 5: 1F, 6: 2F, 7: 3F
export const B4_Z = 0;
export const B3_Z = 1;
export const B2_Z = 2;
export const B1_Z = 3;
export const GROUND_Z = 4;
export const PLAYER_START_Z = 5;

export const C_DOT: RGB = { r: 215, g: 222, b: 226 };
export const C_ASPHALT: RGB = { r: 72, g: 78, b: 90 };
export const C_ASPHALT_BG: RGB = { r: 30, g: 34, b: 42 };
export const C_CURB: RGB = { r: 142, g: 150, b: 160 };
export const C_LANE_MARK: RGB = { r: 225, g: 190, b: 68 };
export const C_CROSSWALK: RGB = { r: 195, g: 202, b: 210 };
export const C_ALLEY: RGB = { r: 145, g: 158, b: 165 };
export const C_WALL: RGB = { r: 145, g: 152, b: 150 };
export const C_WALL_DARK: RGB = { r: 118, g: 124, b: 124 };
export const C_FLOOR: RGB = { r: 98, g: 105, b: 108 };
export const C_BED: RGB = { r: 108, g: 114, b: 118 };
export const C_COUNTER: RGB = { r: 126, g: 132, b: 136 };
export const C_LAMP: RGB = { r: 255, g: 235, b: 68 };
export const C_STAIRS_UP: RGB = { r: 245, g: 215, b: 48 };
export const C_STAIRS_DOWN: RGB = { r: 170, g: 185, b: 195 };
export const C_HATCH: RGB = { r: 175, g: 182, b: 180 };
export const C_DOOR: RGB = { r: 205, g: 205, b: 195 };
export const C_LANDING: RGB = { r: 140, g: 148, b: 150 };
export const C_TERMINAL: RGB = { r: 92, g: 215, b: 225 };
export const C_NEON_MAGENTA: RGB = { r: 255, g: 76, b: 190 };
export const C_NEON_CYAN: RGB = { r: 72, g: 235, b: 255 };
export const C_NEON_AMBER: RGB = { r: 255, g: 176, b: 56 };
export const C_RAILING: RGB = { r: 132, g: 152, b: 164 };

export function makeTile(
  kind: TileKind,
  glyph: string,
  fg: RGB,
  walkable: boolean,
  blocksLight: boolean,
  name: string,
  description: string,
  indoor = false,
  bg?: RGB
): Tile {
  return { kind, glyph, fg, bg, walkable, blocksLight, name, description, indoor };
}

export function emptyTile(): Tile {
  return makeTile('empty', ' ', { r: 0, g: 0, b: 0 }, false, false, 'Open Air', 'A sheer drop to the street below.', false);
}

/**
 * Finds the highest Z-level at or below `fromZ` that contains a non-empty tile at `(x, y)`.
 */
export function findSurfaceZ(tiles: Tile[][][], x: number, y: number, fromZ: number): number {
  for (let z = fromZ; z >= 0; z--) {
    if (tiles[z][y][x].kind !== 'empty') {
      return z;
    }
  }
  return 0;
}

/**
 * Transitions a closed door or capsule hatch tile to its open state.
 * Returns the opened kind ('door' | 'hatch') or null if the tile was not closed.
 */
export function openTile(tile: Tile): 'door' | 'hatch' | null {
  if (tile.kind === 'door_closed') {
    tile.kind = 'door_open';
    tile.glyph = '/';
    tile.walkable = true;
    tile.blocksLight = false;
    tile.name = 'Automatic Door (Open)';
    return 'door';
  }
  if (tile.kind === 'hatch_closed') {
    tile.kind = 'hatch_open';
    tile.glyph = '·';
    tile.walkable = true;
    tile.blocksLight = false;
    tile.name = 'Capsule Hatch (Open)';
    return 'hatch';
  }
  return null;
}

export function sidewalkTile(): Tile {
  return makeTile(
    'sidewalk',
    '·',
    C_DOT,
    true,
    false,
    'Concrete Sidewalk',
    'Rain-slicked concrete dotted with neon reflections.',
    false
  );
}

export function alleyTile(): Tile {
  return makeTile(
    'sidewalk',
    '·',
    C_ALLEY,
    true,
    false,
    'Cramped Back-Alley',
    'Narrow, damp alleyway tangled with overhead cables and AC drips.',
    false
  );
}

export function asphaltTile(
  glyph = '·',
  fg: RGB = C_ASPHALT,
  name = 'Street Asphalt',
  desc = 'Dark tarmac lane. Watch for autonomous traffic.'
): Tile {
  return makeTile('asphalt', glyph, fg, true, false, name, desc, false, C_ASPHALT_BG);
}

export function roadTileAt(x: number, y: number): Tile {
  const inMainAve = x >= 22 && x <= 33;
  const inCross = y >= 33 && y <= 41;
  const inIntersection = inMainAve && inCross;

  if (inMainAve && !inCross && (y === 32 || y === 42) && x >= 23 && x <= 32 && x % 2 === 1) {
    return asphaltTile('║', C_CROSSWALK, 'Crosswalk', 'Faded pedestrian zebra crossing across Neon Avenue.');
  }
  if (inCross && !inMainAve && (x === 21 || x === 34) && y >= 34 && y <= 40 && y % 2 === 0) {
    return asphaltTile('═', C_CROSSWALK, 'Crosswalk', 'Faded pedestrian zebra crossing across the cross-street.');
  }
  if (inMainAve && !inCross && (x === 22 || x === 33)) {
    return asphaltTile('│', C_CURB, 'Street Curb', 'Concrete curbstone separating the sidewalk from the road.');
  }
  if (inCross && !inMainAve && (y === 33 || y === 41)) {
    return asphaltTile('─', C_CURB, 'Street Curb', 'Concrete curbstone separating the sidewalk from the road.');
  }
  if (!inIntersection) {
    if (inMainAve && x === 27 && y % 4 < 2 && y !== 32 && y !== 42) {
      return asphaltTile('│', C_LANE_MARK, 'Lane Divider', 'Dashed yellow center line dividing northbound and southbound traffic.');
    }
    if (inCross && y === 37 && x % 4 < 2 && x !== 21 && x !== 34) {
      return asphaltTile('─', C_LANE_MARK, 'Lane Divider', 'Dashed yellow center line dividing eastbound and westbound traffic.');
    }
  }
  return asphaltTile();
}

export function wallTile(glyph: string, indoor = true, name = 'Reinforced Wall'): Tile {
  return makeTile(
    'wall',
    glyph,
    indoor ? C_WALL : C_WALL_DARK,
    false,
    true,
    name,
    'Prefabricated polymer-concrete structural wall.',
    indoor
  );
}

export function windowTile(glyph = '║'): Tile {
  return makeTile(
    'window',
    glyph,
    { r: 118, g: 192, b: 215 },
    false,
    false,
    'Armored Glass Window',
    'Rain-streaked reinforced glass overlooking the neon street.',
    true
  );
}

export function floorTile(indoor = true, name = 'Sterile Floor', desc = 'Cold composite flooring with faint scuff marks.'): Tile {
  return makeTile('floor', '·', C_FLOOR, true, false, name, desc, indoor);
}

export function skybridgeFloorTile(): Tile {
  return makeTile(
    'carpet',
    '░',
    { r: 152, g: 168, b: 176 },
    true,
    false,
    'Skybridge Grate',
    'Elevated steel walkway spanning high above the crowded street.',
    false
  );
}

export function bedTile(name = 'Sleeping Capsule Pad', desc = 'A cramped foam mattress with a flickering personal monitor.'): Tile {
  return makeTile('bed', '■', C_BED, true, false, name, desc, true);
}

export function hatchTile(open = false): Tile {
  return makeTile(
    open ? 'hatch_open' : 'hatch_closed',
    open ? '·' : '○',
    C_HATCH,
    open,
    !open,
    open ? 'Capsule Hatch (Open)' : 'Capsule Hatch',
    'Sliding privacy hatch for a micro-sleeping pod.',
    true
  );
}

export function doorTile(open = false): Tile {
  return makeTile(
    open ? 'door_open' : 'door_closed',
    open ? '/' : '+',
    C_DOOR,
    open,
    !open,
    open ? 'Automatic Door (Open)' : 'Automatic Door',
    'Reinforced security door with a keycard reader.',
    true
  );
}

export function counterTile(glyph = '█', name = 'Reception Counter', desc = 'Bullet-resistant acrylic counter with a glowing terminal.'): Tile {
  return makeTile('counter', glyph, C_COUNTER, false, false, name, desc, true);
}

export function stairsUpTile(targetZ?: number, name = 'Stairs Up', desc = 'Concrete stairwell leading up to the next floor. Press < or E to ascend.'): Tile {
  const t = makeTile('stairs_up', '<', C_STAIRS_UP, true, false, name, desc, true);
  if (targetZ !== undefined) t.targetZ = targetZ;
  return t;
}

export function stairsDownTile(targetZ?: number, name = 'Stairs Down', desc = 'Concrete stairwell leading down to the floor below. Press > or E to descend.'): Tile {
  const t = makeTile('stairs_down', '>', C_STAIRS_DOWN, true, false, name, desc, true);
  if (targetZ !== undefined) t.targetZ = targetZ;
  return t;
}

export function manholeTile(targetZ: number): Tile {
  const t = makeTile(
    'manhole',
    'O',
    { r: 168, g: 182, b: 175 },
    true,
    false,
    'Sewer Manhole (Kanaldeckel)',
    'Heavy cast-iron street manhole emitting warm damp steam. Press > or E to descend into the sewers.',
    false,
    { r: 24, g: 30, b: 28 }
  );
  t.targetZ = targetZ;
  return t;
}

export function landingTile(): Tile {
  return makeTile('landing', '░', C_LANDING, true, false, 'Stairwell Landing', 'Ribbed metal landing grate in the stairwell.', true);
}

export function streetlampTile(): Tile {
  return makeTile(
    'streetlamp',
    '☼',
    C_LAMP,
    false,
    false,
    'Streetlamp',
    'High-output sodium-LED streetlight casting a bright pool of light.',
    false
  );
}

export function terminalTile(name = 'Kiosk Terminal', desc = 'A humming public access terminal.'): Tile {
  return makeTile('terminal', '#', C_TERMINAL, false, false, name, desc, true);
}

export function carpetTile(glyph = '░', name = 'Textured Flooring'): Tile {
  return makeTile('carpet', glyph, C_LANDING, true, false, name, 'Worn synthetic floor mat.', true);
}

export function railingTile(glyph: string): Tile {
  return makeTile(
    'railing',
    glyph,
    C_RAILING,
    false,
    false,
    'Safety Railing',
    'Steel safety railing overlooking the neon sprawl far below.',
    false
  );
}

export function neonSignTile(char: string, color: RGB = C_NEON_MAGENTA, label = 'Neon Sign'): Tile {
  return makeTile('neon_sign', char, color, false, false, label, `Buzzing neon signage reading "${label}".`, false);
}

export function hvacTile(name = 'HVAC Unit', desc = 'Rattling ventilation unit venting stale warm air.'): Tile {
  return makeTile('hvac', '#', C_WALL, false, true, name, desc, false);
}

export function acidPoolTile(): Tile {
  return makeTile(
    'hazard_acid',
    '≈',
    { r: 120, g: 255, b: 68 },
    true,
    false,
    'Acid Puddle',
    'Hissing pool of corrosive industrial runoff. Burns anyone stepping through (reduced by Bio-Mesh/Aegis/Biotoxin Scrubber).',
    true,
    { r: 16, g: 38, b: 14 }
  );
}

export function electrifiedWaterTile(): Tile {
  return makeTile(
    'hazard_shock',
    '~',
    { r: 95, g: 225, b: 255 },
    true,
    false,
    'Electrified Runoff',
    'Shallow sewer water crackling with live voltage from a severed power cable. Shocks organics & stuns cyber-hostiles.',
    true,
    { r: 14, g: 26, b: 48 }
  );
}

export function steamVentTile(isPlasma = false): Tile {
  return makeTile(
    'hazard_steam',
    '^',
    { r: 225, g: 165, b: 110 },
    true,
    false,
    isPlasma ? 'Ruptured Plasma-Steam Pipe' : 'Leaking Steam Pipe',
    isPlasma
      ? 'Fractured B4 reactor conduit venting superheated plasma-steam every 3 turns. Time your crossing!'
      : 'Ruptured high-pressure sewer steam grate erupting every 3 turns. Time your crossing or lure foes onto it!',
    true,
    { r: 34, g: 22, b: 18 }
  );
}

export function setTile(tiles: Tile[][][], z: number, x: number, y: number, tile: Tile): void {
  if (z >= 0 && z < tiles.length && y >= 0 && y < tiles[z].length && x >= 0 && x < tiles[z][y].length) {
    tiles[z][y][x] = tile;
  }
}

export function drawBoxWalls(
  tiles: Tile[][][],
  z: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  doubleLine = true,
  indoor = true
): void {
  const h = doubleLine ? '═' : '─';
  const v = doubleLine ? '║' : '│';
  const tl = doubleLine ? '╔' : '┌';
  const tr = doubleLine ? '╗' : '┐';
  const bl = doubleLine ? '╚' : '└';
  const br = doubleLine ? '╝' : '┘';

  for (let x = x1 + 1; x < x2; x++) {
    setTile(tiles, z, x, y1, wallTile(h, indoor));
    setTile(tiles, z, x, y2, wallTile(h, indoor));
  }
  for (let y = y1 + 1; y < y2; y++) {
    setTile(tiles, z, x1, y, wallTile(v, indoor));
    setTile(tiles, z, x2, y, wallTile(v, indoor));
  }
  setTile(tiles, z, x1, y1, wallTile(tl, indoor));
  setTile(tiles, z, x2, y1, wallTile(tr, indoor));
  setTile(tiles, z, x1, y2, wallTile(bl, indoor));
  setTile(tiles, z, x2, y2, wallTile(br, indoor));
}

export function fillRect(tiles: Tile[][][], z: number, x1: number, y1: number, x2: number, y2: number, factory: () => Tile): void {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      setTile(tiles, z, x, y, factory());
    }
  }
}

export function placeNeonHorizontal(tiles: Tile[][][], z: number, x: number, y: number, text: string, color: RGB): void {
  for (let i = 0; i < text.length; i++) {
    setTile(tiles, z, x + i, y, neonSignTile(text[i], color, text));
  }
}

export function placeNeonVertical(tiles: Tile[][][], z: number, x: number, y: number, text: string, color: RGB): void {
  for (let i = 0; i < text.length; i++) {
    setTile(tiles, z, x, y + i, neonSignTile(text[i], color, text));
  }
}

export function buildSkybridgeHorizontal(
  tiles: Tile[][][],
  lights: LightSource[],
  z: number,
  x1: number,
  x2: number,
  yCenter: number
): void {
  for (let x = x1; x <= x2; x++) {
    setTile(tiles, z, x, yCenter - 1, railingTile('─'));
    setTile(tiles, z, x, yCenter, skybridgeFloorTile());
    setTile(tiles, z, x, yCenter + 1, railingTile('─'));
  }
  const midX = Math.floor((x1 + x2) / 2);
  lights.push({ x: midX, y: yCenter, z, radius: 5.5, intensity: 0.72, color: { r: 120, g: 220, b: 255 } });
}

export function buildSkybridgeVertical(
  tiles: Tile[][][],
  lights: LightSource[],
  z: number,
  xCenter: number,
  y1: number,
  y2: number
): void {
  for (let y = y1; y <= y2; y++) {
    setTile(tiles, z, xCenter - 1, y, railingTile('│'));
    setTile(tiles, z, xCenter, y, skybridgeFloorTile());
    setTile(tiles, z, xCenter + 1, y, railingTile('│'));
  }
  const midY = Math.floor((y1 + y2) / 2);
  lights.push({ x: xCenter, y: midY, z, radius: 5.5, intensity: 0.72, color: { r: 255, g: 135, b: 215 } });
}
