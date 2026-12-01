import { Entity } from '../types';

export type NpcTemplateId =
  // Friendly / Neutral NPCs
  | 'receptionist'
  | 'ripperdoc'
  | 'ramen_chef'
  | 'citizen'
  | 'traffic_drone'
  | 'hotel_guest'
  // Surface & Metro Hostiles
  | 'street_punk'
  | 'chrome_ganger'
  | 'rogue_drone'
  | 'cyber_psycho'
  // B2 Upper Sewer Creatures
  | 'chrome_rat'
  | 'toxic_slime'
  | 'sewer_scavenger'
  | 'bloat_gator'
  // B3 Abyssal Sump Bizarre Horrors
  | 'wire_leech'
  | 'spore_walker'
  | 'glass_chimera'
  | 'sump_leviathan';

type NpcBlueprint = Omit<Entity, 'id' | 'x' | 'y' | 'z'>;

export const NPC_TEMPLATES: Record<NpcTemplateId, NpcBlueprint> = {
  // --- Friendly / Neutral NPCs ---
  receptionist: {
    name: 'Hotel Receptionist',
    description: 'A tired night-shift clerk behind acrylic glass, eyes glowing from a neural HUD.',
    glyph: 'h',
    fg: { r: 72, g: 132, b: 255 },
    kind: 'receptionist',
    dialogue: [
      'Receptionist: "Checkout is at 08:00. Another night costs 5 Cryptos."',
      'Receptionist: "2nd floor has a skybridge straight across the avenue to the Ripperdoc."',
      'Receptionist: "Watch the sewer manholes in the back-alleys — weird things crawl up from B2."',
    ],
  },
  ripperdoc: {
    name: 'Ripperdoc Vance',
    description: 'A chrome-handed street surgeon calibrating an optical implant.',
    glyph: 'd',
    fg: { r: 90, g: 245, b: 255 },
    kind: 'guest',
    dialogue: [
      'Ripperdoc: "Need new optics? Come back when you have more than 5 Cryptos."',
      'Ripperdoc: "You can cut upstairs to the skybridge if you want to skip the street."',
    ],
  },
  ramen_chef: {
    name: 'Ramen Chef',
    description: 'Stirring boiling synth-broth beneath a buzzing amber neon sign.',
    glyph: 'n',
    fg: { r: 255, g: 185, b: 70 },
    kind: 'guest',
    dialogue: ['Ramen Chef: "Hot noodles! Best broth in Sector 4, only 2 Cryptos!"'],
  },
  citizen: {
    name: 'Street Citizen',
    description: 'A rain-coated commuter hurrying beneath the sodium streetlamps.',
    glyph: 'c',
    fg: { r: 84, g: 235, b: 72 },
    kind: 'citizen',
    aiTimer: 0.7,
  },
  traffic_drone: {
    name: 'Traffic Drone',
    description: 'A hovering municipal sensor drone monitoring street traffic.',
    glyph: '◄',
    fg: { r: 235, g: 242, b: 248 },
    kind: 'drone',
    aiTimer: 0.7,
  },
  hotel_guest: {
    name: 'Sleepless Guest',
    description: 'A fellow capsule tenant pacing the 2nd floor corridor.',
    glyph: 'c',
    fg: { r: 100, g: 215, b: 195 },
    kind: 'guest',
    aiTimer: 1.2,
  },

  // --- Surface & Metro Hostiles ---
  street_punk: {
    name: 'Street Punk',
    description: 'A twitchy alley mugger clutching a rusty switchblade.',
    glyph: 'p',
    fg: { r: 255, g: 122, b: 68 },
    kind: 'enemy',
    hostile: true,
    hp: 22,
    maxHp: 22,
    attack: 7,
    defense: 1,
    aggroRange: 9,
    lootCryptos: 8,
  },
  chrome_ganger: {
    name: 'Chrome Ganger',
    description: 'A heavily augmented syndicate enforcer with glowing red optics.',
    glyph: 'g',
    fg: { r: 255, g: 68, b: 78 },
    kind: 'enemy',
    hostile: true,
    hp: 34,
    maxHp: 34,
    attack: 10,
    defense: 3,
    aggroRange: 9,
    lootCryptos: 15,
  },
  rogue_drone: {
    name: 'Rogue Security Drone',
    description: 'A glitching corporate turret drone sparking with loose wiring.',
    glyph: 'D',
    fg: { r: 255, g: 64, b: 148 },
    kind: 'enemy',
    hostile: true,
    hp: 28,
    maxHp: 28,
    attack: 9,
    defense: 4,
    aggroRange: 10,
    lootCryptos: 20,
  },
  cyber_psycho: {
    name: 'Cyber-Psycho',
    description: 'An overclocked chrome nightmare twitching with unstable combat implants.',
    glyph: 'X',
    fg: { r: 255, g: 38, b: 86 },
    kind: 'enemy',
    hostile: true,
    hp: 55,
    maxHp: 55,
    attack: 14,
    defense: 5,
    aggroRange: 11,
    lootCryptos: 40,
  },

  // --- B2 Upper Sewer Creatures ---
  chrome_rat: {
    name: 'Chrome-Tooth Rat',
    description: 'An oversized sewer rat with corroded steel fangs and twitching whiskers.',
    glyph: 'r',
    fg: { r: 195, g: 172, b: 96 },
    kind: 'enemy',
    hostile: true,
    hp: 16,
    maxHp: 16,
    attack: 6,
    defense: 1,
    aggroRange: 8,
    lootCryptos: 6,
  },
  toxic_slime: {
    name: 'Toxic Sludge Slime',
    description: 'A bubbling mass of translucent green chemical waste oozing across the stone.',
    glyph: 's',
    fg: { r: 112, g: 248, b: 86 },
    kind: 'enemy',
    hostile: true,
    hp: 26,
    maxHp: 26,
    attack: 8,
    defense: 2,
    aggroRange: 7,
    lootCryptos: 12,
  },
  sewer_scavenger: {
    name: 'Sewer Scavenger',
    description: 'A gas-masked undercity hermit swinging a heavy pipe wrench.',
    glyph: 'v',
    fg: { r: 228, g: 148, b: 78 },
    kind: 'enemy',
    hostile: true,
    hp: 30,
    maxHp: 30,
    attack: 9,
    defense: 3,
    aggroRange: 9,
    lootCryptos: 16,
  },
  bloat_gator: {
    name: 'Bloat-Gator',
    description: 'A pale, blind cyber-alligator with glowing dorsal vents stalking the canal.',
    glyph: 'G',
    fg: { r: 78, g: 215, b: 124 },
    kind: 'enemy',
    hostile: true,
    hp: 42,
    maxHp: 42,
    attack: 12,
    defense: 4,
    aggroRange: 9,
    lootCryptos: 24,
  },

  // --- B3 Abyssal Sump Bizarre Horrors ---
  wire_leech: {
    name: 'Wire-Leech Swarm',
    description: 'A writhing knot of copper-veined leeches sparking with stolen grid voltage.',
    glyph: 'w',
    fg: { r: 145, g: 205, b: 255 },
    kind: 'enemy',
    hostile: true,
    hp: 32,
    maxHp: 32,
    attack: 11,
    defense: 2,
    aggroRange: 9,
    lootCryptos: 20,
  },
  spore_walker: {
    name: 'Spore-Walker',
    description: 'A tall, faceless humanoid husk pulsing with neon-pink bioluminescent mycelium.',
    glyph: 'f',
    fg: { r: 238, g: 98, b: 255 },
    kind: 'enemy',
    hostile: true,
    hp: 44,
    maxHp: 44,
    attack: 13,
    defense: 4,
    aggroRange: 9,
    lootCryptos: 28,
  },
  glass_chimera: {
    name: 'Glass-Eyed Chimera',
    description: 'A six-limbed vat-grown abomination with mismatched surveillance lenses stitched into its skull.',
    glyph: 'C',
    fg: { r: 120, g: 255, b: 230 },
    kind: 'enemy',
    hostile: true,
    hp: 54,
    maxHp: 54,
    attack: 15,
    defense: 5,
    aggroRange: 10,
    lootCryptos: 38,
  },
  sump_leviathan: {
    name: 'The Sump Leviathan',
    description: 'A bizarre, ancient mass of tangled fiber-optics, pale bone, and dozens of glowing crimson eyes.',
    glyph: '&',
    fg: { r: 255, g: 58, b: 168 },
    kind: 'enemy',
    hostile: true,
    hp: 80,
    maxHp: 80,
    attack: 17,
    defense: 6,
    aggroRange: 10,
    lootCryptos: 75,
  },
};

let nextNpcUid = 1;

export function spawnNpc(
  templateId: NpcTemplateId,
  x: number,
  y: number,
  z: number,
  overrides?: Partial<Entity>
): Entity {
  const tpl = NPC_TEMPLATES[templateId];
  return {
    id: `${templateId}-${nextNpcUid++}`,
    ...tpl,
    fg: { ...tpl.fg },
    dialogue: tpl.dialogue ? [...tpl.dialogue] : undefined,
    x,
    y,
    z,
    ...overrides,
  };
}
