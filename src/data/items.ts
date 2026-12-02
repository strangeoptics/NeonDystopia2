import { Item, WorldItem } from '../types';

export type ItemTemplateId =
  | 'hotel_keycard'
  | 'neon_trenchcoat'
  | 'synth_stim'
  | 'neuro_blocker'
  | 'antitox_stim'
  | 'rad_cleanse'
  | 'street_stimpack'
  | 'med_injector'
  | 'abyss_nano_vial'
  | 'ramen_bowl'
  | 'shock_baton'
  | 'pipe_wrench'
  | 'monowire_blade'
  | 'thermal_katana'
  | 'void_monoblade'
  | 'singularity_scalpel'
  | 'subdermal_kevlar'
  | 'biomesh_exosuit'
  | 'reactor_aegis'
  | 'insulated_cooler'
  | 'cryo_case'
  | 'corp_shard'
  | 'emp_grenade'
  | 'flashbang'
  | 'cryo_capsule'
  | 'taser_pistol'
  | 'harpoon_net'
  | 'ammo_cell';

type ItemBlueprint = Omit<Item, 'id'>;

export const ITEM_TEMPLATES: Record<ItemTemplateId, ItemBlueprint> = {
  hotel_keycard: {
    name: 'Capsule Keycard',
    description: 'Keycard for Pod 1F-05 at the Capsule Hotel.',
    glyph: '≡',
    fg: { r: 92, g: 225, b: 255 },
    category: 'keycard',
  },
  neon_trenchcoat: {
    name: 'Neon Trenchcoat',
    description: 'Rainproof synthetic trenchcoat with light kevlar lining (+2 Defense).',
    glyph: '[',
    fg: { r: 195, g: 130, b: 255 },
    category: 'armor',
    defenseBonus: 2,
  },
  subdermal_kevlar: {
    name: 'Subdermal Kevlar',
    description: 'Military-grade ballistic weave vest (+4 Defense).',
    glyph: '[',
    fg: { r: 110, g: 185, b: 255 },
    category: 'armor',
    defenseBonus: 4,
  },
  biomesh_exosuit: {
    name: 'Bio-Mesh Exosuit',
    description: 'Self-sealing vat-grown armor weave recovered from the deep sump (+7 Defense).',
    glyph: '[',
    fg: { r: 110, g: 255, b: 225 },
    category: 'armor',
    defenseBonus: 7,
  },
  synth_stim: {
    name: 'Synth-Stim',
    description: 'Disposable auto-injector of street adrenaline (+25 HP).',
    glyph: '!',
    fg: { r: 88, g: 245, b: 120 },
    category: 'consumable',
    healHp: 25,
  },
  neuro_blocker: {
    name: 'Neuro-Blocker',
    description: 'Immunosuppressant ampoule that suppresses the -20% Cyberpsycho luxury sale penalty & HUD glitches for 60 turns.',
    glyph: '!',
    fg: { r: 168, g: 135, b: 255 },
    category: 'consumable',
    neuroBlockerTurns: 60,
  },
  antitox_stim: {
    name: 'Antitox Stim',
    description: 'Military-grade chemical purge injector (+35 HP · Cures Acid/Poison & Shock).',
    glyph: '!',
    fg: { r: 105, g: 255, b: 140 },
    category: 'consumable',
    healHp: 35,
    curesStatuses: ['acid', 'shock'],
  },
  rad_cleanse: {
    name: 'Rad-Cleanse Ampoule',
    description: 'Chelation & cryo-burn neutralizer (+20 HP · Cures Radiation/Burn & Acid).',
    glyph: '!',
    fg: { r: 255, g: 185, b: 92 },
    category: 'consumable',
    healHp: 20,
    curesStatuses: ['burn', 'acid'],
  },
  street_stimpack: {
    name: 'Street Stimpack',
    description: 'Unlabeled night-market booster vial (+35 HP).',
    glyph: '!',
    fg: { r: 88, g: 245, b: 120 },
    category: 'consumable',
    healHp: 35,
  },
  med_injector: {
    name: 'Med-Injector',
    description: 'Clinical-grade trauma nano-gel injector (+45 HP).',
    glyph: '!',
    fg: { r: 80, g: 255, b: 175 },
    category: 'consumable',
    healHp: 45,
  },
  abyss_nano_vial: {
    name: 'Abyssal Nano-Vial',
    description: 'Glowing bio-luminescent restorative serum (+60 HP · Purges Acid, Shock & Rad/Burn).',
    glyph: '!',
    fg: { r: 120, g: 255, b: 235 },
    category: 'consumable',
    healHp: 60,
    curesStatuses: ['acid', 'shock', 'burn'],
  },
  ramen_bowl: {
    name: 'Hot Ramen Bowl',
    description: 'Steaming synthetic miso noodles with chili oil (+30 HP).',
    glyph: '%',
    fg: { r: 255, g: 175, b: 68 },
    category: 'consumable',
    healHp: 30,
  },
  shock_baton: {
    name: 'Shock Baton',
    description: 'Compact stun baton humming with static charge (+3 Attack · Blunt).',
    glyph: '/',
    fg: { r: 92, g: 225, b: 255 },
    category: 'weapon',
    attackBonus: 3,
    cutStyle: 'blunt',
  },
  pipe_wrench: {
    name: 'Pneumatic Pipe Wrench',
    description: 'Hydraulic salvage tool hits like a sledgehammer (+4 Attack · Blunt).',
    glyph: '/',
    fg: { r: 225, g: 168, b: 85 },
    category: 'weapon',
    attackBonus: 4,
    cutStyle: 'blunt',
  },
  monowire_blade: {
    name: 'Monowire Blade',
    description: 'Razor-sharp corporate prototype blade hidden on the rooftop (+5 Attack · Precision Cut).',
    glyph: '/',
    fg: { r: 255, g: 95, b: 205 },
    category: 'weapon',
    attackBonus: 5,
    cutStyle: 'precision',
  },
  thermal_katana: {
    name: 'Thermal Katana',
    description: 'High-frequency heated blade stashed in the metro (+6 Attack · Seared Cut, slower decay).',
    glyph: '/',
    fg: { r: 255, g: 120, b: 64 },
    category: 'weapon',
    attackBonus: 6,
    cutStyle: 'thermal',
  },
  void_monoblade: {
    name: 'Void-Edge Monoblade',
    description: 'Experimental black-chrome blade humming with abyssal resonance (+9 Attack · Precision Cut).',
    glyph: '/',
    fg: { r: 255, g: 85, b: 215 },
    category: 'weapon',
    attackBonus: 9,
    cutStyle: 'precision',
  },
  singularity_scalpel: {
    name: 'Singularity Scalpel',
    description: 'Zero-micron molecular sushi blade prized by master chefs (+13 Attack · Precision Cut).',
    glyph: '/',
    fg: { r: 255, g: 215, b: 92 },
    category: 'weapon',
    attackBonus: 13,
    cutStyle: 'precision',
  },
  reactor_aegis: {
    name: 'Reactor Aegis Suit',
    description: 'Radiation-shielded cryo-exosuit salvaged from the B4 bio-reactor trenches (+10 Defense).',
    glyph: '[',
    fg: { r: 105, g: 235, b: 255 },
    category: 'armor',
    defenseBonus: 10,
  },
  insulated_cooler: {
    name: 'Insulated Cooler Bag',
    description: 'Foil-lined courier thermal bag that cuts carried meat decay by 50%.',
    glyph: '=',
    fg: { r: 165, g: 235, b: 245 },
    category: 'cooler',
    decayMultiplier: 0.5,
  },
  cryo_case: {
    name: 'Cryo-Stasis Case',
    description: 'Pressurized liquid-nitrogen sashimi briefcase that cuts meat decay by 80%!',
    glyph: '=',
    fg: { r: 90, g: 225, b: 255 },
    category: 'cooler',
    decayMultiplier: 0.2,
  },
  corp_shard: {
    name: 'Corp Data Shard',
    description: 'An encrypted Arasaka memory shard humming faintly in the courtyard.',
    glyph: '?',
    fg: { r: 95, g: 235, b: 255 },
    category: 'keycard',
  },
  emp_grenade: {
    name: 'EMP Grenade',
    description: 'Electromagnetic pulse charge (AoE r=2). Stuns cyber-enemies & drones for 5t (+16 EMP dmg) and shocks organics for 2t.',
    glyph: '*',
    fg: { r: 85, g: 215, b: 255 },
    category: 'tactical',
    tacticalKind: 'emp',
    range: 7,
    aoeRadius: 2,
    charges: 2,
    maxCharges: 5,
  },
  flashbang: {
    name: 'Flashbang',
    description: 'Concussion strobe grenade (AoE r=2). Blinds & disorients all enemies in blast radius for 4t.',
    glyph: '*',
    fg: { r: 255, g: 245, b: 140 },
    category: 'tactical',
    tacticalKind: 'flashbang',
    range: 7,
    aoeRadius: 2,
    charges: 2,
    maxCharges: 5,
  },
  cryo_capsule: {
    name: 'Cryo-Capsule',
    description: 'Pressurized liquid-nitrogen canister (AoE r=2). Freezes enemies 4t (8 dmg) & chills meat to cut decay by 40%.',
    glyph: '*',
    fg: { r: 130, g: 240, b: 255 },
    category: 'tactical',
    tacticalKind: 'cryo',
    range: 7,
    aoeRadius: 2,
    charges: 2,
    maxCharges: 5,
  },
  taser_pistol: {
    name: 'Taser Pistol',
    description: 'Compact arc-dart sidearm (Range 6, 9 dmg, +4 vs Cyber, Stun 2t). Ranged kills yield Mangled Cut.',
    glyph: '⌐',
    fg: { r: 95, g: 225, b: 255 },
    category: 'ranged',
    rangedKind: 'taser',
    range: 6,
    ammo: 6,
    maxAmmo: 6,
    rangedDamage: 9,
    cutStyle: 'blunt',
  },
  harpoon_net: {
    name: 'Harpoon Net-Gun',
    description: 'Pneumatic tether launcher (Range 7, 13 dmg, Immobilizes 4t). Ranged kills yield Mangled Cut.',
    glyph: '}',
    fg: { r: 240, g: 185, b: 82 },
    category: 'ranged',
    rangedKind: 'harpoon',
    range: 7,
    ammo: 4,
    maxAmmo: 4,
    rangedDamage: 13,
    cutStyle: 'blunt',
  },
  ammo_cell: {
    name: 'Tactical Ammo Cell',
    description: 'Universal micro-charge & tether reload pack (+4 ammo to a carried ranged weapon).',
    glyph: ':',
    fg: { r: 245, g: 210, b: 95 },
    category: 'ammo',
    ammoAmount: 4,
  },
};

let nextItemUid = 1;

export function createItem(templateId: ItemTemplateId, overrides?: Partial<Item>): Item {
  const tpl = ITEM_TEMPLATES[templateId];
  return {
    id: `${templateId}-${nextItemUid++}`,
    ...tpl,
    fg: { ...tpl.fg },
    ...overrides,
  };
}

export function spawnItem(
  templateId: ItemTemplateId,
  x: number,
  y: number,
  z: number,
  overrides?: Partial<Item>
): WorldItem {
  return { x, y, z, item: createItem(templateId, overrides) };
}

export function spawnCredchip(
  amount: number,
  x: number,
  y: number,
  z: number,
  name?: string,
  description?: string
): WorldItem {
  return {
    x,
    y,
    z,
    item: {
      id: `credchip-${nextItemUid++}`,
      name: name ?? `Credchip (${amount} Cryptos)`,
      description: description ?? `A scratched plastic credstick worth ${amount} Cryptos.`,
      glyph: '$',
      fg: { r: 255, g: 220, b: 64 },
      category: 'currency',
      cryptoValue: amount,
    },
  };
}
