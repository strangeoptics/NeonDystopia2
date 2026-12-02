import { Entity } from '../types';

export type NpcTemplateId =
  // Friendly / Neutral NPCs
  | 'receptionist'
  | 'ripperdoc'
  | 'gutter_chef'
  | 'ramen_chef'
  | 'sushi_chef'
  | 'omakase_chef'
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
  | 'sump_leviathan'
  // B4 Bio-Reactor Trenches Apex Abominations
  | 'plasma_nautilus'
  | 'cryo_seraph'
  | 'null_hydra'
  | 'abyssal_sovereign';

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
    name: 'Ripperdoc Vance (Gear & Coolers)',
    description: 'A chrome-handed street surgeon selling cryo-coolers, blades, and stims. Bump to open shop.',
    glyph: 'd',
    fg: { r: 90, g: 245, b: 255 },
    kind: 'guest',
    vendorShop: true,
    dialogue: [
      'Ripperdoc: "Need a Cryo-Stasis Case or a Monowire Blade? Check my stock."',
    ],
  },
  gutter_chef: {
    name: 'Chef Goro (Gutter-Cart)',
    description: 'A greasy street-cart vendor frying questionable sewer cutlets over a propane burner.',
    glyph: 'n',
    fg: { r: 245, g: 165, b: 68 },
    kind: 'guest',
    restaurantId: 'gutter_cart',
    dialogue: ['Chef Goro: "Bring me any sewer meat that ain\'t spoiled — I pay cash!"'],
  },
  ramen_chef: {
    name: 'Ramen Chef (Neon-Ramen)',
    description: 'Stirring boiling synth-broth beneath a buzzing amber neon sign.',
    glyph: 'n',
    fg: { r: 255, g: 195, b: 78 },
    kind: 'guest',
    restaurantId: 'neon_ramen',
    dialogue: ['Ramen Chef: "Need ≥50% fresh sewer cuts for tonight\'s broth! (Req: 2 Rep)"'],
  },
  sushi_chef: {
    name: 'Master Kenji (Kuro-Neko)',
    description: 'A cyber-eyed sushi master sharpening a monomolecular yanagiba knife.',
    glyph: 'k',
    fg: { r: 90, g: 240, b: 255 },
    kind: 'guest',
    restaurantId: 'kuro_neko',
    dialogue: ['Master Kenji: "Only clean-cut B3/B4 sashimi ≥70% fresh enters Kuro-Neko. (Req: 5 Rep)"'],
  },
  omakase_chef: {
    name: 'Executive Chef Sato (Apex)',
    description: 'Head chef of the billionaire rooftop omakase, draped in spotless white synth-silk.',
    glyph: 'M',
    fg: { r: 255, g: 220, b: 92 },
    kind: 'guest',
    restaurantId: 'apex_omakase',
    dialogue: ['Chef Sato: "Prime B3/B4 rarities ≥85% fresh, precision cuts only. (Req: 10 Rep)"'],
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
    cybernetic: true,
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
    cybernetic: true,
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
    cybernetic: true,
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
    meatDrop: {
      name: 'Gutter-Rat Cutlet',
      description: 'Stringy B2 street-meat prized by shady mobile food carts.',
      fg: { r: 225, g: 155, b: 120 },
      baseValue: 12,
      tier: 1,
    },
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
    onHitStatus: { kind: 'acid', turns: 4, chance: 0.55 },
    meatDrop: {
      name: 'Acid-Slime Jelly',
      description: 'Tangy, translucent B2 gelatin served chilled with synth-soy.',
      fg: { r: 120, g: 255, b: 115 },
      baseValue: 22,
      tier: 1,
    },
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
    cybernetic: true,
    hp: 42,
    maxHp: 42,
    attack: 12,
    defense: 4,
    aggroRange: 9,
    lootCryptos: 24,
    meatDrop: {
      name: 'Bloat-Gator Tail Fillet',
      description: 'Firm, smoky-sweet B2 tail meat popular in neon izakayas.',
      fg: { r: 115, g: 235, b: 165 },
      baseValue: 40,
      tier: 1,
    },
  },

  // --- B3 Abyssal Sump Bizarre Horrors ---
  wire_leech: {
    name: 'Wire-Leech Swarm',
    description: 'A writhing knot of copper-veined leeches sparking with stolen grid voltage.',
    glyph: 'w',
    fg: { r: 145, g: 205, b: 255 },
    kind: 'enemy',
    hostile: true,
    cybernetic: true,
    hp: 32,
    maxHp: 32,
    attack: 11,
    defense: 2,
    aggroRange: 9,
    lootCryptos: 20,
    onHitStatus: { kind: 'shock', turns: 1, chance: 0.45 },
    meatDrop: {
      name: 'Volt-Leech Sashimi',
      description: 'Tingly B3 delicacy that numbs the tongue with residual micro-voltage.',
      fg: { r: 135, g: 215, b: 255 },
      baseValue: 55,
      tier: 2,
    },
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
    meatDrop: {
      name: 'Luminescent Spore-Cap',
      description: 'Aromatic glowing B3 truffle-mycelium prized in cyber-sushi lounges.',
      fg: { r: 245, g: 120, b: 255 },
      baseValue: 70,
      tier: 2,
    },
  },
  glass_chimera: {
    name: 'Glass-Eyed Chimera',
    description: 'A six-limbed vat-grown abomination with mismatched surveillance lenses stitched into its skull.',
    glyph: 'C',
    fg: { r: 120, g: 255, b: 230 },
    kind: 'enemy',
    hostile: true,
    cybernetic: true,
    hp: 54,
    maxHp: 54,
    attack: 15,
    defense: 5,
    aggroRange: 10,
    lootCryptos: 38,
    meatDrop: {
      name: 'Marbled Chimera Loin',
      description: 'Impossibly tender vat-grown B3 cut with iridescent fat marbling.',
      fg: { r: 140, g: 255, b: 235 },
      baseValue: 95,
      tier: 2,
    },
  },
  sump_leviathan: {
    name: 'The Sump Leviathan',
    description: 'A bizarre, ancient mass of tangled fiber-optics, pale bone, and dozens of glowing crimson eyes.',
    glyph: '&',
    fg: { r: 255, g: 58, b: 168 },
    kind: 'enemy',
    hostile: true,
    cybernetic: true,
    hp: 80,
    maxHp: 80,
    attack: 17,
    defense: 6,
    aggroRange: 10,
    lootCryptos: 75,
    meatDrop: {
      name: 'Leviathan Otoro Belly',
      description: 'Legendary fatty B3 belly cut sought by corporate penthouse omakase chefs.',
      fg: { r: 255, g: 110, b: 195 },
      baseValue: 160,
      tier: 2,
    },
  },

  // --- B4 Bio-Reactor Trenches Apex Abominations ---
  plasma_nautilus: {
    name: 'Plasma-Nautilus',
    description: 'A levitating, spiral-shelled bio-cephalopod crackling with blue reactor arcs.',
    glyph: 'N',
    fg: { r: 105, g: 248, b: 255 },
    kind: 'enemy',
    hostile: true,
    cybernetic: true,
    hp: 64,
    maxHp: 64,
    attack: 16,
    defense: 6,
    aggroRange: 10,
    lootCryptos: 55,
    onHitStatus: { kind: 'burn', turns: 3, chance: 0.45 },
    meatDrop: {
      name: 'Plasma-Nautilus Mantle',
      description: 'Translucent B4 cephalopod fillet shimmering with chilled blue plasma.',
      fg: { r: 115, g: 245, b: 255 },
      baseValue: 140,
      tier: 3,
    },
  },
  cryo_seraph: {
    name: 'Cryo-Seraph',
    description: 'A translucent, six-winged neural jellyfish drifting silently above the frozen coolant trenches.',
    glyph: 'S',
    fg: { r: 215, g: 195, b: 255 },
    kind: 'enemy',
    hostile: true,
    hp: 72,
    maxHp: 72,
    attack: 18,
    defense: 6,
    aggroRange: 10,
    lootCryptos: 70,
    meatDrop: {
      name: 'Cryo-Seraph Wing Fillet',
      description: 'Frost-kissed B4 delicacy that melts instantly on the palate.',
      fg: { r: 220, g: 205, b: 255 },
      baseValue: 185,
      tier: 3,
    },
  },
  null_hydra: {
    name: 'Null-Core Hydra',
    description: 'A luminous multi-headed horror grafted directly onto a ruptured corporate fusion conduit.',
    glyph: 'H',
    fg: { r: 255, g: 72, b: 110 },
    kind: 'enemy',
    hostile: true,
    cybernetic: true,
    hp: 95,
    maxHp: 95,
    attack: 20,
    defense: 7,
    aggroRange: 11,
    lootCryptos: 95,
    onHitStatus: { kind: 'burn', turns: 4, chance: 0.5 },
    meatDrop: {
      name: 'Null-Core Hydra Heart',
      description: 'Radiant B4 crimson organ pulsing with ultra-rich umami resonance.',
      fg: { r: 255, g: 95, b: 135 },
      baseValue: 240,
      tier: 3,
    },
  },
  abyssal_sovereign: {
    name: 'Abyssal Sovereign',
    description: 'An impossibly rare golden-veined apex organism pulsing like a living reactor core.',
    glyph: 'Ω',
    fg: { r: 255, g: 205, b: 85 },
    kind: 'enemy',
    hostile: true,
    hp: 130,
    maxHp: 130,
    attack: 23,
    defense: 8,
    aggroRange: 12,
    lootCryptos: 180,
    onHitStatus: { kind: 'burn', turns: 5, chance: 0.55 },
    meatDrop: {
      name: 'Sovereign Prime Roe',
      description: 'Priceless golden B4 caviar coveted by megacorp boardroom billionaires.',
      fg: { r: 255, g: 220, b: 95 },
      baseValue: 380,
      tier: 3,
    },
  },
};

export function spawnNpc(
  templateId: NpcTemplateId,
  x: number,
  y: number,
  z: number,
  overrides?: Partial<Entity>
): Entity {
  const tpl = NPC_TEMPLATES[templateId];
  return {
    id: `${templateId}@${z},${x},${y}`,
    ...tpl,
    fg: { ...tpl.fg },
    dialogue: tpl.dialogue ? [...tpl.dialogue] : undefined,
    x,
    y,
    z,
    ...overrides,
  };
}
