import { spawnCredchip, spawnItem } from '../data/items';
import { spawnNpc } from '../data/npcs';
import { DistrictZone, Entity, LightSource, RGB, Tile, Vehicle, WorldItem } from '../types';
import {
  alleyTile,
  B2_Z,
  bedTile,
  buildSkybridgeHorizontal,
  buildSkybridgeVertical,
  C_NEON_AMBER,
  C_NEON_CYAN,
  C_NEON_MAGENTA,
  carpetTile,
  counterTile,
  doorTile,
  drawBoxWalls,
  emptyTile,
  fillRect,
  floorTile,
  hatchTile,
  hvacTile,
  landingTile,
  makeTile,
  manholeTile,
  placeNeonHorizontal,
  placeNeonVertical,
  railingTile,
  roadTileAt,
  setTile,
  sidewalkTile,
  stairsDownTile,
  stairsUpTile,
  streetlampTile,
  terminalTile,
  wallTile,
  windowTile,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './tiles';

export const SURFACE_DISTRICTS: DistrictZone[] = [
  { name: 'Capsule Hotel', x1: 8, y1: 7, x2: 18, y2: 28 },
  { name: 'West Service Alley', x1: 0, y1: 5, x2: 7, y2: 31 },
  { name: 'Neon Avenue', x1: 20, y1: 0, x2: 35, y2: 63 },
  { name: 'Cross-Street Overpass', x1: 0, y1: 32, x2: 107, y2: 42 },
  { name: 'Noodle & Ripperdoc Alleys', x1: 36, y1: 0, x2: 69, y2: 31 },
  { name: 'Kowloon Megablock', x1: 70, y1: 0, x2: 107, y2: 31 },
  { name: 'Night-Market Bazaar', x1: 0, y1: 43, x2: 20, y2: 63 },
  { name: 'South Sprawl & Garage', x1: 36, y1: 43, x2: 107, y2: 63 },
];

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
  setTile(tiles, z, hx2, 9, windowTile('║'));
  setTile(tiles, z, hx2, 10, windowTile('║'));
  setTile(tiles, z, hx2, 12, windowTile('║'));
  setTile(tiles, z, 13, hy2, windowTile('═'));

  if (z === 1) {
    setTile(tiles, z, hx1, 11, doorTile(false));
    setTile(tiles, z, hx2, 11, doorTile(false));
  } else if (z === 2) {
    setTile(tiles, z, hx2, 11, doorTile(false));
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

    const isPlayerPod = z === 1 && i === 4;
    if (isPlayerPod) {
      setTile(
        tiles,
        z,
        hx1 + 1,
        rowY,
        makeTile(
          'stash',
          '▣',
          C_NEON_CYAN,
          false,
          false,
          'Pod 1F-05 Weapon Stash',
          'Keycard-locked titanium locker for storing weapons. Bump to open.',
          true
        )
      );
      setTile(
        tiles,
        z,
        hx1 + 2,
        rowY,
        bedTile(
          'Pod 1F-05 Sleeping Pad',
          'Your personal capsule bed. Stand here and press E (with Capsule Keycard) to sleep, heal to full HP, and respawn the undercity.'
        )
      );
    } else {
      setTile(tiles, z, hx1 + 1, rowY, bedTile());
      setTile(tiles, z, hx1 + 2, rowY, bedTile());
    }
    setTile(tiles, z, hx1 + 3, rowY, floorTile(true, 'Capsule Interior', 'Barely enough room to sit upright.'));
    setTile(tiles, z, hx1 + 4, rowY, hatchTile(isPlayerPod));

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

  setTile(tiles, 0, hx2, 11, windowTile('║'));
  setTile(tiles, 0, hx2, 12, windowTile('║'));
  setTile(tiles, 0, hx2, 13, doorTile(false));
  setTile(tiles, 0, hx2, 14, doorTile(false));
  setTile(tiles, 0, hx2, 15, windowTile('║'));
  setTile(tiles, 0, hx2, 16, windowTile('║'));
  setTile(tiles, 0, hx1, 24, doorTile(false));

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

function buildWestAnnex(tiles: Tile[][][], lights: LightSource[]): void {
  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 1, 8, 4, 28, () => floorTile(true, 'Annex Tenement Floor', 'Peeling linoleum in a cramped side-alley block.'));
    drawBoxWalls(tiles, z, 0, 7, 5, 29, true, true);

    for (let x = 1; x <= 4; x++) {
      setTile(tiles, z, x, 15, wallTile('─', true));
      setTile(tiles, z, x, 22, wallTile('─', true));
    }
    setTile(tiles, z, 3, 15, doorTile(false));
    setTile(tiles, z, 2, 22, doorTile(false));

    setTile(tiles, z, 1, 10, bedTile('Fold-Out Bunk', 'A narrow steel bunk bolted to the wall.'));
    setTile(tiles, z, 1, 18, bedTile('Fold-Out Bunk', 'A narrow steel bunk bolted to the wall.'));
    setTile(tiles, z, 1, 25, terminalTile('Old Deck', 'A dusty cyberdeck rigged to steal building power.'));

    if (z < 2) setTile(tiles, z, 4, 27, stairsUpTile());
    if (z > 0) setTile(tiles, z, 4, 26, stairsDownTile());

    if (z === 0) {
      setTile(tiles, z, 5, 19, doorTile(false));
      setTile(tiles, z, 5, 27, doorTile(false));
    }
    if (z === 1) {
      setTile(tiles, z, 5, 11, doorTile(false));
    }
  }
  buildSkybridgeHorizontal(tiles, lights, 1, 6, 7, 11);

  setTile(tiles, 0, 6, 16, streetlampTile());
  lights.push({ x: 6, y: 16, z: 0, radius: 5.5, intensity: 0.72, color: { r: 255, g: 190, b: 100 }, flicker: true });
}

function buildNorthEastSprawl(tiles: Tile[][][], lights: LightSource[]): void {
  // North Micro-Apartments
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

  // Noodle Bar ("RAMEN")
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

  // Ripperdoc Clinic ("DOC")
  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 38, 11, 49, 20, () =>
      floorTile(true, 'Clinic Tile', 'Bleach-scrubbed synthetic tiles under buzzing medical lamps.')
    );
    drawBoxWalls(tiles, z, 37, 10, 50, 21, true, true);
    for (let y = 11; y <= 20; y++) setTile(tiles, z, 43, y, wallTile('│', true));
    setTile(tiles, z, 43, 15, doorTile(false));

    if (z === 0) {
      setTile(tiles, z, 37, 15, doorTile(false));
      setTile(tiles, z, 50, 18, doorTile(false));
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
      lights.push({ x: 37, y: 14, z: 1, radius: 6.0, intensity: 0.9, color: C_NEON_CYAN });
    } else if (z === 2) {
      setTile(tiles, z, 48, 11, stairsDownTile());
      setTile(tiles, z, 37, 11, doorTile(false));
      setTile(tiles, z, 40, 18, terminalTile('Server Rack', 'Encrypted medical records archive.'));
      setTile(tiles, z, 46, 18, bedTile('Recovery Bed', 'Post-op recovery cot.'));
    }
    lights.push({ x: 45, y: 15, z, radius: 6.5, intensity: 0.8, color: { r: 145, g: 240, b: 255 } });
  }

  buildSkybridgeHorizontal(tiles, lights, 2, 19, 36, 11);

  // Main & East Kowloon Metro Kiosks ("SUB")
  drawBoxWalls(tiles, 0, 40, 25, 46, 29, true, true);
  setTile(tiles, 0, 40, 26, floorTile(false, 'Metro Entry', 'Stairs leading down to B1 Undercity Metro Station.'));
  setTile(tiles, 0, 40, 28, floorTile(false, 'Metro Entry', 'Stairs leading down to B1 Undercity Metro Station.'));
  setTile(tiles, 0, 41, 26, stairsDownTile());
  setTile(tiles, 0, 42, 26, stairsDownTile());
  for (let x = 41; x <= 44; x++) setTile(tiles, 0, x, 27, wallTile('─', true));
  setTile(tiles, 0, 45, 27, wallTile('┤', true));
  setTile(tiles, 0, 41, 28, stairsDownTile());
  setTile(tiles, 0, 42, 28, stairsDownTile());
  placeNeonHorizontal(tiles, 0, 41, 25, 'SUB', C_NEON_CYAN);
  lights.push({ x: 42, y: 25, z: 0, radius: 5.5, intensity: 0.85, color: C_NEON_CYAN });

  drawBoxWalls(tiles, 0, 67, 26, 70, 29, true, true);
  setTile(tiles, 0, 67, 28, floorTile(false, 'Metro Entry (East)', 'Stairs leading down to the east end of B1 Metro Station.'));
  setTile(tiles, 0, 68, 28, stairsDownTile());
  setTile(tiles, 0, 69, 28, stairsDownTile());
  placeNeonHorizontal(tiles, 0, 67, 26, 'SUB', C_NEON_CYAN);
  lights.push({ x: 68, y: 27, z: 0, radius: 5.0, intensity: 0.78, color: { r: 80, g: 230, b: 255 } });

  // Back-Alley Arcade Den ("ARCADE")
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 55, 8, 65, 20, () => floorTile(true, 'Arcade Carpet', 'Neon-flecked dark carpet sticky with synth-soda.'));
    drawBoxWalls(tiles, z, 54, 7, 66, 21, true, true);
    if (z === 0) {
      setTile(tiles, z, 54, 14, doorTile(false));
      setTile(tiles, z, 60, 21, doorTile(false));
      setTile(tiles, z, 66, 12, doorTile(false));
      for (let y = 9; y <= 17; y += 2) {
        setTile(tiles, z, 56, y, terminalTile('Arcade Cabinet', 'Glowing retro-holo fighting machine.'));
        setTile(tiles, z, 60, y, terminalTile('Pachinko Rig', 'Clattering neon pachinko machine.'));
      }
      setTile(tiles, z, 64, 19, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 57, 21, 'ARCADE', C_NEON_MAGENTA);
    } else {
      setTile(tiles, z, 64, 19, stairsDownTile());
      setTile(tiles, z, 66, 13, doorTile(false));
      // Tier 3 Restaurant: "Kuro-Neko" Cyber-Sushi Lounge on 1F above the Arcade!
      for (let y = 10; y <= 15; y++) {
        setTile(tiles, z, 59, y, counterTile('▒', 'Kuro-Neko Sushi Bar', 'Polished obsidian sushi counter with chilled display cases.'));
      }
      setTile(tiles, z, 56, 10, terminalTile('Sashimi Grade Scanner', 'Laser spectrometer verifying cut precision and cellular freshness.'));
      setTile(tiles, z, 56, 15, terminalTile('Omakase Menu', 'Displays tonight\'s rare B3/B4 delicacies.'));
      placeNeonHorizontal(tiles, z, 57, 7, 'SUSHI', C_NEON_CYAN);
      lights.push({ x: 59, y: 7, z, radius: 6.0, intensity: 0.88, color: C_NEON_CYAN });
    }
    lights.push({ x: 60, y: 14, z, radius: 6.5, intensity: 0.85, color: { r: 255, g: 105, b: 225 }, flicker: z === 0 });
  }

  // Alley lamps & obstacles
  setTile(tiles, 0, 52, 12, streetlampTile());
  setTile(tiles, 0, 52, 24, streetlampTile());
  setTile(tiles, 0, 68, 17, streetlampTile());
  lights.push(
    { x: 52, y: 12, z: 0, radius: 5.5, intensity: 0.78, color: { r: 255, g: 225, b: 140 } },
    { x: 52, y: 24, z: 0, radius: 5.5, intensity: 0.75, color: { r: 120, g: 235, b: 255 } },
    { x: 68, y: 17, z: 0, radius: 5.5, intensity: 0.72, color: { r: 255, g: 145, b: 220 }, flicker: true }
  );

  setTile(tiles, 0, 52, 8, hvacTile('Alley Dumpster', 'Overflowing metallic dumpster smelling of wet circuitry.'));
  setTile(tiles, 0, 52, 19, terminalTile('Alley Vending Machine', 'Flickering drink machine selling neon-blue stims.'));
  setTile(tiles, 0, 68, 8, hvacTile('Steam Vent', 'Hissing grate venting warm undercity steam.'));
  setTile(tiles, 0, 68, 25, hvacTile('Alley Dumpster', 'Rusted waste container blocking half the narrow lane.'));

  // Kowloon-Style Megablock with Inner Lightwell Courtyard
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

    for (let y = ky1 + 1; y <= 9; y++) {
      setTile(tiles, z, 78, y, wallTile('│', true));
      setTile(tiles, z, 88, y, wallTile('│', true));
      setTile(tiles, z, 96, y, wallTile('│', true));
    }
    setTile(tiles, z, 78, 6, doorTile(false));
    setTile(tiles, z, 88, 7, doorTile(false));
    setTile(tiles, z, 96, 5, doorTile(false));

    if (z === 0) {
      fillRect(tiles, 0, cx1 + 1, cy1 + 1, cx2 - 1, cy2 - 1, () => alleyTile());
      drawBoxWalls(tiles, 0, cx1, cy1, cx2, cy2, false, true);
      setTile(tiles, 0, cx1, 15, doorTile(false));
      setTile(tiles, 0, cx2, 16, doorTile(false));
      setTile(tiles, 0, 88, 15, streetlampTile());
      setTile(tiles, 0, 85, 13, terminalTile('Courtyard Kiosk', 'Weathered public terminal in the damp lightwell.'));
      lights.push({ x: 88, y: 15, z: 0, radius: 7.0, intensity: 0.9, color: { r: 255, g: 220, b: 140 } });

      setTile(tiles, 0, kx1, 16, doorTile(false));
      setTile(tiles, 0, 76, ky2, doorTile(false));
      setTile(tiles, 0, 96, ky2, doorTile(false));
    } else {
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

    setTile(tiles, z, 72, 5, bedTile());
    setTile(tiles, z, 73, 5, bedTile());
    setTile(tiles, z, 82, 5, bedTile());
    setTile(tiles, z, 92, 5, bedTile());
    setTile(tiles, z, 102, 5, bedTile());
    setTile(tiles, z, 72, 25, bedTile());
    setTile(tiles, z, 102, 25, terminalTile('Hacker Rig', 'Tangled cables and glowing CRT monitors.'));

    if (z < 3) {
      setTile(tiles, z, 72, 13, stairsUpTile());
      setTile(tiles, z, 103, 27, stairsUpTile());
    }
    if (z > 0) {
      setTile(tiles, z, 72, 14, stairsDownTile());
      setTile(tiles, z, 102, 27, stairsDownTile());
    }
    if (z === 1) {
      setTile(tiles, z, kx1, 13, doorTile(false));
      setTile(tiles, z, 76, ky2, doorTile(false));
    }

    lights.push(
      { x: 75, y: 15, z, radius: 6.5, intensity: 0.72, color: { r: 215, g: 225, b: 235 } },
      { x: 99, y: 15, z, radius: 6.5, intensity: 0.72, color: { r: 215, g: 225, b: 235 } }
    );
  }

  // Kowloon Roof (Z=3)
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

  // Tier 4 Restaurant: "Apex Omakase" Corporate Penthouse Pavilion on 3F Kowloon Rooftop (x=71..82, y=4..10)
  fillRect(tiles, 3, 72, 5, 81, 9, () =>
    floorTile(true, 'Marble Penthouse Floor', 'Imported black marble heated beneath bespoke silk tatami.')
  );
  drawBoxWalls(tiles, 3, 71, 4, 82, 10, true, true);
  setTile(tiles, 3, 74, 10, windowTile('═'));
  setTile(tiles, 3, 75, 10, windowTile('═'));
  setTile(tiles, 3, 76, 10, doorTile(false));
  setTile(tiles, 3, 77, 10, doorTile(false));
  setTile(tiles, 3, 78, 10, windowTile('═'));
  setTile(tiles, 3, 79, 10, windowTile('═'));
  for (let x = 74; x <= 79; x++) {
    setTile(tiles, 3, x, 7, counterTile('█', 'Apex Omakase Counter', 'Hand-carved hinoki wood counter reserved for megacorp boardmembers.'));
  }
  placeNeonHorizontal(tiles, 3, 73, 4, 'OMAKASE', C_NEON_AMBER);
  lights.push({ x: 76, y: 7, z: 3, radius: 9.0, intensity: 1.0, color: { r: 255, g: 220, b: 120 } });

  buildSkybridgeHorizontal(tiles, lights, 1, 67, 69, 13);
}

function buildSouthWestBazaar(tiles: Tile[][][], lights: LightSource[]): void {
  fillRect(tiles, 0, 1, 43, 19, 62, () => alleyTile());

  // Tier 1 Restaurant: "Gutter-Cart" Mobile Street Food Cart at Night-Market edge (x=19..20, y=44..47)
  setTile(tiles, 0, 19, 44, counterTile('═', 'Gutter-Cart Awning', 'Greasy tarpaulin awning over Chef Goro\'s mobile sashimi cart.'));
  setTile(tiles, 0, 19, 45, counterTile('▒', 'Gutter-Cart Counter', 'Sizzling mobile street-food counter. Bump to sell sewer meat to Chef Goro!'));
  setTile(tiles, 0, 19, 46, counterTile('▒', 'Gutter-Cart Counter', 'Sizzling mobile street-food counter. Bump to sell sewer meat to Chef Goro!'));
  placeNeonVertical(tiles, 0, 20, 44, 'CART', C_NEON_AMBER);
  lights.push({ x: 19, y: 45, z: 0, radius: 6.0, intensity: 0.88, color: { r: 255, g: 195, b: 95 } });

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
    lights.push(
      { x: Math.floor((s.x1 + s.x2) / 2), y: s.y1, z: 0, radius: 5.5, intensity: 0.85, color: s.color },
      { x: Math.floor((s.x1 + s.x2) / 2), y: s.y2 + 1, z: 0, radius: 5.0, intensity: 0.72, color: s.color }
    );
  }

  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 3, 57, 12, 61, () => floorTile(true, 'Data Shop Floor', 'Cables snaking across anti-static tiles.'));
    drawBoxWalls(tiles, z, 2, 56, 13, 62, true, true);
    if (z === 0) {
      setTile(tiles, z, 8, 56, doorTile(false));
      setTile(tiles, z, 4, 58, terminalTile('Server Bank', 'Rows of blinking contraband data drives.'));
      setTile(tiles, z, 5, 58, terminalTile('Server Bank', 'Rows of blinking contraband data drives.'));
      setTile(tiles, z, 11, 60, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 3, 56, 'DATA', C_NEON_CYAN);
      lights.push({ x: 5, y: 56, z: 0, radius: 5.5, intensity: 0.85, color: C_NEON_CYAN });
    } else {
      setTile(tiles, z, 11, 60, stairsDownTile());
      setTile(tiles, z, 5, 59, terminalTile('Mainframe Node', 'Humming decryption terminal.'));
    }
    lights.push({ x: 7, y: 59, z, radius: 5.5, intensity: 0.75, color: { r: 95, g: 225, b: 255 } });
  }
}

function buildSouthEastSprawl(tiles: Tile[][][], lights: LightSource[]): void {
  for (let z = 0; z <= 1; z++) {
    fillRect(tiles, z, 38, 45, 54, 54, () => floorTile(true, 'Garage Concrete', 'Oil-stained floor smelling of welding ozone.'));
    drawBoxWalls(tiles, z, 37, 44, 55, 55, true, true);
    if (z === 0) {
      setTile(tiles, z, 44, 44, doorTile(false));
      setTile(tiles, z, 45, 44, doorTile(false));
      setTile(tiles, z, 55, 50, doorTile(false));
      setTile(tiles, z, 40, 48, terminalTile('Diagnostic Lift', 'Hydraulic lift for tuning autonomous cabs.'));
      setTile(tiles, z, 41, 48, terminalTile('Diagnostic Lift', 'Hydraulic lift for tuning autonomous cabs.'));
      setTile(tiles, z, 53, 46, stairsUpTile());
      placeNeonHorizontal(tiles, 0, 39, 44, 'GARAGE', C_NEON_AMBER);
      lights.push({ x: 42, y: 44, z: 0, radius: 6.5, intensity: 0.9, color: C_NEON_AMBER });
    } else {
      setTile(tiles, z, 53, 46, stairsDownTile());
      setTile(tiles, z, 41, 50, bedTile('Mechanic Cot', 'Grease-stained cot above the chop shop.'));
    }
    lights.push({ x: 46, y: 49, z, radius: 6.5, intensity: 0.8, color: { r: 255, g: 205, b: 125 } });
  }

  setTile(tiles, 0, 59, 47, hvacTile('Alley Generator', 'Loud diesel-hybrid backup generator.'));
  setTile(tiles, 0, 58, 54, streetlampTile());
  setTile(tiles, 0, 61, 58, terminalTile('Black-Market Drop', 'Encrypted parcel dropbox bolted to the wall.'));
  lights.push({ x: 58, y: 54, z: 0, radius: 6.0, intensity: 0.78, color: { r: 255, g: 220, b: 135 } });

  for (let z = 0; z <= 2; z++) {
    fillRect(tiles, z, 66, 46, 103, 61, () =>
      floorTile(true, 'Tenement Hallway', 'Narrow, dimly lit residential corridor.')
    );
    drawBoxWalls(tiles, z, 65, 45, 104, 62, true, true);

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
      setTile(tiles, z, 76, 45, doorTile(false));
    }
    if (z < 2) setTile(tiles, z, 102, 59, stairsUpTile());
    if (z > 0) setTile(tiles, z, 101, 59, stairsDownTile());

    lights.push(
      { x: 75, y: 50, z, radius: 6.5, intensity: 0.72, color: { r: 210, g: 225, b: 235 } },
      { x: 95, y: 55, z, radius: 6.5, intensity: 0.7, color: { r: 210, g: 225, b: 235 } }
    );
  }

  buildSkybridgeVertical(tiles, lights, 1, 76, 30, 44);
}

/**
 * Builds the 4 surface & upper-building levels (local z = 0..3 -> shifted to z = 3..6 by createWorld).
 */
export function buildSurfaceWorld(): {
  tiles: Tile[][][];
  lights: LightSource[];
  entities: Entity[];
  vehicles: Vehicle[];
  items: WorldItem[];
} {
  const tiles: Tile[][][] = [];
  for (let z = 0; z < 4; z++) {
    const level: Tile[][] = [];
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      const row: Tile[] = [];
      for (let x = 0; x < WORLD_WIDTH; x++) {
        if (z === 0) {
          const isMainAve = x >= 22 && x <= 33;
          const isCrossStreet = y >= 33 && y <= 41;
          row.push(isMainAve || isCrossStreet ? roadTileAt(x, y) : sidewalkTile());
        } else {
          row.push(emptyTile());
        }
      }
      level.push(row);
    }
    tiles.push(level);
  }

  const lights: LightSource[] = [];

  for (const ly of [6, 16, 27, 46, 57]) {
    for (const lx of [21, 34]) {
      setTile(tiles, 0, lx, ly, streetlampTile());
      lights.push({ x: lx, y: ly, z: 0, radius: 8.5, intensity: 1.0, color: { r: 255, g: 248, b: 205 } });
    }
  }

  for (const lx of [7, 17, 43, 57, 71, 86, 100]) {
    for (const ly of [32, 42]) {
      setTile(tiles, 0, lx, ly, streetlampTile());
      lights.push({ x: lx, y: ly, z: 0, radius: 8.0, intensity: 0.95, color: { r: 255, g: 244, b: 198 } });
    }
  }

  buildHotelGroundFloor(tiles, lights);
  buildCapsuleFloor(tiles, lights, 1, true, true);
  buildCapsuleFloor(tiles, lights, 2, true, true);
  buildHotelRoof(tiles, lights);
  buildWestAnnex(tiles, lights);
  buildNorthEastSprawl(tiles, lights);
  buildSouthWestBazaar(tiles, lights);
  buildSouthEastSprawl(tiles, lights);

  // 5 Cast-iron street manholes (Kanaldeckel) leading straight down to B2 Upper Sewers (B2_Z)
  for (const [mx, my] of [
    [7, 20],
    [52, 22],
    [15, 49],
    [58, 51],
    [89, 17],
  ]) {
    setTile(tiles, 0, mx, my, manholeTile(B2_Z));
  }

  // Player + Surface NPCs & Enemies via central NPC catalog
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
    spawnNpc('receptionist', 10, 13, 0, { homeX: 10, homeY: 13 }),
    spawnNpc('ripperdoc', 45, 16, 1),
    spawnNpc('gutter_chef', 20, 45, 0),
    spawnNpc('ramen_chef', 41, 2, 0),
    spawnNpc('sushi_chef', 58, 13, 1),
    spawnNpc('omakase_chef', 76, 6, 3),
    spawnNpc('citizen', 6, 11, 0, { aiTimer: 0.4 }),
    spawnNpc('citizen', 19, 26, 0, { aiTimer: 0.9, description: 'A night-shift worker checking a holo-wristband.' }),
    spawnNpc('citizen', 52, 16, 0, { name: 'Alley Courier', description: 'A nimble data-courier weaving through the cramped back-alleys.', aiTimer: 0.5 }),
    spawnNpc('citizen', 9, 49, 0, { name: 'Bazaar Shopper', description: 'Haggling over secondhand cyberdecks in the night market.', aiTimer: 0.8 }),
    spawnNpc('citizen', 87, 17, 0, { name: 'Megablock Resident', description: 'Smoking beneath the flickering courtyard lamp.', fg: { r: 100, g: 225, b: 145 }, aiTimer: 1.1 }),
    spawnNpc('traffic_drone', 36, 21, 0),
    spawnNpc('hotel_guest', 13, 16, 2),
    // Surface Hostiles
    spawnNpc('street_punk', 3, 11, 1),
    spawnNpc('street_punk', 6, 22, 0, { description: 'A neon-mohawked scavenger prowling the narrow service alley.' }),
    spawnNpc('street_punk', 52, 15, 0, { hp: 24, maxHp: 24, attack: 8, lootCryptos: 10 }),
    spawnNpc('chrome_ganger', 61, 16, 0),
    spawnNpc('chrome_ganger', 10, 50, 0, { description: 'A black-market muscle extorting night-market stallholders.' }),
    spawnNpc('rogue_drone', 13, 19, 3, { description: 'A glitching corporate turret drone guarding the hotel rooftop.' }),
    spawnNpc('rogue_drone', 39, 13, 2, { description: 'A malfunctioning patrol drone sparking near the 2F skybridge.' }),
    spawnNpc('chrome_ganger', 86, 14, 0, { hp: 36, maxHp: 36, attack: 11, lootCryptos: 18 }),
    spawnNpc('cyber_psycho', 75, 16, 1),
  ];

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
    spawnCredchip(10, 11, 22, 1, 'Credchip (10 Cryptos)', 'A scratched plastic credstick left on your capsule bunk. Worth 10 Cryptos.'),
    spawnItem('neon_trenchcoat', 13, 20, 1),
    spawnItem('synth_stim', 15, 10, 1),
    spawnItem('shock_baton', 15, 24, 0),
    spawnItem('monowire_blade', 11, 24, 3),
    spawnItem('ramen_bowl', 44, 4, 0),
    spawnItem('subdermal_kevlar', 47, 18, 1),
    spawnItem('med_injector', 41, 16, 1),
    spawnCredchip(25, 62, 12, 0, 'Encrypted Credchip (25 Cryptos)', 'A high-limit arcade payout chip worth 25 Cryptos.'),
    spawnItem('corp_shard', 89, 14, 0),
    spawnItem('street_stimpack', 9, 48, 0),
    spawnItem('taser_pistol', 42, 48, 0),
    spawnItem('emp_grenade', 64, 15, 0),
    spawnItem('flashbang', 15, 18, 2),
  ];

  return { tiles, lights, entities, vehicles, items };
}
