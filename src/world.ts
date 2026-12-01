import { DistrictZone, Entity, LightSource, RGB, Tile, TileKind, Vehicle, WorldData, WorldItem } from './types';

export const WORLD_WIDTH = 108;
export const WORLD_HEIGHT = 64;
export const WORLD_LEVELS = 7; // 0: B3 Abyssal Sump, 1: B2 Sewers, 2: B1 Metro, 3: GF Street, 4: 1F, 5: 2F, 6: 3F Roof
export const GROUND_Z = 3;
export const PLAYER_START_Z = 4;

const C_DOT: RGB = { r: 215, g: 222, b: 226 };
const C_ASPHALT: RGB = { r: 72, g: 78, b: 90 };
const C_ASPHALT_BG: RGB = { r: 30, g: 34, b: 42 };
const C_CURB: RGB = { r: 142, g: 150, b: 160 };
const C_LANE_MARK: RGB = { r: 225, g: 190, b: 68 };
const C_CROSSWALK: RGB = { r: 195, g: 202, b: 210 };
const C_ALLEY: RGB = { r: 145, g: 158, b: 165 };
const C_WALL: RGB = { r: 145, g: 152, b: 150 };
const C_WALL_DARK: RGB = { r: 118, g: 124, b: 124 };
const C_FLOOR: RGB = { r: 98, g: 105, b: 108 };
const C_BED: RGB = { r: 108, g: 114, b: 118 };
const C_COUNTER: RGB = { r: 126, g: 132, b: 136 };
const C_LAMP: RGB = { r: 255, g: 235, b: 68 };
const C_STAIRS_UP: RGB = { r: 245, g: 215, b: 48 };
const C_STAIRS_DOWN: RGB = { r: 170, g: 185, b: 195 };
const C_HATCH: RGB = { r: 175, g: 182, b: 180 };
const C_DOOR: RGB = { r: 205, g: 205, b: 195 };
const C_LANDING: RGB = { r: 140, g: 148, b: 150 };
const C_TERMINAL: RGB = { r: 92, g: 215, b: 225 };
const C_NEON_MAGENTA: RGB = { r: 255, g: 76, b: 190 };
const C_NEON_CYAN: RGB = { r: 72, g: 235, b: 255 };
const C_NEON_AMBER: RGB = { r: 255, g: 176, b: 56 };
const C_RAILING: RGB = { r: 132, g: 152, b: 164 };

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

function sidewalkTile(): Tile {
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

function alleyTile(): Tile {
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

function asphaltTile(
  glyph = '·',
  fg: RGB = C_ASPHALT,
  name = 'Street Asphalt',
  desc = 'Dark tarmac lane. Watch for autonomous traffic.'
): Tile {
  return makeTile('asphalt', glyph, fg, true, false, name, desc, false, C_ASPHALT_BG);
}

function roadTileAt(x: number, y: number): Tile {
  const inMainAve = x >= 22 && x <= 33;
  const inCross = y >= 33 && y <= 41;
  const inIntersection = inMainAve && inCross;

  // Crosswalk stripes framing the central intersection
  if (inMainAve && !inCross && (y === 32 || y === 42) && x >= 23 && x <= 32 && x % 2 === 1) {
    return asphaltTile('║', C_CROSSWALK, 'Crosswalk', 'Faded pedestrian zebra crossing across Neon Avenue.');
  }
  if (inCross && !inMainAve && (x === 21 || x === 34) && y >= 34 && y <= 40 && y % 2 === 0) {
    return asphaltTile('═', C_CROSSWALK, 'Crosswalk', 'Faded pedestrian zebra crossing across the cross-street.');
  }

  // Curbstone edges separating street asphalt from concrete sidewalk
  if (inMainAve && !inCross && (x === 22 || x === 33)) {
    return asphaltTile('│', C_CURB, 'Street Curb', 'Concrete curbstone separating the sidewalk from the road.');
  }
  if (inCross && !inMainAve && (y === 33 || y === 41)) {
    return asphaltTile('─', C_CURB, 'Street Curb', 'Concrete curbstone separating the sidewalk from the road.');
  }

  // Dashed yellow center lane dividers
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

function wallTile(glyph: string, indoor = true, name = 'Reinforced Wall'): Tile {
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

function windowTile(glyph = '║'): Tile {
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

function floorTile(indoor = true, name = 'Sterile Floor', desc = 'Cold composite flooring with faint scuff marks.'): Tile {
  return makeTile('floor', '·', C_FLOOR, true, false, name, desc, indoor);
}

function skybridgeFloorTile(): Tile {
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

function bedTile(name = 'Sleeping Capsule Pad', desc = 'A cramped foam mattress with a flickering personal monitor.'): Tile {
  return makeTile('bed', '■', C_BED, true, false, name, desc, true);
}

function hatchTile(open = false): Tile {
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

function doorTile(open = false): Tile {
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

function counterTile(glyph = '█', name = 'Reception Counter', desc = 'Bullet-resistant acrylic counter with a glowing terminal.'): Tile {
  return makeTile('counter', glyph, C_COUNTER, false, false, name, desc, true);
}

function stairsUpTile(targetZ?: number, name = 'Stairs Up', desc = 'Concrete stairwell leading up to the next floor. Press < or E to ascend.'): Tile {
  const t = makeTile('stairs_up', '<', C_STAIRS_UP, true, false, name, desc, true);
  if (targetZ !== undefined) t.targetZ = targetZ;
  return t;
}

function stairsDownTile(targetZ?: number, name = 'Stairs Down', desc = 'Concrete stairwell leading down to the floor below. Press > or E to descend.'): Tile {
  const t = makeTile('stairs_down', '>', C_STAIRS_DOWN, true, false, name, desc, true);
  if (targetZ !== undefined) t.targetZ = targetZ;
  return t;
}

function manholeTile(targetZ: number): Tile {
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

function landingTile(): Tile {
  return makeTile('landing', '░', C_LANDING, true, false, 'Stairwell Landing', 'Ribbed metal landing grate in the stairwell.', true);
}

function streetlampTile(): Tile {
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

function terminalTile(name = 'Kiosk Terminal', desc = 'A humming public access terminal.'): Tile {
  return makeTile('terminal', '#', C_TERMINAL, false, false, name, desc, true);
}

function carpetTile(glyph = '░', name = 'Textured Flooring'): Tile {
  return makeTile('carpet', glyph, C_LANDING, true, false, name, 'Worn synthetic floor mat.', true);
}

function railingTile(glyph: string): Tile {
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

function neonSignTile(char: string, color: RGB = C_NEON_MAGENTA, label = 'Neon Sign'): Tile {
  return makeTile('neon_sign', char, color, false, false, label, `Buzzing neon signage reading "${label}".`, false);
}

function hvacTile(name = 'HVAC Unit', desc = 'Rattling ventilation unit venting stale warm air.'): Tile {
  return makeTile('hvac', '#', C_WALL, false, true, name, desc, false);
}

function setTile(tiles: Tile[][][], z: number, x: number, y: number, tile: Tile): void {
  if (z >= 0 && z < tiles.length && y >= 0 && y < tiles[z].length && x >= 0 && x < tiles[z][y].length) {
    tiles[z][y][x] = tile;
  }
}

function drawBoxWalls(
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

function fillRect(tiles: Tile[][][], z: number, x1: number, y1: number, x2: number, y2: number, factory: () => Tile): void {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      setTile(tiles, z, x, y, factory());
    }
  }
}

function placeNeonHorizontal(tiles: Tile[][][], z: number, x: number, y: number, text: string, color: RGB): void {
  for (let i = 0; i < text.length; i++) {
    setTile(tiles, z, x + i, y, neonSignTile(text[i], color, text));
  }
}

function placeNeonVertical(tiles: Tile[][][], z: number, x: number, y: number, text: string, color: RGB): void {
  for (let i = 0; i < text.length; i++) {
    setTile(tiles, z, x, y + i, neonSignTile(text[i], color, text));
  }
}

function buildSkybridgeHorizontal(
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

function buildSkybridgeVertical(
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

/**
 * Capsule Hotel (x=8..18, y=7..28, Z=0..3)
 */
function buildCapsuleFloor(
  tiles: Tile[][][],
  lights: LightSource[],
  z: number,
  hasStairsUp: boolean,
  hasStairsDown: boolean
): void {
  const hx1 = 8;
  const hy1 = 7;
  const hx2 = 18;
  const hy2 = 28;

  fillRect(tiles, z, hx1 + 1, hy1 + 1, hx2 - 1, hy2 - 1, () =>
    floorTile(true, 'Hotel Corridor', 'Narrow, sterile corridor lined with sleeping pods.')
  );
  drawBoxWalls(tiles, z, hx1, hy1, hx2, hy2, true, true);

  // Stairwell at top (y = 8)
  setTile(tiles, z, hx1 + 1, hy1 + 1, landingTile());
  setTile(tiles, z, hx1 + 2, hy1 + 1, landingTile());
  if (hasStairsUp && hasStairsDown) {
    setTile(tiles, z, hx1 + 3, hy1 + 1, stairsUpTile());
    setTile(tiles, z, hx1 + 4, hy1 + 1, stairsUpTile());
    setTile(tiles, z, hx1 + 6, hy1 + 1, stairsDownTile());
    setTile(tiles, z, hx1 + 7, hy1 + 1, stairsDownTile());
  } else if (hasStairsUp) {
    setTile(tiles, z, hx1 + 3, hy1 + 1, stairsUpTile());
    setTile(tiles, z, hx1 + 4, hy1 + 1, stairsUpTile());
    setTile(tiles, z, hx1 + 5, hy1 + 1, stairsUpTile());
  } else if (hasStairsDown) {
    setTile(tiles, z, hx1 + 3, hy1 + 1, stairsDownTile());
    setTile(tiles, z, hx1 + 4, hy1 + 1, stairsDownTile());
    setTile(tiles, z, hx1 + 5, hy1 + 1, stairsDownTile());
  }

  setTile(tiles, z, hx1 + 2, hy1 + 3, terminalTile('Floor Terminal', 'Shows capsule occupancy and local newsfeeds.'));

  // Skybridge doors & street-facing windows so the player can peek out onto the neon sprawl
  setTile(tiles, z, hx2, 9, windowTile('║'));
  setTile(tiles, z, hx2, 10, windowTile('║'));
  setTile(tiles, z, hx2, 12, windowTile('║'));
  setTile(tiles, z, 13, hy2, windowTile('═')); // South corridor window overlooking Cross-Street!

  if (z === 1) {
    setTile(tiles, z, hx1, 11, doorTile(false));
    setTile(tiles, z, hx2, 11, doorTile(false)); // Maintenance balcony door
  } else if (z === 2) {
    setTile(tiles, z, hx2, 11, doorTile(false)); // East skybridge over Main Avenue
  }

  const capStartY = 14;
  const numCapsules = 7;
  for (let x = hx1 + 1; x <= hx1 + 4; x++) setTile(tiles, z, x, capStartY - 1, wallTile('─', true, 'Capsule Partition'));
  for (let x = hx2 - 4; x <= hx2 - 1; x++) setTile(tiles, z, x, capStartY - 1, wallTile('─', true, 'Capsule Partition'));
  setTile(tiles, z, hx1 + 4, capStartY - 1, wallTile('┐', true, 'Capsule Partition'));
  setTile(tiles, z, hx2 - 4, capStartY - 1, wallTile('┌', true, 'Capsule Partition'));

  for (let i = 0; i < numCapsules; i++) {
    const rowY = capStartY + i * 2;
    const divY = rowY + 1;

    setTile(tiles, z, hx1 + 1, rowY, bedTile());
    setTile(tiles, z, hx1 + 2, rowY, bedTile());
    setTile(tiles, z, hx1 + 3, rowY, floorTile(true, 'Capsule Interior', 'Barely enough room to sit upright.'));
    setTile(tiles, z, hx1 + 4, rowY, hatchTile(z === 1 && i === 4));

    setTile(tiles, z, hx2 - 4, rowY, hatchTile(false));
    setTile(tiles, z, hx2 - 3, rowY, floorTile(true, 'Capsule Interior', 'Barely enough room to sit upright.'));
    setTile(tiles, z, hx2 - 2, rowY, bedTile());
    setTile(tiles, z, hx2 - 1, rowY, bedTile());

    if (divY < hy2) {
      for (let x = hx1 + 1; x <= hx1 + 3; x++) setTile(tiles, z, x, divY, wallTile('─', true, 'Capsule Wall'));
      setTile(tiles, z, hx1 + 4, divY, wallTile('┤', true, 'Capsule Frame'));
      setTile(tiles, z, hx2 - 4, divY, wallTile('├', true, 'Capsule Frame'));
      for (let x = hx2 - 3; x <= hx2 - 1; x++) setTile(tiles, z, x, divY, wallTile('─', true, 'Capsule Wall'));
    }
  }

  lights.push(
    { x: 13, y: 10, z, radius: 6.5, intensity: 0.78, color: { r: 210, g: 228, b: 235 } },
    { x: 13, y: 18, z, radius: 6.5, intensity: 0.72, color: { r: 205, g: 225, b: 235 } },
    { x: 13, y: 25, z, radius: 6.0, intensity: 0.7, color: { r: 205, g: 225, b: 235 } }
  );
}

function buildHotelGroundFloor(tiles: Tile[][][], lights: LightSource[]): void {
  const hx1 = 8;
  const hy1 = 7;
  const hx2 = 18;
  const hy2 = 28;

  fillRect(tiles, 0, hx1 + 1, hy1 + 1, hx2 - 1, hy2 - 1, () =>
    floorTile(true, 'Hotel Lobby Floor', 'Polished concrete tiles illuminated by cold fluorescent tubes.')
  );
  drawBoxWalls(tiles, 0, hx1, hy1, hx2, hy2, true, true);

  setTile(tiles, 0, hx1 + 1, hy1 + 1, landingTile());
  setTile(tiles, 0, hx1 + 2, hy1 + 1, landingTile());
  setTile(tiles, 0, hx1 + 3, hy1 + 1, stairsUpTile());
  setTile(tiles, 0, hx1 + 4, hy1 + 1, stairsUpTile());
  setTile(tiles, 0, hx1 + 5, hy1 + 1, stairsUpTile());

  // Main street entrance (east) + lobby windows + rear alley exit (west)
  setTile(tiles, 0, hx2, 11, windowTile('║'));
  setTile(tiles, 0, hx2, 12, windowTile('║'));
  setTile(tiles, 0, hx2, 13, doorTile(false));
  setTile(tiles, 0, hx2, 14, doorTile(false));
  setTile(tiles, 0, hx2, 15, windowTile('║'));
  setTile(tiles, 0, hx2, 16, windowTile('║'));
  setTile(tiles, 0, hx1, 24, doorTile(false));

  // L-shaped Reception Counter
  setTile(tiles, 0, hx1 + 2, 11, counterTile('█'));
  setTile(tiles, 0, hx1 + 3, 11, counterTile('█'));
  setTile(tiles, 0, hx1 + 3, 12, counterTile('█'));
  setTile(tiles, 0, hx1 + 3, 13, counterTile('█'));
  setTile(tiles, 0, hx1 + 3, 14, counterTile('█'));
  setTile(tiles, 0, hx1 + 3, 15, counterTile('█'));

  for (let x = hx1 + 5; x <= hx2 - 1; x++) {
    setTile(tiles, 0, x, 13, carpetTile('░', 'Lobby Runner'));
    setTile(tiles, 0, x, 14, carpetTile('░', 'Lobby Runner'));
  }

  for (let y = 18; y <= 22; y += 2) {
    setTile(tiles, 0, hx1 + 1, y, terminalTile('Luggage Locker', 'Biometric storage locker for hotel guests.'));
    setTile(tiles, 0, hx1 + 2, y, terminalTile('Luggage Locker', 'Biometric storage locker for hotel guests.'));
  }
  setTile(tiles, 0, hx2 - 1, 20, terminalTile('Synth-Coffee Machine', 'Dispenses lukewarm synthetic espresso for 1 Crypto.'));
  setTile(tiles, 0, hx2 - 1, 22, terminalTile('Check-In Kiosk', 'Self-service capsule booking terminal.'));
  setTile(tiles, 0, hx2 - 1, 25, terminalTile('ATM Terminal', 'Local crypto-exchange terminal.'));

  lights.push(
    { x: 12, y: 13, z: 0, radius: 7.5, intensity: 0.92, color: { r: 215, g: 235, b: 255 } },
    { x: 13, y: 22, z: 0, radius: 6.5, intensity: 0.72, color: { r: 190, g: 215, b: 230 } }
  );
}

function buildHotelRoof(tiles: Tile[][][], lights: LightSource[]): void {
  const hx1 = 8;
  const hy1 = 7;
  const hx2 = 18;
  const hy2 = 28;

  fillRect(tiles, 3, hx1 + 1, hy1 + 1, hx2 - 1, hy2 - 1, () =>
    floorTile(false, 'Tarred Rooftop', 'Gritty rooftop tar overlooking the glowing street three floors below.')
  );
  for (let x = hx1 + 1; x < hx2; x++) {
    setTile(tiles, 3, x, hy1, railingTile('─'));
    setTile(tiles, 3, x, hy2, railingTile('─'));
  }
  for (let y = hy1 + 1; y < hy2; y++) {
    setTile(tiles, 3, hx1, y, railingTile('│'));
    setTile(tiles, 3, hx2, y, railingTile('│'));
  }
  setTile(tiles, 3, hx1, hy1, railingTile('┌'));
  setTile(tiles, 3, hx2, hy1, railingTile('┐'));
  setTile(tiles, 3, hx1, hy2, railingTile('└'));
  setTile(tiles, 3, hx2, hy2, railingTile('┘'));

  setTile(tiles, 3, hx1 + 1, hy1 + 1, landingTile());
  setTile(tiles, 3, hx1 + 2, hy1 + 1, landingTile());
  setTile(tiles, 3, hx1 + 3, hy1 + 1, stairsDownTile());
  setTile(tiles, 3, hx1 + 4, hy1 + 1, stairsDownTile());
  setTile(tiles, 3, hx1 + 5, hy1 + 1, stairsDownTile());

  setTile(tiles, 3, 10, 14, hvacTile());
  setTile(tiles, 3, 11, 14, hvacTile());
  setTile(tiles, 3, 10, 15, hvacTile());
  setTile(tiles, 3, 11, 15, hvacTile());
  setTile(tiles, 3, 15, 22, hvacTile());
  setTile(tiles, 3, 16, 22, hvacTile());

  placeNeonVertical(tiles, 3, hx2, 13, 'CAPSULE', C_NEON_MAGENTA);

  lights.push(
    { x: hx2, y: 16, z: 3, radius: 8.5, intensity: 0.95, color: { r: 255, g: 95, b: 200 }, flicker: true },
    { x: 12, y: 9, z: 3, radius: 5.5, intensity: 0.65, color: { r: 220, g: 225, b: 240 } }
  );
}

/**
 * West Tenement Annex (x=0..5, y=7..29, Z=0..2) hugging the narrow west service alley (x=6..7)
 */
function buildWestAnnex(tiles: Tile[][][], lights: LightSource[]): void {
  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 1, 8, 4, 28, () => floorTile(true, 'Annex Tenement Floor', 'Peeling linoleum in a cramped side-alley block.'));
    drawBoxWalls(tiles, z, 0, 7, 5, 29, true, true);

    // Internal partition walls making it feel cramped & winding
    for (let x = 1; x <= 4; x++) {
      setTile(tiles, z, x, 15, wallTile('─', true));
      setTile(tiles, z, x, 22, wallTile('─', true));
    }
    setTile(tiles, z, 3, 15, doorTile(false));
    setTile(tiles, z, 2, 22, doorTile(false));

    // Furniture
    setTile(tiles, z, 1, 10, bedTile('Fold-Out Bunk', 'A narrow steel bunk bolted to the wall.'));
    setTile(tiles, z, 1, 18, bedTile('Fold-Out Bunk', 'A narrow steel bunk bolted to the wall.'));
    setTile(tiles, z, 1, 25, terminalTile('Old Deck', 'A dusty cyberdeck rigged to steal building power.'));

    // Stairwell in lower room
    if (z < 2) setTile(tiles, z, 4, 27, stairsUpTile());
    if (z > 0) setTile(tiles, z, 4, 26, stairsDownTile());

    if (z === 0) {
      setTile(tiles, z, 5, 19, doorTile(false)); // Alley door
      setTile(tiles, z, 5, 27, doorTile(false)); // South alley door
    }
    if (z === 1) {
      setTile(tiles, z, 5, 11, doorTile(false)); // Skybridge to Capsule Hotel 1F!
    }
  }
  // 1F Skybridge across narrow West Alley (x=6..7, y=11)
  buildSkybridgeHorizontal(tiles, lights, 1, 6, 7, 11);

  // Dim alley lamp in the narrow service alley
  setTile(tiles, 0, 6, 16, streetlampTile());
  lights.push({ x: 6, y: 16, z: 0, radius: 5.5, intensity: 0.72, color: { r: 255, g: 190, b: 100 }, flicker: true });
}

/**
 * NE Block: Noodle Bar, Ripperdoc Clinic, Back-Alley Arcade, Metro, and Kowloon Megablock
 */
function buildNorthEastSprawl(tiles: Tile[][][], lights: LightSource[]): void {
  // 1. Top-left / North Micro-Apartments (x=0..18, y=0..4, Z=0..1)
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 1, 1, 17, 3, () => floorTile(true, 'Apartment Floor', 'Cramped megablock residential unit.'));
    drawBoxWalls(tiles, z, 0, 0, 18, 4, true, true);
    for (let y = 1; y <= 3; y++) setTile(tiles, z, 13, y, wallTile('║', true));
    setTile(tiles, z, 13, 1, hatchTile(false));
    setTile(tiles, z, 13, 3, hatchTile(false));
    setTile(tiles, z, 15, 1, bedTile());
    setTile(tiles, z, 17, 1, terminalTile('Wall Terminal', 'Flickering apartment control panel.'));
    setTile(tiles, z, 15, 3, bedTile());
    setTile(tiles, z, 17, 3, terminalTile('Wall Terminal', 'Flickering apartment control panel.'));
    if (z === 0) setTile(tiles, z, 10, 4, doorTile(false));
  }

  // 2. Noodle Bar ("RAMEN") at x=37..52, y=0..6 (Z=0..1)
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 38, 1, 51, 5, () => floorTile(true, 'Noodle Bar Floor', 'Warm, steamy floor smelling of synth-broth and sesame.'));
    drawBoxWalls(tiles, z, 37, 0, 52, 6, true, true);
    if (z === 0) {
      for (let x = 39; x <= 46; x++) setTile(tiles, z, x, 3, counterTile('▒', 'Noodle Counter', 'Steaming ramen bar lined with metal stools.'));
      for (let y = 1; y <= 3; y++) setTile(tiles, z, 39, y, counterTile('▒', 'Noodle Counter', 'Steaming ramen bar.'));
      setTile(tiles, z, 48, 6, doorTile(false));
      setTile(tiles, z, 49, 6, doorTile(false));
      setTile(tiles, z, 37, 4, doorTile(false));
      setTile(tiles, z, 51, 1, stairsUpTile());
    } else {
      setTile(tiles, z, 51, 1, stairsDownTile());
      setTile(tiles, z, 40, 2, bedTile('Staff Cot', 'A cramped cot above the noodle shop.'));
      setTile(tiles, z, 45, 4, terminalTile('Inventory Terminal', 'Tracks noodle synth-paste deliveries.'));
    }
  }
  placeNeonHorizontal(tiles, 0, 40, 6, 'RAMEN', C_NEON_AMBER);
  lights.push(
    { x: 43, y: 4, z: 0, radius: 7.0, intensity: 0.88, color: { r: 255, g: 185, b: 95 } },
    { x: 43, y: 7, z: 0, radius: 5.5, intensity: 0.72, color: { r: 255, g: 165, b: 85 } }
  );

  // 3. Ripperdoc Clinic ("DOC") at x=37..50, y=10..21 (Z=0..2)
  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 38, 11, 49, 20, () =>
      floorTile(true, 'Clinic Tile', 'Bleach-scrubbed synthetic tiles under buzzing medical lamps.')
    );
    drawBoxWalls(tiles, z, 37, 10, 50, 21, true, true);

    // Cramped internal divider
    for (let y = 11; y <= 20; y++) setTile(tiles, z, 43, y, wallTile('│', true));
    setTile(tiles, z, 43, 15, doorTile(false));

    if (z === 0) {
      setTile(tiles, z, 37, 15, doorTile(false)); // Main Ave entrance
      setTile(tiles, z, 50, 18, doorTile(false)); // Back-alley exit
      setTile(tiles, z, 40, 12, counterTile('█', 'Clinic Desk', 'Intake desk cluttered with neural chips.'));
      setTile(tiles, z, 41, 12, counterTile('█', 'Clinic Desk', 'Intake desk cluttered with neural chips.'));
      setTile(tiles, z, 48, 11, stairsUpTile());
      setTile(tiles, z, 49, 11, stairsUpTile());
    } else if (z === 1) {
      setTile(tiles, z, 48, 11, stairsDownTile());
      setTile(tiles, z, 49, 11, stairsUpTile());
      setTile(tiles, z, 46, 15, bedTile('Ripperdoc Chair', 'Hydraulic chrome surgical chair wired to diagnostic arms.'));
      setTile(tiles, z, 46, 16, bedTile('Ripperdoc Chair', 'Hydraulic chrome surgical chair wired to diagnostic arms.'));
      setTile(tiles, z, 48, 15, terminalTile('Med-Scanner', 'Displays cyberware compatibility metrics.'));
      setTile(tiles, z, 39, 18, terminalTile('Cryo-Cabinet', 'Chilled storage for optical implants.'));
      placeNeonVertical(tiles, 1, 37, 13, 'DOC', C_NEON_CYAN);
    } else if (z === 2) {
      setTile(tiles, z, 48, 11, stairsDownTile());
      setTile(tiles, z, 37, 11, doorTile(false)); // Connects to Main Avenue Skybridge!
      setTile(tiles, z, 40, 18, terminalTile('Server Rack', 'Encrypted medical records archive.'));
      setTile(tiles, z, 46, 18, bedTile('Recovery Bed', 'Post-op recovery cot.'));
    }
    lights.push({ x: 45, y: 15, z, radius: 6.5, intensity: 0.8, color: { r: 145, g: 240, b: 255 } });
  }

  // 2F Skybridge spanning RIGHT OVER Main Avenue from Capsule Hotel (x=18, y=11) to Ripperdoc 2F (x=37, y=11)!
  buildSkybridgeHorizontal(tiles, lights, 2, 19, 36, 11);

  // 4. Compact Metro Kiosk squeezed at x=40..46, y=25..29 (Z=0 -> becomes GF Z=1)
  drawBoxWalls(tiles, 0, 40, 25, 46, 29, true, true);
  setTile(tiles, 0, 40, 26, floorTile(false, 'Metro Entry', 'Stairs leading down to B1 Undercity Metro Station.'));
  setTile(tiles, 0, 40, 28, floorTile(false, 'Metro Entry', 'Stairs leading down to B1 Undercity Metro Station.'));
  setTile(tiles, 0, 41, 26, stairsDownTile());
  setTile(tiles, 0, 42, 26, stairsDownTile());
  setTile(tiles, 0, 41, 27, wallTile('─', true));
  setTile(tiles, 0, 42, 27, wallTile('─', true));
  setTile(tiles, 0, 43, 27, wallTile('─', true));
  setTile(tiles, 0, 44, 27, wallTile('─', true));
  setTile(tiles, 0, 45, 27, wallTile('┤', true));
  setTile(tiles, 0, 41, 28, stairsDownTile());
  setTile(tiles, 0, 42, 28, stairsDownTile());
  placeNeonHorizontal(tiles, 0, 41, 25, 'SUB', C_NEON_CYAN);

  // 4b. East Kowloon Metro Entrance Kiosk at x=67..70, y=26..29
  drawBoxWalls(tiles, 0, 67, 26, 70, 29, true, true);
  setTile(tiles, 0, 67, 28, floorTile(false, 'Metro Entry (East)', 'Stairs leading down to the east end of B1 Metro Station.'));
  setTile(tiles, 0, 68, 28, stairsDownTile());
  setTile(tiles, 0, 69, 28, stairsDownTile());
  placeNeonHorizontal(tiles, 0, 67, 26, 'SUB', C_NEON_CYAN);
  lights.push({ x: 68, y: 27, z: 0, radius: 5.0, intensity: 0.78, color: { r: 80, g: 230, b: 255 } });

  // 5. Back-Alley Arcade Den ("ARCADE") at x=54..66, y=7..21 (Z=0..1)
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 55, 8, 65, 20, () => floorTile(true, 'Arcade Carpet', 'Neon-flecked dark carpet sticky with synth-soda.'));
    drawBoxWalls(tiles, z, 54, 7, 66, 21, true, true);
    if (z === 0) {
      setTile(tiles, z, 54, 14, doorTile(false)); // West alley door
      setTile(tiles, z, 60, 21, doorTile(false)); // South alley door
      setTile(tiles, z, 66, 12, doorTile(false)); // East alley door
      for (let y = 9; y <= 17; y += 2) {
        setTile(tiles, z, 56, y, terminalTile('Arcade Cabinet', 'Glowing retro-holo fighting machine.'));
        setTile(tiles, z, 60, y, terminalTile('Pachinko Rig', 'Clattering neon pachinko machine.'));
      }
      setTile(tiles, z, 64, 19, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 57, 21, 'ARCADE', C_NEON_MAGENTA);
    } else {
      setTile(tiles, z, 64, 19, stairsDownTile());
      setTile(tiles, z, 66, 13, doorTile(false)); // East skybridge to Kowloon Megablock!
      setTile(tiles, z, 56, 10, terminalTile('Netrunner Rig', 'Overclocked VR booth humming loudly.'));
      setTile(tiles, z, 56, 14, terminalTile('Netrunner Rig', 'Overclocked VR booth humming loudly.'));
    }
    lights.push({ x: 60, y: 14, z, radius: 6.5, intensity: 0.85, color: { r: 255, g: 105, b: 225 }, flicker: z === 0 });
  }

  // Cramped Alley Props & Flickering Alley Lamps between Ripperdoc, Arcade, and Kowloon
  setTile(tiles, 0, 52, 12, streetlampTile());
  setTile(tiles, 0, 52, 24, streetlampTile());
  setTile(tiles, 0, 68, 17, streetlampTile());
  lights.push(
    { x: 52, y: 12, z: 0, radius: 5.5, intensity: 0.78, color: { r: 255, g: 225, b: 140 } },
    { x: 52, y: 24, z: 0, radius: 5.5, intensity: 0.75, color: { r: 120, g: 235, b: 255 } },
    { x: 68, y: 17, z: 0, radius: 5.5, intensity: 0.72, color: { r: 255, g: 145, b: 220 }, flicker: true }
  );

  // Small Alley Kiosk / Dumpster Obstacles making the alleys twisty
  setTile(tiles, 0, 52, 8, hvacTile('Alley Dumpster', 'Overflowing metallic dumpster smelling of wet circuitry.'));
  setTile(tiles, 0, 52, 19, terminalTile('Alley Vending Machine', 'Flickering drink machine selling neon-blue stims.'));
  setTile(tiles, 0, 68, 8, hvacTile('Steam Vent', 'Hissing grate venting warm undercity steam.'));
  setTile(tiles, 0, 68, 25, hvacTile('Alley Dumpster', 'Rusted waste container blocking half the narrow lane.'));

  // 6. Kowloon-Style Cramped Megablock (x=70..105, y=3..29, Z=0..3) with an Inner Lightwell Courtyard!
  const kx1 = 70;
  const ky1 = 3;
  const kx2 = 105;
  const ky2 = 29;
  const cx1 = 83;
  const cy1 = 11;
  const cx2 = 93;
  const cy2 = 20;

  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, kx1 + 1, ky1 + 1, kx2 - 1, ky2 - 1, () =>
      floorTile(true, 'Megablock Corridor', 'Cramped, labyrinthine tenement hallway tangled with pipes.')
    );
    drawBoxWalls(tiles, z, kx1, ky1, kx2, ky2, true, true);

    // Cramped internal micro-apartments around the perimeter
    for (let x = kx1 + 1; x <= kx2 - 1; x++) {
      if (x < cx1 - 2 || x > cx2 + 2) {
        setTile(tiles, z, x, 10, wallTile('─', true));
        setTile(tiles, z, x, 21, wallTile('─', true));
      }
    }
    setTile(tiles, z, 75, 10, doorTile(false));
    setTile(tiles, z, 78, 21, doorTile(false));
    setTile(tiles, z, 98, 10, doorTile(false));
    setTile(tiles, z, 100, 21, doorTile(false));

    // Vertical room dividers
    for (let y = ky1 + 1; y <= 9; y++) {
      setTile(tiles, z, 78, y, wallTile('│', true));
      setTile(tiles, z, 88, y, wallTile('│', true));
      setTile(tiles, z, 96, y, wallTile('│', true));
    }
    setTile(tiles, z, 78, 6, doorTile(false));
    setTile(tiles, z, 88, 7, doorTile(false));
    setTile(tiles, z, 96, 5, doorTile(false));

    // Inner Lightwell Courtyard!
    if (z === 0) {
      fillRect(tiles, 0, cx1 + 1, cy1 + 1, cx2 - 1, cy2 - 1, () => alleyTile());
      drawBoxWalls(tiles, 0, cx1, cy1, cx2, cy2, false, true);
      setTile(tiles, 0, cx1, 15, doorTile(false));
      setTile(tiles, 0, cx2, 16, doorTile(false));
      setTile(tiles, 0, 88, 15, streetlampTile());
      setTile(tiles, 0, 85, 13, terminalTile('Courtyard Kiosk', 'Weathered public terminal in the damp lightwell.'));
      lights.push({ x: 88, y: 15, z: 0, radius: 7.0, intensity: 0.9, color: { r: 255, g: 220, b: 140 } });

      // Ground entrances into Kowloon Megablock
      setTile(tiles, 0, kx1, 16, doorTile(false));
      setTile(tiles, 0, 76, ky2, doorTile(false));
      setTile(tiles, 0, 96, ky2, doorTile(false));
    } else {
      // Open air lightwell on Z=1 and Z=2 so you look straight down into the glowing courtyard!
      fillRect(tiles, z, cx1 + 1, cy1 + 1, cx2 - 1, cy2 - 1, () => emptyTile());
      for (let x = cx1; x <= cx2; x++) {
        setTile(tiles, z, x, cy1, railingTile('─'));
        setTile(tiles, z, x, cy2, railingTile('─'));
      }
      for (let y = cy1; y <= cy2; y++) {
        setTile(tiles, z, cx1, y, railingTile('│'));
        setTile(tiles, z, cx2, y, railingTile('│'));
      }
      setTile(tiles, z, cx1, cy1, railingTile('┌'));
      setTile(tiles, z, cx2, cy1, railingTile('┐'));
      setTile(tiles, z, cx1, cy2, railingTile('└'));
      setTile(tiles, z, cx2, cy2, railingTile('┘'));
    }

    // Bunks and terminals in the tenement rooms
    setTile(tiles, z, 72, 5, bedTile());
    setTile(tiles, z, 73, 5, bedTile());
    setTile(tiles, z, 82, 5, bedTile());
    setTile(tiles, z, 92, 5, bedTile());
    setTile(tiles, z, 102, 5, bedTile());
    setTile(tiles, z, 72, 25, bedTile());
    setTile(tiles, z, 102, 25, terminalTile('Hacker Rig', 'Tangled cables and glowing CRT monitors.'));

    // Stairwells in NW & SE corners of Kowloon block
    if (z < 3) {
      setTile(tiles, z, 72, 13, stairsUpTile());
      setTile(tiles, z, 103, 27, stairsUpTile());
    }
    if (z > 0) {
      setTile(tiles, z, 72, 14, stairsDownTile());
      setTile(tiles, z, 102, 27, stairsDownTile());
    }

    // Skybridge doors on Z=1
    if (z === 1) {
      setTile(tiles, z, kx1, 13, doorTile(false)); // West skybridge to Arcade 1F
      setTile(tiles, z, 76, ky2, doorTile(false)); // South skybridge over Cross-Street!
    }

    lights.push(
      { x: 75, y: 15, z, radius: 6.5, intensity: 0.72, color: { r: 215, g: 225, b: 235 } },
      { x: 99, y: 15, z, radius: 6.5, intensity: 0.72, color: { r: 215, g: 225, b: 235 } }
    );
  }

  // Kowloon Roof (Z=3) with open lightwell
  fillRect(tiles, 3, kx1 + 1, ky1 + 1, kx2 - 1, ky2 - 1, () =>
    floorTile(false, 'Megablock Roof', 'High windswept rooftop overlooking the entire neon sprawl.')
  );
  fillRect(tiles, 3, cx1 + 1, cy1 + 1, cx2 - 1, cy2 - 1, () => emptyTile());
  for (let x = kx1; x <= kx2; x++) {
    setTile(tiles, 3, x, ky1, railingTile('─'));
    setTile(tiles, 3, x, ky2, railingTile('─'));
  }
  for (let y = ky1; y <= ky2; y++) {
    setTile(tiles, 3, kx1, y, railingTile('│'));
    setTile(tiles, 3, kx2, y, railingTile('│'));
  }
  for (let x = cx1; x <= cx2; x++) {
    setTile(tiles, 3, x, cy1, railingTile('─'));
    setTile(tiles, 3, x, cy2, railingTile('─'));
  }
  for (let y = cy1; y <= cy2; y++) {
    setTile(tiles, 3, cx1, y, railingTile('│'));
    setTile(tiles, 3, cx2, y, railingTile('│'));
  }
  setTile(tiles, 3, 72, 14, stairsDownTile());
  setTile(tiles, 3, 102, 27, stairsDownTile());
  placeNeonHorizontal(tiles, 3, 84, ky2, 'KOWLOON', C_NEON_CYAN);
  lights.push({ x: 87, y: ky2, z: 3, radius: 9.0, intensity: 0.92, color: { r: 80, g: 230, b: 255 }, flicker: true });

  // 1F Skybridge from Arcade (x=66, y=13) to Kowloon (x=70, y=13)
  buildSkybridgeHorizontal(tiles, lights, 1, 67, 69, 13);
}

/**
 * SW Block (x=0..20, y=43..63): Cramped Container Night-Market Bazaar & Data Broker
 */
function buildSouthWestBazaar(tiles: Tile[][][], lights: LightSource[]): void {
  // Base cramped bazaar paving
  fillRect(tiles, 0, 1, 43, 19, 62, () => alleyTile());

  // Staggered market container stalls creating narrow zigzagging lanes
  const stalls: Array<{ x1: number; y1: number; x2: number; y2: number; label: string; color: RGB }> = [
    { x1: 2, y1: 44, x2: 7, y2: 47, label: 'SYNTH', color: C_NEON_AMBER },
    { x1: 11, y1: 45, x2: 17, y2: 48, label: 'CHIPS', color: C_NEON_CYAN },
    { x1: 3, y1: 50, x2: 8, y2: 53, label: 'GEAR', color: C_NEON_MAGENTA },
    { x1: 12, y1: 51, x2: 18, y2: 54, label: 'MEDS', color: C_NEON_CYAN },
  ];

  for (const s of stalls) {
    fillRect(tiles, 0, s.x1 + 1, s.y1 + 1, s.x2 - 1, s.y2 - 1, () =>
      floorTile(true, 'Market Stall', 'Converted cargo container packed with black-market wares.')
    );
    drawBoxWalls(tiles, 0, s.x1, s.y1, s.x2, s.y2, false, true);
    setTile(tiles, 0, Math.floor((s.x1 + s.x2) / 2), s.y2, counterTile('▒', 'Market Counter', 'Cluttered street-market stall counter.'));
    setTile(tiles, 0, s.x1 + 1, s.y1 + 1, terminalTile('Stall Terminal', 'Scrolling prices in Cryptos.'));
    placeNeonHorizontal(tiles, 0, s.x1 + 1, s.y1, s.label, s.color);
    lights.push({
      x: Math.floor((s.x1 + s.x2) / 2),
      y: s.y2 + 1,
      z: 0,
      radius: 5.0,
      intensity: 0.72,
      color: s.color,
    });
  }

  // Data Broker Shop ("DATA") tucked in the back corner (x=2..13, y=56..62, Z=0..1)
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 3, 57, 12, 61, () => floorTile(true, 'Data Shop Floor', 'Cables snaking across anti-static tiles.'));
    drawBoxWalls(tiles, z, 2, 56, 13, 62, true, true);
    if (z === 0) {
      setTile(tiles, z, 8, 56, doorTile(false));
      setTile(tiles, z, 4, 58, terminalTile('Server Bank', 'Rows of blinking contraband data drives.'));
      setTile(tiles, z, 5, 58, terminalTile('Server Bank', 'Rows of blinking contraband data drives.'));
      setTile(tiles, z, 11, 60, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 3, 56, 'DATA', C_NEON_CYAN);
    } else {
      setTile(tiles, z, 11, 60, stairsDownTile());
      setTile(tiles, z, 5, 59, terminalTile('Mainframe Node', 'Humming decryption terminal.'));
    }
    lights.push({ x: 7, y: 59, z, radius: 5.5, intensity: 0.75, color: { r: 95, g: 225, b: 255 } });
  }
}

/**
 * SE Block (x=36..106, y=43..63): Cyber-Garage, Winding South Alleys & South Tenements + Cross-Street Skybridge
 */
function buildSouthEastSprawl(tiles: Tile[][][], lights: LightSource[]): void {
  // 1. Cyber-Garage & Chop Shop (x=37..55, y=44..55, Z=0..1)
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 38, 45, 54, 54, () => floorTile(true, 'Garage Concrete', 'Oil-stained floor smelling of welding ozone.'));
    drawBoxWalls(tiles, z, 37, 44, 55, 55, true, true);
    if (z === 0) {
      setTile(tiles, z, 44, 44, doorTile(false));
      setTile(tiles, z, 45, 44, doorTile(false));
      setTile(tiles, z, 55, 50, doorTile(false)); // East alley door
      setTile(tiles, z, 40, 48, terminalTile('Diagnostic Lift', 'Hydraulic lift for tuning autonomous cabs.'));
      setTile(tiles, z, 41, 48, terminalTile('Diagnostic Lift', 'Hydraulic lift for tuning autonomous cabs.'));
      setTile(tiles, z, 53, 46, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 39, 44, 'GARAGE', C_NEON_AMBER);
    } else {
      setTile(tiles, z, 53, 46, stairsDownTile());
      setTile(tiles, z, 41, 50, bedTile('Mechanic Cot', 'Grease-stained cot above the chop shop.'));
    }
    lights.push({ x: 46, y: 49, z, radius: 6.5, intensity: 0.8, color: { r: 255, g: 205, b: 125 } });
  }

  // Narrow South Alley with staggered kiosks/obstacles (x=56..63, y=43..62)
  setTile(tiles, 0, 59, 47, hvacTile('Alley Generator', 'Loud diesel-hybrid backup generator.'));
  setTile(tiles, 0, 58, 54, streetlampTile());
  setTile(tiles, 0, 61, 58, terminalTile('Black-Market Drop', 'Encrypted parcel dropbox bolted to the wall.'));
  lights.push({ x: 58, y: 54, z: 0, radius: 6.0, intensity: 0.78, color: { r: 255, g: 220, b: 135 } });

  // 2. South Megablock Tenements (x=65..104, y=45..62, Z=0..2)
  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 66, 46, 103, 61, () =>
      floorTile(true, 'Tenement Hallway', 'Narrow, dimly lit residential corridor.')
    );
    drawBoxWalls(tiles, z, 65, 45, 104, 62, true, true);

    // Cramped internal rooms
    for (let x = 66; x <= 103; x++) {
      if (x !== 76 && x !== 89) setTile(tiles, z, x, 53, wallTile('─', true));
    }
    for (let y = 46; y <= 61; y++) {
      if (y !== 50 && y !== 57) {
        setTile(tiles, z, 82, y, wallTile('│', true));
        setTile(tiles, z, 94, y, wallTile('│', true));
      }
    }
    setTile(tiles, z, 76, 53, doorTile(false));
    setTile(tiles, z, 89, 53, doorTile(false));

    setTile(tiles, z, 68, 48, bedTile());
    setTile(tiles, z, 85, 48, bedTile());
    setTile(tiles, z, 98, 48, terminalTile('Comms Console', 'Crackling shortwave receiver.'));
    setTile(tiles, z, 68, 58, bedTile());
    setTile(tiles, z, 98, 58, bedTile());

    if (z === 0) {
      setTile(tiles, z, 65, 50, doorTile(false));
      setTile(tiles, z, 76, 45, doorTile(false));
    }
    if (z === 1) {
      setTile(tiles, z, 76, 45, doorTile(false)); // North skybridge over Cross-Street to Kowloon!
    }
    if (z < 2) setTile(tiles, z, 102, 59, stairsUpTile());
    if (z > 0) setTile(tiles, z, 101, 59, stairsDownTile());

    lights.push(
      { x: 75, y: 50, z, radius: 6.5, intensity: 0.72, color: { r: 210, g: 225, b: 235 } },
      { x: 95, y: 55, z, radius: 6.5, intensity: 0.7, color: { r: 210, g: 225, b: 235 } }
    );
  }

  // 1F Skybridge spanning RIGHT OVER the East-West Cross-Street (x=76, y=30..44) connecting Kowloon & South Megablock!
  buildSkybridgeVertical(tiles, lights, 1, 76, 30, 44);
}

/**
 * Builds the underground B1 Undercity Metro Station (z = 0) beneath the megacity sprawl.
 * Connects the Main Avenue SUB kiosk (41,26) and East Kowloon SUB kiosk (68,28),
 * with a live cyberpunk express train thundering along the recessed east-west tracks!
 */
function buildSubwayStation(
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

  // Wrap as 1-level 3D array so we can reuse setTile / drawBoxWalls / fillRect
  const b1: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => rockTile())),
  ];

  // 1. East-West Subway Tunnel & Tracks (y = 32..36 across full map width)
  for (let x = 0; x < WORLD_WIDTH; x++) {
    setTile(b1, 0, x, 31, wallTile('═', true, 'Tunnel Wall'));
    setTile(b1, 0, x, 32, trackTile('·', { r: 58, g: 64, b: 74 }, 'Track Gravel'));
    setTile(b1, 0, x, 33, trackTile('═', { r: 118, g: 132, b: 148 }, 'Steel Metro Rail'));
    setTile(b1, 0, x, 34, trackTile('·', { r: 64, g: 72, b: 84 }, 'Maglev Rail Bed'));
    setTile(b1, 0, x, 35, trackTile('═', { r: 118, g: 132, b: 148 }, 'Steel Metro Rail'));
    setTile(b1, 0, x, 36, trackTile('·', { r: 58, g: 64, b: 74 }, 'Track Gravel'));
    setTile(b1, 0, x, 37, wallTile('═', true, 'Tunnel Wall'));
  }

  // 2. Main Station Concourse & Platform (x = 24..76, y = 23..31)
  fillRect(b1, 0, 25, 24, 75, 30, () =>
    floorTile(true, 'Metro Station Tile', 'Grimy tiled underground concourse echoing with distant train hum.')
  );
  drawBoxWalls(b1, 0, 24, 23, 76, 31, true, true);

  // Open the platform edge onto the tracks (y = 31) with yellow safety line!
  for (let x = 25; x <= 75; x++) {
    setTile(b1, 0, x, 31, safetyEdgeTile());
  }

  // Ticket Turnstile Divider separating Concourse (y=24..28) from Boarding Platform (y=30..31)
  for (let x = 35; x <= 75; x++) {
    setTile(b1, 0, x, 29, counterTile('─', 'Ticket Barrier', 'Automated metro turnstile barrier.'));
  }
  setTile(b1, 0, 42, 29, doorTile(true));
  setTile(b1, 0, 52, 29, doorTile(true));
  setTile(b1, 0, 62, 29, doorTile(true));
  setTile(b1, 0, 68, 29, doorTile(true));

  // West Maintenance Room (x = 24..34, y = 23..29)
  for (let y = 24; y <= 29; y++) setTile(b1, 0, 34, y, wallTile('║', true, 'Maintenance Bulkhead'));
  for (let x = 25; x <= 33; x++) setTile(b1, 0, x, 29, wallTile('═', true, 'Maintenance Bulkhead'));
  setTile(b1, 0, 34, 26, doorTile(false)); // Locked-looking maintenance door (bump to open)
  setTile(b1, 0, 26, 25, terminalTile('Transit Control', 'Routing console for Undercity Metro Line 4.'));
  setTile(b1, 0, 27, 25, terminalTile('Power Breaker', 'High-voltage rail substation panel.'));

  // Main Avenue Stairwell UP (aligned with GF SUB kiosk at 41..42, 26 & 28)
  setTile(b1, 0, 40, 26, landingTile());
  setTile(b1, 0, 41, 26, stairsUpTile());
  setTile(b1, 0, 42, 26, stairsUpTile());
  setTile(b1, 0, 40, 28, landingTile());
  setTile(b1, 0, 41, 28, stairsUpTile());
  setTile(b1, 0, 42, 28, stairsUpTile());

  // East Kowloon Stairwell UP (aligned with GF East SUB kiosk at 68..69, 28)
  setTile(b1, 0, 67, 28, landingTile());
  setTile(b1, 0, 68, 28, stairsUpTile());
  setTile(b1, 0, 69, 28, stairsUpTile());

  // Concourse Neon Sign, Ticket Kiosks, Vending Machines & Platform Benches
  placeNeonHorizontal(b1, 0, 47, 23, 'METRO LINE 4', C_NEON_CYAN);
  setTile(b1, 0, 45, 24, terminalTile('Ticket Kiosk', 'Dispenses single-ride Undercity Metro passes.'));
  setTile(b1, 0, 46, 24, terminalTile('Ticket Kiosk', 'Dispenses single-ride Undercity Metro passes.'));
  setTile(b1, 0, 58, 24, terminalTile('Synth-Drink Vending', 'Glowing blue beverage machine humming softly.'));
  setTile(b1, 0, 63, 24, terminalTile('Transit Map', 'Flickering holographic subway route display.'));

  // Platform waiting benches
  for (const bx of [38, 39, 49, 50, 60, 61]) {
    setTile(b1, 0, bx, 30, bedTile('Metro Bench', 'Cold riveted steel platform bench.'));
  }

  // Station Lighting (cool fluorescent concourse + flickering maintenance amber + track cyan)
  lights.push(
    { x: 29, y: 26, z: 0, radius: 6.5, intensity: 0.78, color: { r: 255, g: 190, b: 105 }, flicker: true },
    { x: 42, y: 27, z: 0, radius: 8.5, intensity: 0.92, color: { r: 165, g: 235, b: 255 } },
    { x: 52, y: 26, z: 0, radius: 9.0, intensity: 0.9, color: { r: 170, g: 235, b: 255 } },
    { x: 63, y: 27, z: 0, radius: 8.5, intensity: 0.88, color: { r: 165, g: 235, b: 255 } },
    { x: 70, y: 29, z: 0, radius: 7.0, intensity: 0.82, color: { r: 165, g: 235, b: 255 } },
    { x: 35, y: 31, z: 0, radius: 7.5, intensity: 0.75, color: { r: 225, g: 235, b: 245 } },
    { x: 54, y: 31, z: 0, radius: 8.0, intensity: 0.78, color: { r: 225, g: 235, b: 245 } }
  );

  // Underground Commuters, Enemies & Hidden Loot
  entities.push(
    {
      id: 'metro-commuter-1',
      name: 'Metro Commuter',
      description: 'Staring blankly at the tracks while waiting for the next express.',
      glyph: 'c',
      fg: { r: 84, g: 235, b: 72 },
      x: 47,
      y: 30,
      z: 0,
      kind: 'citizen',
      aiTimer: 1.2,
    },
    {
      id: 'metro-commuter-2',
      name: 'Night-Shift Worker',
      description: 'Clutching a lunchbox beneath the flickering subway fluorescents.',
      glyph: 'c',
      fg: { r: 84, g: 235, b: 72 },
      x: 56,
      y: 26,
      z: 0,
      kind: 'citizen',
      aiTimer: 0.9,
    },
    {
      id: 'metro-ganger',
      name: 'Tunnel Ganger',
      description: 'A chrome-jawed subway stalker eyeing late-night passengers.',
      glyph: 'g',
      fg: { r: 255, g: 68, b: 78 },
      x: 65,
      y: 30,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 34,
      maxHp: 34,
      attack: 10,
      defense: 3,
      aggroRange: 9,
      lootCryptos: 18,
    },
    {
      id: 'metro-drone',
      name: 'Rogue Security Drone',
      description: 'A sparking transit security drone guarding the west maintenance room.',
      glyph: 'D',
      fg: { r: 255, g: 64, b: 148 },
      x: 30,
      y: 26,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 28,
      maxHp: 28,
      attack: 9,
      defense: 4,
      aggroRange: 8,
      lootCryptos: 22,
    }
  );

  // Cyberpunk Maglev Express Train racing eastbound through B1!
  vehicles.push({
    id: 'metro-train-1',
    kind: 'train',
    name: 'Undercity Maglev Express',
    description: 'A high-speed three-car cyberpunk subway train humming with electric blue arcs.',
    x: 4,
    y: 33,
    z: 0,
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
    {
      x: 26,
      y: 27,
      z: 0,
      item: {
        id: 'cyber-katana',
        name: 'Thermal Katana',
        description: 'A high-frequency heated blade stashed inside the metro substation (+6 Attack).',
        glyph: '/',
        fg: { r: 255, g: 120, b: 64 },
        category: 'weapon',
        attackBonus: 6,
      },
    },
    {
      x: 55,
      y: 25,
      z: 0,
      item: {
        id: 'metro-stim',
        name: 'Synth-Stim',
        description: 'Emergency stimpack left near the metro vending machines (+25 HP).',
        glyph: '!',
        fg: { r: 88, g: 245, b: 120 },
        category: 'consumable',
        healHp: 25,
      },
    }
  );

  return b1[0];
}

/**
 * Builds B2 — Upper Sewers (z = 1):
 * A sprawling drainage network beneath the city connected to 5 street manholes (O),
 * featuring murky green sewer canals (~), narrow catwalks, maintenance chambers,
 * and 3 deep shafts descending to B3 — Abyssal Sump (z = 0).
 */
function buildUpperSewers(
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[]
): Tile[][] {
  const rockTile = () =>
    makeTile('wall', ' ', { r: 18, g: 22, b: 20 }, false, true, 'Sewer Masonry', 'Damp mossy brick-and-concrete sewer wall.', true);
  const sewerWall = (g = '▓') =>
    makeTile('wall', g, { r: 92, g: 108, b: 96 }, false, true, 'Damp Sewer Wall', 'Slime-coated concrete drainage wall.', true);
  const walkway = () =>
    makeTile('floor', '·', { r: 112, g: 126, b: 114 }, true, false, 'Sewer Walkway', 'Slick concrete drainage ledge beside the foul canal.', true);
  const catwalk = () =>
    makeTile('carpet', '░', { r: 140, g: 152, b: 138 }, true, false, 'Rusted Catwalk', 'Creaking iron grate spanning the sewer channel.', true);
  const canalWater = () =>
    makeTile('water', '~', { r: 78, g: 168, b: 108 }, false, false, 'Murky Sewer Water', 'Slow-moving green industrial runoff smelling of ozone and rust.', true, { r: 14, g: 34, b: 24 });

  const b2: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => rockTile())),
  ];

  const carveRect = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1 - 1; y <= y2 + 1; y++) {
      for (let x = x1 - 1; x <= x2 + 1; x++) {
        if (b2[0][y]?.[x]?.kind === 'wall' && b2[0][y][x].glyph === ' ') {
          setTile(b2, 0, x, y, sewerWall('▓'));
        }
      }
    }
    fillRect(b2, 0, x1, y1, x2, y2, walkway);
  };

  // Main East-West Collector Tunnel (y = 32..36, x = 6..92) with central canal (y = 34)
  carveRect(6, 32, 92, 36);
  for (let x = 7; x <= 91; x++) {
    setTile(b2, 0, x, 34, canalWater());
  }
  for (const bx of [10, 24, 38, 52, 66, 82, 89]) {
    setTile(b2, 0, bx, 34, catwalk());
  }

  // North-South Branches connecting all 5 street manholes
  carveRect(6, 18, 9, 34);
  carveRect(13, 35, 17, 51);
  carveRect(12, 27, 20, 31);

  carveRect(50, 20, 54, 34);
  carveRect(56, 35, 60, 53);
  carveRect(46, 28, 58, 38);
  for (let x = 48; x <= 56; x++) {
    setTile(b2, 0, x, 33, canalWater());
    setTile(b2, 0, x, 34, canalWater());
  }
  setTile(b2, 0, 52, 33, catwalk());
  setTile(b2, 0, 52, 34, catwalk());

  carveRect(87, 15, 91, 35);
  carveRect(78, 28, 86, 37);

  // 5 Street Manhole Ladders UP to GF (z = 3)
  const manholes: Array<[number, number]> = [
    [7, 20],
    [52, 22],
    [15, 49],
    [58, 51],
    [89, 17],
  ];
  for (const [mx, my] of manholes) {
    setTile(
      b2,
      0,
      mx,
      my,
      stairsUpTile(GROUND_Z, 'Manhole Ladder (Up to Street)', 'Rusted iron rungs climbing straight up to the street manhole. Press < or E.')
    );
    lights.push({ x: mx, y: my, z: 1, radius: 5.5, intensity: 0.72, color: { r: 165, g: 215, b: 185 } });
  }

  // 3 Deep Drainage Shafts DOWN to B3 — Abyssal Sump (z = 0)
  const deepShafts: Array<[number, number]> = [
    [16, 29],
    [52, 37],
    [82, 30],
  ];
  for (const [sx, sy] of deepShafts) {
    setTile(
      b2,
      0,
      sx,
      sy,
      stairsDownTile(0, 'Abyssal Drain Shaft (Down to B3)', 'A dark, echoing shaft descending into the deep bio-luminous sump. Press > or E.')
    );
    lights.push({ x: sx, y: sy, z: 1, radius: 5.5, intensity: 0.75, color: { r: 115, g: 245, b: 180 }, flicker: true });
  }

  for (const lx of [22, 36, 68, 80]) {
    lights.push({ x: lx, y: 32, z: 1, radius: 6.5, intensity: 0.68, color: { r: 155, g: 225, b: 150 }, flicker: lx === 36 });
  }

  // Tier 1 Sewer Creatures
  entities.push(
    {
      id: 'sewer-rat-1',
      name: 'Chrome-Tooth Rat',
      description: 'An oversized sewer rat with corroded steel fangs and twitching whiskers.',
      glyph: 'r',
      fg: { r: 195, g: 172, b: 96 },
      x: 8,
      y: 26,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 16,
      maxHp: 16,
      attack: 6,
      defense: 1,
      aggroRange: 8,
      lootCryptos: 6,
    },
    {
      id: 'sewer-rat-2',
      name: 'Chrome-Tooth Rat',
      description: 'A scrappy mutated rodent gnawing on fiber-optic runoff.',
      glyph: 'r',
      fg: { r: 195, g: 172, b: 96 },
      x: 52,
      y: 26,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 16,
      maxHp: 16,
      attack: 6,
      defense: 1,
      aggroRange: 8,
      lootCryptos: 6,
    },
    {
      id: 'sewer-slime-1',
      name: 'Toxic Sludge Slime',
      description: 'A bubbling mass of translucent green chemical waste oozing across the stone.',
      glyph: 's',
      fg: { r: 112, g: 248, b: 86 },
      x: 28,
      y: 33,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 26,
      maxHp: 26,
      attack: 8,
      defense: 2,
      aggroRange: 7,
      lootCryptos: 12,
    },
    {
      id: 'sewer-slime-2',
      name: 'Toxic Sludge Slime',
      description: 'A caustic blob of industrial runoff pulsing with bioluminescent bubbles.',
      glyph: 's',
      fg: { r: 112, g: 248, b: 86 },
      x: 15,
      y: 42,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 26,
      maxHp: 26,
      attack: 8,
      defense: 2,
      aggroRange: 7,
      lootCryptos: 12,
    },
    {
      id: 'sewer-scav-1',
      name: 'Sewer Scavenger',
      description: 'A gas-masked undercity hermit swinging a heavy pipe wrench.',
      glyph: 'v',
      fg: { r: 228, g: 148, b: 78 },
      x: 49,
      y: 31,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 30,
      maxHp: 30,
      attack: 9,
      defense: 3,
      aggroRange: 9,
      lootCryptos: 16,
    },
    {
      id: 'sewer-gator-1',
      name: 'Bloat-Gator',
      description: 'A pale, blind cyber-alligator with glowing dorsal vents stalking the canal.',
      glyph: 'G',
      fg: { r: 78, g: 215, b: 124 },
      x: 72,
      y: 35,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 42,
      maxHp: 42,
      attack: 12,
      defense: 4,
      aggroRange: 9,
      lootCryptos: 24,
    },
    {
      id: 'sewer-gator-2',
      name: 'Bloat-Gator',
      description: 'An armored sump reptile lurking near the east pumping chamber.',
      glyph: 'G',
      fg: { r: 78, g: 215, b: 124 },
      x: 84,
      y: 33,
      z: 1,
      kind: 'enemy',
      hostile: true,
      hp: 42,
      maxHp: 42,
      attack: 12,
      defense: 4,
      aggroRange: 9,
      lootCryptos: 24,
    }
  );

  items.push(
    {
      x: 18,
      y: 28,
      z: 1,
      item: {
        id: 'sewer-stim-b2',
        name: 'Antitox Stim',
        description: 'Military-grade chemical purge injector (+35 HP).',
        glyph: '!',
        fg: { r: 105, g: 255, b: 140 },
        category: 'consumable',
        healHp: 35,
      },
    },
    {
      x: 80,
      y: 35,
      z: 1,
      item: {
        id: 'pipe-wrench-b2',
        name: 'Pneumatic Pipe Wrench',
        description: 'Hydraulic salvage tool hits like a sledgehammer (+4 Attack).',
        glyph: '/',
        fg: { r: 225, g: 168, b: 85 },
        category: 'weapon',
        attackBonus: 4,
      },
    }
  );

  return b2[0];
}

/**
 * Builds B3 — Abyssal Sump (z = 0):
 * The deepest, surreal, bioluminescent layer of the sewers!
 * Flooded caverns, glowing toxic pools, fungal corridors, and truly bizarre bio-cybernetic horrors.
 */
function buildAbyssalSump(
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[]
): Tile[][] {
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

  const b3: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => voidRock())),
  ];

  const carveCavern = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1 - 1; y <= y2 + 1; y++) {
      for (let x = x1 - 1; x <= x2 + 1; x++) {
        if (b3[0][y]?.[x]?.kind === 'wall' && b3[0][y][x].glyph === ' ') {
          setTile(b3, 0, x, y, cavernWall());
        }
      }
    }
    fillRect(b3, 0, x1, y1, x2, y2, sumpFloor);
  };

  // West Spore Cavern (around shaft 16,29)
  carveCavern(11, 25, 23, 35);
  fillRect(b3, 0, 14, 31, 20, 33, abyssWater);
  setTile(b3, 0, 17, 31, bridge());
  setTile(b3, 0, 17, 32, bridge());
  setTile(b3, 0, 17, 33, bridge());

  // Winding Tunnel West -> Central Leviathan Sanctum
  carveCavern(23, 28, 38, 31);
  carveCavern(36, 30, 44, 39);

  // Central Abyssal Sanctum (around shaft 52,37) — massive flooded cavern with island!
  carveCavern(43, 28, 63, 44);
  fillRect(b3, 0, 46, 31, 60, 41, abyssWater);
  fillRect(b3, 0, 49, 34, 57, 38, sumpFloor);
  for (let x = 46; x <= 48; x++) setTile(b3, 0, x, 36, bridge());
  for (let x = 58; x <= 60; x++) setTile(b3, 0, x, 36, bridge());
  for (let y = 31; y <= 33; y++) setTile(b3, 0, 53, y, bridge());
  for (let y = 39; y <= 41; y++) setTile(b3, 0, 53, y, bridge());

  // Winding Tunnel Central -> East Bio-Vat Chamber (around shaft 82,30)
  carveCavern(63, 34, 76, 37);
  carveCavern(74, 26, 87, 38);
  fillRect(b3, 0, 77, 32, 84, 35, abyssWater);
  setTile(b3, 0, 80, 32, bridge());
  setTile(b3, 0, 80, 33, bridge());
  setTile(b3, 0, 80, 34, bridge());
  setTile(b3, 0, 80, 35, bridge());

  // 3 Ladders UP back to B2 — Upper Sewers (z = 1)
  const upShafts: Array<[number, number]> = [
    [16, 29],
    [52, 37],
    [82, 30],
  ];
  for (const [sx, sy] of upShafts) {
    setTile(
      b3,
      0,
      sx,
      sy,
      stairsUpTile(1, 'Drain Shaft Ladder (Up to B2)', 'Slimy iron ladder climbing back up to the Upper Sewers. Press < or E.')
    );
  }

  // Surreal bioluminescent fungal & chemical lighting across B3
  lights.push(
    { x: 16, y: 29, z: 0, radius: 7.5, intensity: 0.85, color: { r: 225, g: 95, b: 255 }, flicker: true },
    { x: 31, y: 30, z: 0, radius: 6.5, intensity: 0.72, color: { r: 95, g: 245, b: 215 } },
    { x: 53, y: 36, z: 0, radius: 10.0, intensity: 0.95, color: { r: 255, g: 75, b: 185 }, flicker: true },
    { x: 46, y: 31, z: 0, radius: 6.5, intensity: 0.78, color: { r: 85, g: 245, b: 225 } },
    { x: 60, y: 41, z: 0, radius: 6.5, intensity: 0.78, color: { r: 85, g: 245, b: 225 } },
    { x: 70, y: 35, z: 0, radius: 6.0, intensity: 0.7, color: { r: 195, g: 110, b: 255 } },
    { x: 82, y: 30, z: 0, radius: 7.5, intensity: 0.85, color: { r: 95, g: 245, b: 210 } }
  );

  // Tier 2 Bizarre, Surreal Abyssal Creatures!
  entities.push(
    {
      id: 'abyss-leech-1',
      name: 'Wire-Leech Swarm',
      description: 'A writhing knot of copper-veined leeches sparking with stolen grid voltage.',
      glyph: 'w',
      fg: { r: 145, g: 205, b: 255 },
      x: 20,
      y: 28,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 32,
      maxHp: 32,
      attack: 11,
      defense: 2,
      aggroRange: 9,
      lootCryptos: 20,
    },
    {
      id: 'abyss-spore-1',
      name: 'Spore-Walker',
      description: 'A tall, faceless humanoid husk pulsing with neon-pink bioluminescent mycelium.',
      glyph: 'f',
      fg: { r: 238, g: 98, b: 255 },
      x: 33,
      y: 29,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 44,
      maxHp: 44,
      attack: 13,
      defense: 4,
      aggroRange: 9,
      lootCryptos: 28,
    },
    {
      id: 'abyss-chimera-1',
      name: 'Glass-Eyed Chimera',
      description: 'A six-limbed vat-grown abomination with mismatched surveillance lenses stitched into its skull.',
      glyph: 'C',
      fg: { r: 120, g: 255, b: 230 },
      x: 78,
      y: 29,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 54,
      maxHp: 54,
      attack: 15,
      defense: 5,
      aggroRange: 10,
      lootCryptos: 38,
    },
    {
      id: 'abyss-spore-2',
      name: 'Spore-Walker',
      description: 'A whispering fungal stalker trailing clouds of glowing magenta dust.',
      glyph: 'f',
      fg: { r: 238, g: 98, b: 255 },
      x: 68,
      y: 35,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 44,
      maxHp: 44,
      attack: 13,
      defense: 4,
      aggroRange: 9,
      lootCryptos: 28,
    },
    {
      id: 'abyss-leviathan',
      name: 'The Sump Leviathan',
      description: 'A bizarre, ancient mass of tangled fiber-optics, pale bone, and dozens of glowing crimson eyes.',
      glyph: '&',
      fg: { r: 255, g: 58, b: 168 },
      x: 54,
      y: 36,
      z: 0,
      kind: 'enemy',
      hostile: true,
      hp: 80,
      maxHp: 80,
      attack: 17,
      defense: 6,
      aggroRange: 10,
      lootCryptos: 75,
    }
  );

  items.push(
    {
      x: 56,
      y: 35,
      z: 0,
      item: {
        id: 'void-monoblade',
        name: 'Void-Edge Monoblade',
        description: 'An experimental black-chrome blade humming with abyssal resonance (+9 Attack).',
        glyph: '/',
        fg: { r: 255, g: 85, b: 215 },
        category: 'weapon',
        attackBonus: 9,
      },
    },
    {
      x: 84,
      y: 28,
      z: 0,
      item: {
        id: 'biomesh-exosuit',
        name: 'Bio-Mesh Exosuit',
        description: 'Self-sealing vat-grown armor weave recovered from the deep sump (+7 Defense).',
        glyph: '[',
        fg: { r: 110, g: 255, b: 225 },
        category: 'armor',
        defenseBonus: 7,
      },
    },
    {
      x: 13,
      y: 27,
      z: 0,
      item: {
        id: 'abyss-nano-heal',
        name: 'Abyssal Nano-Vial',
        description: 'Glowing bio-luminescent restorative serum (+60 HP).',
        glyph: '!',
        fg: { r: 120, g: 255, b: 235 },
        category: 'consumable',
        healHp: 60,
      },
    }
  );

  return b3[0];
}

export function createWorld(): WorldData {
  // Build surface & upper floors (0..3), then prepend B3 (z=0), B2 (z=1), B1 Metro (z=2) and shift surface z += 3!
  const tiles: Tile[][][] = [];
    for (let z = 0; z < 4; z++) {
      const level: Tile[][] = [];
      for (let y = 0; y < WORLD_HEIGHT; y++) {
        const row: Tile[] = [];
        for (let x = 0; x < WORLD_WIDTH; x++) {
          if (z === 0) {
            const isMainAve = x >= 22 && x <= 33;
            const isCrossStreet = y >= 33 && y <= 41;
            if (isMainAve || isCrossStreet) {
              row.push(roadTileAt(x, y));
            } else {
              row.push(sidewalkTile());
            }
          } else {
            row.push(emptyTile());
          }
        }
        level.push(row);
      }
      tiles.push(level);
    }

    const lights: LightSource[] = [];

    // Streetlamps along Main Avenue (avoiding intersection y=32..42)
    const aveLampYs = [6, 16, 27, 46, 57];
    for (const ly of aveLampYs) {
      for (const lx of [21, 34]) {
        setTile(tiles, 0, lx, ly, streetlampTile());
        lights.push({
          x: lx,
          y: ly,
          z: 0,
          radius: 8.5,
          intensity: 1.0,
          color: { r: 255, g: 248, b: 205 },
        });
      }
    }

    // Streetlamps along East-West Cross-Street (avoiding intersection x=20..35)
    const crossLampXs = [7, 17, 43, 57, 71, 86, 100];
    for (const lx of crossLampXs) {
      for (const ly of [32, 42]) {
        setTile(tiles, 0, lx, ly, streetlampTile());
        lights.push({
          x: lx,
          y: ly,
          z: 0,
          radius: 8.0,
          intensity: 0.95,
          color: { r: 255, g: 244, b: 198 },
        });
      }
    }

    // Build all districts & multi-story structures
    buildHotelGroundFloor(tiles, lights);
    buildCapsuleFloor(tiles, lights, 1, true, true);
    buildCapsuleFloor(tiles, lights, 2, true, true);
    buildHotelRoof(tiles, lights);
    buildWestAnnex(tiles, lights);
    buildNorthEastSprawl(tiles, lights);
    buildSouthWestBazaar(tiles, lights);
    buildSouthEastSprawl(tiles, lights);

    const districts: DistrictZone[] = [
      { name: 'Capsule Hotel', x1: 8, y1: 7, x2: 18, y2: 28 },
      { name: 'West Service Alley', x1: 0, y1: 5, x2: 7, y2: 31 },
      { name: 'Neon Avenue', x1: 20, y1: 0, x2: 35, y2: 63 },
      { name: 'Cross-Street Overpass', x1: 0, y1: 32, x2: 107, y2: 42 },
      { name: 'Noodle & Ripperdoc Alleys', x1: 36, y1: 0, x2: 69, y2: 31 },
      { name: 'Kowloon Megablock', x1: 70, y1: 0, x2: 107, y2: 31 },
      { name: 'Night-Market Bazaar', x1: 0, y1: 43, x2: 20, y2: 63 },
      { name: 'South Sprawl & Garage', x1: 36, y1: 43, x2: 107, y2: 63 },
    ];

    const entities: Entity[] = [
      {
        id: 'player',
        name: 'You (@)',
        description: 'A drifter waking up in a sterile capsule hotel with 5 Cryptos to your name.',
        glyph: '@',
        fg: { r: 255, g: 224, b: 64 },
        x: 13,
        y: 22,
        z: 1,
        kind: 'player',
      },
      {
        id: 'receptionist',
        name: 'Hotel Receptionist',
        description: 'A tired night-shift clerk behind acrylic glass, eyes glowing from a neural HUD.',
        glyph: 'h',
        fg: { r: 72, g: 132, b: 255 },
        x: 10,
        y: 13,
        z: 0,
        kind: 'receptionist',
        homeX: 10,
        homeY: 13,
        dialogue: [
          'Receptionist: "Checkout is at 08:00. Another night costs 5 Cryptos."',
          'Receptionist: "2nd floor has a skybridge straight across the avenue to the Ripperdoc."',
          'Receptionist: "Back alleys east of the street are packed tight — watch your wallet."',
        ],
      },
      {
        id: 'ripperdoc',
        name: 'Ripperdoc Vance',
        description: 'A chrome-handed street surgeon calibrating an optical implant.',
        glyph: 'd',
        fg: { r: 90, g: 245, b: 255 },
        x: 45,
        y: 16,
        z: 1,
        kind: 'guest',
        dialogue: [
          'Ripperdoc: "Need new optics? Come back when you have more than 5 Cryptos."',
          'Ripperdoc: "You can cut upstairs to the skybridge if you want to skip the street."',
        ],
      },
      {
        id: 'noodle-cook',
        name: 'Ramen Chef',
        description: 'Stirring boiling synth-broth beneath a buzzing amber neon sign.',
        glyph: 'n',
        fg: { r: 255, g: 185, b: 70 },
        x: 41,
        y: 2,
        z: 0,
        kind: 'guest',
        dialogue: ['Ramen Chef: "Hot noodles! Best broth in Sector 4, only 2 Cryptos!"'],
      },
      {
        id: 'citizen-1',
        name: 'Street Citizen',
        description: 'A rain-coated commuter hurrying beneath the sodium streetlamps.',
        glyph: 'c',
        fg: { r: 84, g: 235, b: 72 },
        x: 6,
        y: 11,
        z: 0,
        kind: 'citizen',
        aiTimer: 0.4,
      },
      {
        id: 'citizen-2',
        name: 'Street Citizen',
        description: 'A night-shift worker checking a holo-wristband.',
        glyph: 'c',
        fg: { r: 84, g: 235, b: 72 },
        x: 19,
        y: 26,
        z: 0,
        kind: 'citizen',
        aiTimer: 0.9,
      },
      {
        id: 'citizen-3',
        name: 'Alley Courier',
        description: 'A nimble data-courier weaving through the cramped back-alleys.',
        glyph: 'c',
        fg: { r: 84, g: 235, b: 72 },
        x: 52,
        y: 16,
        z: 0,
        kind: 'citizen',
        aiTimer: 0.5,
      },
      {
        id: 'citizen-4',
        name: 'Bazaar Shopper',
        description: 'Haggling over secondhand cyberdecks in the night market.',
        glyph: 'c',
        fg: { r: 84, g: 235, b: 72 },
        x: 9,
        y: 49,
        z: 0,
        kind: 'citizen',
        aiTimer: 0.8,
      },
      {
        id: 'citizen-5',
        name: 'Megablock Resident',
        description: 'Smoking beneath the flickering courtyard lamp.',
        glyph: 'c',
        fg: { r: 100, g: 225, b: 145 },
        x: 87,
        y: 17,
        z: 0,
        kind: 'citizen',
        aiTimer: 1.1,
      },
      {
        id: 'drone-1',
        name: 'Traffic Drone',
        description: 'A hovering municipal sensor drone monitoring street traffic.',
        glyph: '◄',
        fg: { r: 235, g: 242, b: 248 },
        x: 36,
        y: 21,
        z: 0,
        kind: 'drone',
        aiTimer: 0.7,
      },
      {
        id: 'guest-2f',
        name: 'Sleepless Guest',
        description: 'A fellow capsule tenant pacing the 2nd floor corridor.',
        glyph: 'c',
        fg: { r: 100, g: 215, b: 195 },
        x: 13,
        y: 16,
        z: 2,
        kind: 'guest',
        aiTimer: 1.2,
      },
      // Hostile Cyberpunk Enemies
      {
        id: 'punk-annex-1f',
        name: 'Street Punk',
        description: 'A twitchy alley mugger clutching a rusty switchblade.',
        glyph: 'p',
        fg: { r: 255, g: 122, b: 68 },
        x: 3,
        y: 11,
        z: 1,
        kind: 'enemy',
        hostile: true,
        hp: 22,
        maxHp: 22,
        attack: 7,
        defense: 1,
        aggroRange: 9,
        lootCryptos: 8,
      },
      {
        id: 'punk-alley-w',
        name: 'Street Punk',
        description: 'A neon-mohawked scavenger prowling the narrow service alley.',
        glyph: 'p',
        fg: { r: 255, g: 122, b: 68 },
        x: 6,
        y: 22,
        z: 0,
        kind: 'enemy',
        hostile: true,
        hp: 22,
        maxHp: 22,
        attack: 7,
        defense: 1,
        aggroRange: 8,
        lootCryptos: 8,
      },
      {
        id: 'punk-alley-e',
        name: 'Street Punk',
        description: 'A back-alley pickpocket waiting in the shadows.',
        glyph: 'p',
        fg: { r: 255, g: 122, b: 68 },
        x: 52,
        y: 15,
        z: 0,
        kind: 'enemy',
        hostile: true,
        hp: 24,
        maxHp: 24,
        attack: 8,
        defense: 1,
        aggroRange: 8,
        lootCryptos: 10,
      },
      {
        id: 'ganger-arcade',
        name: 'Chrome Ganger',
        description: 'A heavily augmented syndicate enforcer with glowing red optics.',
        glyph: 'g',
        fg: { r: 255, g: 68, b: 78 },
        x: 61,
        y: 16,
        z: 0,
        kind: 'enemy',
        hostile: true,
        hp: 34,
        maxHp: 34,
        attack: 10,
        defense: 3,
        aggroRange: 9,
        lootCryptos: 15,
      },
      {
        id: 'ganger-bazaar',
        name: 'Chrome Ganger',
        description: 'A black-market muscle extorting night-market stallholders.',
        glyph: 'g',
        fg: { r: 255, g: 68, b: 78 },
        x: 10,
        y: 50,
        z: 0,
        kind: 'enemy',
        hostile: true,
        hp: 34,
        maxHp: 34,
        attack: 10,
        defense: 3,
        aggroRange: 9,
        lootCryptos: 15,
      },
      {
        id: 'drone-roof',
        name: 'Rogue Security Drone',
        description: 'A glitching corporate turret drone guarding the hotel rooftop.',
        glyph: 'D',
        fg: { r: 255, g: 64, b: 148 },
        x: 13,
        y: 19,
        z: 3,
        kind: 'enemy',
        hostile: true,
        hp: 28,
        maxHp: 28,
        attack: 9,
        defense: 4,
        aggroRange: 10,
        lootCryptos: 20,
      },
      {
        id: 'drone-skybridge',
        name: 'Rogue Security Drone',
        description: 'A malfunctioning patrol drone sparking near the 2F skybridge.',
        glyph: 'D',
        fg: { r: 255, g: 64, b: 148 },
        x: 39,
        y: 13,
        z: 2,
        kind: 'enemy',
        hostile: true,
        hp: 28,
        maxHp: 28,
        attack: 9,
        defense: 4,
        aggroRange: 10,
        lootCryptos: 20,
      },
      {
        id: 'ganger-kowloon',
        name: 'Chrome Ganger',
        description: 'A triad enforcer patrolling the damp Kowloon courtyard.',
        glyph: 'g',
        fg: { r: 255, g: 68, b: 78 },
        x: 86,
        y: 14,
        z: 0,
        kind: 'enemy',
        hostile: true,
        hp: 36,
        maxHp: 36,
        attack: 11,
        defense: 3,
        aggroRange: 9,
        lootCryptos: 18,
      },
      {
        id: 'psycho-kowloon',
        name: 'Cyber-Psycho',
        description: 'An overclocked chrome nightmare twitching with unstable combat implants.',
        glyph: 'X',
        fg: { r: 255, g: 38, b: 86 },
        x: 75,
        y: 16,
        z: 1,
        kind: 'enemy',
        hostile: true,
        hp: 55,
        maxHp: 55,
        attack: 14,
        defense: 5,
        aggroRange: 11,
        lootCryptos: 40,
      },
    ];

    // Vehicles: Autonomous Taxi, Corp-Cruiser (flashing siren), Heavy Cargo Truck, and Cyber-Bikes
    const vehicles: Vehicle[] = [
      {
        id: 'taxi-n1',
        kind: 'taxi',
        name: 'Kuroda Autonomous Taxi',
        description: 'A yellow-trimmed autonomous cab gliding north along wet asphalt.',
        x: 24,
        y: 23,
        z: 0,
        width: 3,
        height: 5,
        dx: 0,
        dy: -1,
        speed: 3.2,
        bodyColor: { r: 225, g: 215, b: 145 },
        chassisBg: { r: 42, g: 40, b: 28 },
        glassColor: { r: 120, g: 168, b: 195 },
        trimColor: { r: 255, g: 218, b: 58 },
      },
      {
        id: 'cruiser-s1',
        kind: 'cruiser',
        name: 'NCPD Corp-Cruiser',
        description: 'An armored interceptor patrolling southbound with flashing red and blue sirens.',
        x: 29,
        y: 5,
        z: 0,
        width: 3,
        height: 5,
        dx: 0,
        dy: 1,
        speed: 3.5,
        bodyColor: { r: 175, g: 195, b: 220 },
        chassisBg: { r: 24, g: 30, b: 48 },
        glassColor: { r: 95, g: 140, b: 185 },
        trimColor: { r: 255, g: 64, b: 78 },
      },
      {
        id: 'bike-n2',
        kind: 'bike',
        name: 'Kusanagi Cyber-Bike',
        description: 'A razor-thin neon streetbike weaving north at high speed.',
        x: 25,
        y: 52,
        z: 0,
        width: 1,
        height: 3,
        dx: 0,
        dy: -1,
        speed: 6.2,
        bodyColor: { r: 255, g: 76, b: 205 },
        chassisBg: { r: 48, g: 18, b: 42 },
        glassColor: { r: 140, g: 245, b: 255 },
        trimColor: { r: 255, g: 110, b: 220 },
      },
      {
        id: 'truck-w1',
        kind: 'truck',
        name: 'Arasaka Heavy Hauler',
        description: 'A massive armored freight truck rumbling west across the sprawl.',
        x: 74,
        y: 34,
        z: 0,
        width: 7,
        height: 3,
        dx: -1,
        dy: 0,
        speed: 2.3,
        bodyColor: { r: 185, g: 192, b: 202 },
        chassisBg: { r: 34, g: 38, b: 46 },
        glassColor: { r: 115, g: 165, b: 190 },
        trimColor: { r: 240, g: 175, b: 68 },
      },
      {
        id: 'bike-e1',
        kind: 'bike',
        name: 'Akira Lightcycle',
        description: 'A blazing cyan cyber-bike tearing eastbound down the cross-street.',
        x: 8,
        y: 39,
        z: 0,
        width: 3,
        height: 1,
        dx: 1,
        dy: 0,
        speed: 6.8,
        bodyColor: { r: 72, g: 240, b: 255 },
        chassisBg: { r: 16, g: 44, b: 54 },
        glassColor: { r: 180, g: 250, b: 255 },
        trimColor: { r: 72, g: 240, b: 255 },
      },
    ];

    const items: WorldItem[] = [
      {
        x: 11,
        y: 22,
        z: 1,
        item: {
          id: 'credchip-start',
          name: 'Credchip (10 Cryptos)',
          description: 'A scratched plastic credstick left on your capsule bunk. Worth 10 Cryptos.',
          glyph: '$',
          fg: { r: 255, g: 220, b: 64 },
          category: 'currency',
          cryptoValue: 10,
        },
      },
      {
        x: 13,
        y: 20,
        z: 1,
        item: {
          id: 'neon-trenchcoat',
          name: 'Neon Trenchcoat',
          description: 'Rainproof synthetic trenchcoat with light kevlar lining (+2 Defense).',
          glyph: '[',
          fg: { r: 195, g: 130, b: 255 },
          category: 'armor',
          defenseBonus: 2,
        },
      },
      {
        x: 15,
        y: 10,
        z: 1,
        item: {
          id: 'synth-stim-1f',
          name: 'Synth-Stim',
          description: 'Disposable auto-injector of street adrenaline (+25 HP).',
          glyph: '!',
          fg: { r: 88, g: 245, b: 120 },
          category: 'consumable',
          healHp: 25,
        },
      },
      {
        x: 15,
        y: 24,
        z: 0,
        item: {
          id: 'shock-baton',
          name: 'Shock Baton',
          description: 'Compact stun baton humming with static charge (+3 Attack).',
          glyph: '/',
          fg: { r: 92, g: 225, b: 255 },
          category: 'weapon',
          attackBonus: 3,
        },
      },
      {
        x: 11,
        y: 24,
        z: 3,
        item: {
          id: 'monowire-blade',
          name: 'Monowire Blade',
          description: 'Razor-sharp corporate prototype blade hidden on the rooftop (+5 Attack).',
          glyph: '/',
          fg: { r: 255, g: 95, b: 205 },
          category: 'weapon',
          attackBonus: 5,
        },
      },
      {
        x: 44,
        y: 4,
        z: 0,
        item: {
          id: 'ramen-bowl',
          name: 'Hot Ramen Bowl',
          description: 'Steaming synthetic miso noodles with chili oil (+30 HP).',
          glyph: '%',
          fg: { r: 255, g: 175, b: 68 },
          category: 'consumable',
          healHp: 30,
        },
      },
      {
        x: 47,
        y: 18,
        z: 1,
        item: {
          id: 'subdermal-kevlar',
          name: 'Subdermal Kevlar',
          description: 'Military-grade ballistic weave vest (+4 Defense).',
          glyph: '[',
          fg: { r: 110, g: 185, b: 255 },
          category: 'armor',
          defenseBonus: 4,
        },
      },
      {
        x: 41,
        y: 16,
        z: 1,
        item: {
          id: 'med-injector',
          name: 'Med-Injector',
          description: 'Clinical-grade trauma nano-gel injector (+45 HP).',
          glyph: '!',
          fg: { r: 80, g: 255, b: 175 },
          category: 'consumable',
          healHp: 45,
        },
      },
      {
        x: 62,
        y: 12,
        z: 0,
        item: {
          id: 'credchip-arcade',
          name: 'Encrypted Credchip (25 Cryptos)',
          description: 'A high-limit arcade payout chip worth 25 Cryptos.',
          glyph: '$',
          fg: { r: 255, g: 220, b: 64 },
          category: 'currency',
          cryptoValue: 25,
        },
      },
      {
        x: 89,
        y: 14,
        z: 0,
        item: {
          id: 'corp-shard',
          name: 'Corp Data Shard',
          description: 'An encrypted Arasaka memory shard humming faintly in the courtyard.',
          glyph: '?',
          fg: { r: 95, g: 235, b: 255 },
          category: 'keycard',
        },
      },
      {
        x: 9,
        y: 48,
        z: 0,
        item: {
          id: 'bazaar-stim',
          name: 'Street Stimpack',
          description: 'Unlabeled night-market booster vial (+35 HP).',
          glyph: '!',
          fg: { r: 88, g: 245, b: 120 },
          category: 'consumable',
          healHp: 35,
        },
      },
    ];

    // Place 5 Street Manhole Covers (Kanaldeckel) on GF (currently tiles[0] before +3 shift)
    // Each leads straight down to B2 — Upper Sewers (z = 1)!
    const streetManholes: Array<[number, number]> = [
      [7, 20],  // West Service Alley behind Capsule Hotel
      [52, 22], // Ripperdoc / Arcade Back-Alley
      [15, 49], // Night-Market Bazaar
      [58, 51], // South Sprawl Alley
      [89, 17], // Kowloon Inner Courtyard
    ];
    for (const [mx, my] of streetManholes) {
      setTile(tiles, 0, mx, my, manholeTile(1));
    }

    // Shift all surface/upper-floor coordinates up by +3 so:
    // z=0: B3 Abyssal Sump, z=1: B2 Upper Sewers, z=2: B1 Metro, z=3: GF Street, z=4: 1F, z=5: 2F, z=6: 3F Roof
    for (const l of lights) l.z += 3;
    for (const e of entities) e.z += 3;
    for (const v of vehicles) v.z += 3;
    for (const it of items) it.z += 3;

    // Build B1 Metro (authored at z=0 -> shift to z=2)
    const b1Lights: LightSource[] = [];
    const b1Entities: Entity[] = [];
    const b1Vehicles: Vehicle[] = [];
    const b1Items: WorldItem[] = [];
    const b1Tiles = buildSubwayStation(b1Lights, b1Entities, b1Vehicles, b1Items);
    for (const l of b1Lights) l.z = 2;
    for (const e of b1Entities) e.z = 2;
    for (const v of b1Vehicles) v.z = 2;
    for (const it of b1Items) it.z = 2;
    lights.push(...b1Lights);
    entities.push(...b1Entities);
    vehicles.push(...b1Vehicles);
    items.push(...b1Items);

    // Build B2 Upper Sewers (z=1) and B3 Abyssal Sump (z=0)
    const b2Tiles = buildUpperSewers(lights, entities, items);
    const b3Tiles = buildAbyssalSump(lights, entities, items);

    tiles.unshift(b3Tiles, b2Tiles, b1Tiles);

    return {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      levels: WORLD_LEVELS,
      levelNames: [
        'B3 — Abyssal Sump',
        'B2 — Upper Sewers',
        'B1 — Undercity Metro',
        'GF — Street & Alleys',
        '1F — Upper Walkways',
        '2F — Skybridge Level',
        '3F — Megacity Roofs',
      ],
      districts,
      tiles,
      lights,
      entities,
      vehicles,
      items,
    };
  }
