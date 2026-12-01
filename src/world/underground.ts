import { spawnItem } from '../data/items';
import { spawnNpc } from '../data/npcs';
import { Entity, LightSource, RGB, Tile, Vehicle, WorldItem } from '../types';
import {
  B2_Z,
  B3_Z,
  B4_Z,
  bedTile,
  C_NEON_CYAN,
  counterTile,
  doorTile,
  drawBoxWalls,
  fillRect,
  floorTile,
  GROUND_Z,
  landingTile,
  makeTile,
  placeNeonHorizontal,
  setTile,
  stairsDownTile,
  stairsUpTile,
  terminalTile,
  wallTile,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './tiles';

/**
 * B1 — Undercity Metro Station (z = 2):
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

/**
 * B2 — Upper Sewers (z = 1):
 * Connected to 5 street manholes (O) on GF and 3 deep drain shafts down to B3.
 */
export function buildUpperSewers(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[]
): Tile[][] {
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

  const b2: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => rockTile())),
  ];

  const carveRect = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1 - 1; y <= y2 + 1; y++) {
      for (let x = x1 - 1; x <= x2 + 1; x++) {
        if (b2[0][y]?.[x]?.kind === 'wall' && b2[0][y][x].glyph === ' ') {
          setTile(b2, 0, x, y, sewerWall());
        }
      }
    }
    fillRect(b2, 0, x1, y1, x2, y2, walkway);
  };

  carveRect(6, 32, 92, 36);
  for (let x = 7; x <= 91; x++) setTile(b2, 0, x, 34, canalWater());
  for (const bx of [10, 24, 38, 52, 66, 82, 89]) setTile(b2, 0, bx, 34, catwalk());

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

  // 5 Manhole Ladders UP to GF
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
    lights.push({ x: mx, y: my, z: zLevel, radius: 5.5, intensity: 0.72, color: { r: 165, g: 215, b: 185 } });
  }

  // 3 Deep Drainage Shafts DOWN to B3 (B3_Z)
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
      stairsDownTile(B3_Z, 'Abyssal Drain Shaft (Down to B3)', 'A dark, echoing shaft descending into the deep bio-luminous sump. Press > or E.')
    );
    lights.push({ x: sx, y: sy, z: zLevel, radius: 5.5, intensity: 0.75, color: { r: 115, g: 245, b: 180 }, flicker: true });
  }

  for (const lx of [22, 36, 68, 80]) {
    lights.push({ x: lx, y: 32, z: zLevel, radius: 6.5, intensity: 0.68, color: { r: 155, g: 225, b: 150 }, flicker: lx === 36 });
  }

  // Tier 1 Sewer Creatures via central NPC catalog
  entities.push(
    spawnNpc('chrome_rat', 8, 26, zLevel),
    spawnNpc('chrome_rat', 52, 26, zLevel),
    spawnNpc('toxic_slime', 28, 33, zLevel),
    spawnNpc('toxic_slime', 15, 42, zLevel),
    spawnNpc('sewer_scavenger', 49, 31, zLevel),
    spawnNpc('bloat_gator', 72, 35, zLevel),
    spawnNpc('bloat_gator', 84, 33, zLevel)
  );

  items.push(
    spawnItem('antitox_stim', 18, 28, zLevel),
    spawnItem('pipe_wrench', 80, 35, zLevel)
  );

  return b2[0];
}

/**
 * B3 — Abyssal Sump (z = 0):
 * Deepest bioluminescent caverns populated by surreal, bizarre bio-cybernetic horrors.
 */
export function buildAbyssalSump(
  zLevel: number,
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

  // West Spore Cavern
  carveCavern(11, 25, 23, 35);
  fillRect(b3, 0, 14, 31, 20, 33, abyssWater);
  for (let y = 31; y <= 33; y++) setTile(b3, 0, 17, y, bridge());

  // Winding West -> Central Tunnel
  carveCavern(23, 28, 38, 31);
  carveCavern(36, 30, 44, 39);

  // Central Abyssal Sanctum with Island
  carveCavern(43, 28, 63, 44);
  fillRect(b3, 0, 46, 31, 60, 41, abyssWater);
  fillRect(b3, 0, 49, 34, 57, 38, sumpFloor);
  for (let x = 46; x <= 48; x++) setTile(b3, 0, x, 36, bridge());
  for (let x = 58; x <= 60; x++) setTile(b3, 0, x, 36, bridge());
  for (let y = 31; y <= 33; y++) setTile(b3, 0, 53, y, bridge());
  for (let y = 39; y <= 41; y++) setTile(b3, 0, 53, y, bridge());

  // Central -> East Bio-Vat Chamber
  carveCavern(63, 34, 76, 37);
  carveCavern(74, 26, 87, 38);
  fillRect(b3, 0, 77, 32, 84, 35, abyssWater);
  for (let y = 32; y <= 35; y++) setTile(b3, 0, 80, y, bridge());

  // 3 Ladders UP to B2 (B2_Z)
  for (const [sx, sy] of [
    [16, 29],
    [52, 37],
    [82, 30],
  ]) {
    setTile(
      b3,
      0,
      sx,
      sy,
      stairsUpTile(B2_Z, 'Drain Shaft Ladder (Up to B2)', 'Slimy iron ladder climbing back up to the Upper Sewers. Press < or E.')
    );
  }

  // 2 Deep Bio-Reactor Shafts DOWN to B4 — Bio-Reactor Trenches (B4_Z)
  for (const [bx, by] of [
    [50, 36],
    [83, 36],
  ]) {
    setTile(
      b3,
      0,
      bx,
      by,
      stairsDownTile(B4_Z, 'Bio-Reactor Trench Shaft (Down to B4)', 'A radiation-marked vertical chute dropping into the deepest corporate bio-reactor trenches. Press > or E.')
    );
    lights.push({ x: bx, y: by, z: zLevel, radius: 5.0, intensity: 0.8, color: { r: 255, g: 165, b: 65 }, flicker: true });
  }

  lights.push(
    { x: 16, y: 29, z: zLevel, radius: 7.5, intensity: 0.85, color: { r: 225, g: 95, b: 255 }, flicker: true },
    { x: 31, y: 30, z: zLevel, radius: 6.5, intensity: 0.72, color: { r: 95, g: 245, b: 215 } },
    { x: 53, y: 36, z: zLevel, radius: 10.0, intensity: 0.95, color: { r: 255, g: 75, b: 185 }, flicker: true },
    { x: 46, y: 31, z: zLevel, radius: 6.5, intensity: 0.78, color: { r: 85, g: 245, b: 225 } },
    { x: 60, y: 41, z: zLevel, radius: 6.5, intensity: 0.78, color: { r: 85, g: 245, b: 225 } },
    { x: 70, y: 35, z: zLevel, radius: 6.0, intensity: 0.7, color: { r: 195, g: 110, b: 255 } },
    { x: 82, y: 30, z: zLevel, radius: 7.5, intensity: 0.85, color: { r: 95, g: 245, b: 210 } }
  );

  // Tier 2 Bizarre Abyssal Creatures via central NPC catalog
  entities.push(
    spawnNpc('wire_leech', 20, 28, zLevel),
    spawnNpc('spore_walker', 33, 29, zLevel),
    spawnNpc('glass_chimera', 78, 29, zLevel),
    spawnNpc('spore_walker', 68, 35, zLevel),
    spawnNpc('sump_leviathan', 54, 36, zLevel)
  );

  items.push(
    spawnItem('void_monoblade', 56, 35, zLevel),
    spawnItem('biomesh_exosuit', 84, 28, zLevel),
    spawnItem('abyss_nano_vial', 13, 27, zLevel)
  );

  return b3[0];
}

/**
 * B4 — Bio-Reactor Trenches (z = 0):
 * The deepest, surreal corporate bio-waste trenches far beneath the Abyssal Sump.
 * Glowing plasma coolant canals, leaking cryo-vats, and ultra-rare apex sashimi horrors!
 */
export function buildBioReactorTrenches(
  zLevel: number,
  lights: LightSource[],
  entities: Entity[],
  items: WorldItem[]
): Tile[][] {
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

  const b4: Tile[][][] = [
    Array.from({ length: WORLD_HEIGHT }, () => Array.from({ length: WORLD_WIDTH }, () => voidBedrock())),
  ];

  const carveChamber = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1 - 1; y <= y2 + 1; y++) {
      for (let x = x1 - 1; x <= x2 + 1; x++) {
        if (b4[0][y]?.[x]?.kind === 'wall' && b4[0][y][x].glyph === ' ') {
          setTile(b4, 0, x, y, reactorWall());
        }
      }
    }
    fillRect(b4, 0, x1, y1, x2, y2, trenchFloor);
  };

  // West Coolant Landing (around shaft 50,36)
  carveChamber(44, 30, 56, 42);
  fillRect(b4, 0, 46, 32, 54, 34, plasmaCoolant);
  setTile(b4, 0, 50, 32, plasmaBridge());
  setTile(b4, 0, 50, 33, plasmaBridge());
  setTile(b4, 0, 50, 34, plasmaBridge());

  // Central Bio-Reactor Core Vault (x = 58..75, y = 26..44) with luminous coolant moat & central core dais!
  carveChamber(56, 34, 59, 38);
  carveChamber(58, 26, 75, 44);
  fillRect(b4, 0, 61, 29, 72, 41, plasmaCoolant);
  fillRect(b4, 0, 64, 32, 69, 38, trenchFloor);
  // 4 Catwalks into the Core Vault
  for (let x = 61; x <= 63; x++) setTile(b4, 0, x, 35, plasmaBridge());
  for (let x = 70; x <= 72; x++) setTile(b4, 0, x, 35, plasmaBridge());
  for (let y = 29; y <= 31; y++) setTile(b4, 0, 66, y, plasmaBridge());
  for (let y = 39; y <= 41; y++) setTile(b4, 0, 66, y, plasmaBridge());

  // East Cryo-Vat Chamber (around shaft 83,36)
  carveChamber(75, 34, 78, 38);
  carveChamber(78, 29, 89, 42);
  fillRect(b4, 0, 80, 31, 87, 33, plasmaCoolant);
  setTile(b4, 0, 83, 31, plasmaBridge());
  setTile(b4, 0, 83, 32, plasmaBridge());
  setTile(b4, 0, 83, 33, plasmaBridge());

  // Ancient leaking corporate Bio-Vat Terminals
  setTile(b4, 0, 45, 31, terminalTile('Bio-Vat Console', 'Displays ruptured containment logs from 2079.'));
  setTile(b4, 0, 60, 27, terminalTile('Core Telemetry', 'Warning: Unclassified apex biomass detected in Vault.'));
  setTile(b4, 0, 88, 30, terminalTile('Cryo Regulator', 'Maintaining sub-zero coolant pressure in Trench 4.'));

  // 2 Ascent Ladders UP back to B3 — Abyssal Sump (B3_Z)
  for (const [bx, by] of [
    [50, 36],
    [83, 36],
  ]) {
    setTile(
      b4,
      0,
      bx,
      by,
      stairsUpTile(B3_Z, 'Bio-Reactor Shaft Ladder (Up to B3)', 'Reinforced ladder climbing back up to the Abyssal Sump. Press < or E.')
    );
  }

  // Intense plasma-cyan, crimson, and golden reactor lighting
  lights.push(
    { x: 50, y: 36, z: zLevel, radius: 8.0, intensity: 0.9, color: { r: 95, g: 225, b: 255 } },
    { x: 66, y: 35, z: zLevel, radius: 11.0, intensity: 1.05, color: { r: 255, g: 195, b: 85 }, flicker: true },
    { x: 61, y: 29, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 255, g: 75, b: 125 } },
    { x: 72, y: 41, z: zLevel, radius: 7.0, intensity: 0.82, color: { r: 95, g: 225, b: 255 } },
    { x: 83, y: 36, z: zLevel, radius: 8.0, intensity: 0.9, color: { r: 195, g: 145, b: 255 }, flicker: true }
  );

  // Ultra-Rare B4 Apex Abominations
  entities.push(
    spawnNpc('plasma_nautilus', 48, 39, zLevel),
    spawnNpc('cryo_seraph', 81, 39, zLevel),
    spawnNpc('null_hydra', 66, 28, zLevel),
    spawnNpc('plasma_nautilus', 73, 36, zLevel),
    spawnNpc('abyssal_sovereign', 67, 35, zLevel)
  );

  // Legendary B4 Loot
  items.push(
    spawnItem('singularity_scalpel', 68, 34, zLevel),
    spawnItem('reactor_aegis', 65, 37, zLevel),
    spawnItem('abyss_nano_vial', 46, 40, zLevel),
    spawnItem('abyss_nano_vial', 87, 40, zLevel)
  );

  return b4[0];
}
