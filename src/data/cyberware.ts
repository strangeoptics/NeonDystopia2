import { CyberwareId, CyberwareSlot, CyberwareSpec } from '../types';

export const CYBERWARE_SLOT_LABELS: Record<CyberwareSlot, string> = {
  optics: 'Optics (Head)',
  nervous: 'Nervous System',
  arms: 'Arms / Chrome',
  torso: 'Torso / Organs',
};

export const CYBERWARE_SLOTS: CyberwareSlot[] = ['optics', 'nervous', 'arms', 'torso'];

export const CYBERWARE_CATALOG: Record<CyberwareId, CyberwareSpec> = {
  // --- OPTICS ---
  gourmet_scanner: {
    id: 'gourmet_scanner',
    slot: 'optics',
    name: 'Gourmet-Scanner HUD',
    tier: 1,
    price: 45,
    minRep: 0,
    humanityCost: 15,
    shortTag: 'Contract & Value HUD',
    description: 'Highlights active contract targets and estimated Clean-Cut meat value in Mouseview.',
  },
  lowlight_optics: {
    id: 'lowlight_optics',
    slot: 'optics',
    name: 'Abyssal Low-Light Optics',
    tier: 2,
    price: 95,
    minRep: 2,
    humanityCost: 25,
    shortTag: '+4 FOV Radius',
    description: 'Night-amplifying ocular lenses extending FOV radius by +4 tiles in deep tunnels.',
  },
  bio_thermal: {
    id: 'bio_thermal',
    slot: 'optics',
    name: 'Kiroshi Bio-Thermal v2',
    tier: 3,
    price: 180,
    minRep: 5,
    humanityCost: 35,
    shortTag: 'Wall Thermal (9t) +2 FOV',
    description: 'Detects hostile heat signatures through walls within 9 tiles and adds +2 FOV radius.',
  },

  // --- NERVOUS SYSTEM ---
  synaptic_evade: {
    id: 'synaptic_evade',
    slot: 'nervous',
    name: 'Synaptic Evade',
    tier: 1,
    price: 55,
    minRep: 0,
    humanityCost: 15,
    shortTag: '15% Dodge · +8% Crit',
    description: 'Reflex co-processor granting 15% melee dodge chance and +8% critical strike chance.',
  },
  adrenaline_surge: {
    id: 'adrenaline_surge',
    slot: 'nervous',
    name: 'Adrenaline Surge',
    tier: 2,
    price: 110,
    minRep: 2,
    humanityCost: 25,
    shortTag: 'Auto-Save <30% HP',
    description: 'Once per night below 30% HP: restores +25 HP & +4 ATK for 5 turns. Resets on Pod sleep.',
  },
  micro_sandevistan: {
    id: 'micro_sandevistan',
    slot: 'nervous',
    name: 'Micro-Sandevistan',
    tier: 3,
    price: 220,
    minRep: 6,
    humanityCost: 35,
    shortTag: 'Active (Q): 3t Freeze',
    description: 'Press Q to enter time-dilation: enemies freeze for 3 turns (25t cooldown; resets on Pod sleep).',
  },

  // --- ARMS / HARVESTING CHROME ---
  servo_wrists: {
    id: 'servo_wrists',
    slot: 'arms',
    name: 'Precision Servo-Wrists',
    tier: 1,
    price: 60,
    minRep: 0,
    humanityCost: 15,
    shortTag: '+2 ATK · +15% Clean Sale',
    description: 'Micro-stabilized wrists granting +2 ATK and +15% payout on Clean and Seared cuts.',
  },
  mantis_blades: {
    id: 'mantis_blades',
    slot: 'arms',
    name: 'Subdermal Mantis Blades',
    tier: 2,
    price: 135,
    minRep: 4,
    humanityCost: 25,
    shortTag: '+5 ATK · Always Clean Cut',
    description: 'Retractable forearm blades granting +5 ATK and guaranteed Clean Cuts without a weapon slot.',
  },
  thermal_edge_injector: {
    id: 'thermal_edge_injector',
    slot: 'arms',
    name: 'Thermal-Edge Injector',
    tier: 3,
    price: 210,
    minRep: 8,
    humanityCost: 35,
    shortTag: '+3 ATK · Slow-Decay Clean',
    description: 'Seals Clean Cuts with micro-thermal pulses: full 1.35× value with -35% slower freshness decay.',
  },

  // --- TORSO / ORGANS ---
  internal_cryo_pouch: {
    id: 'internal_cryo_pouch',
    slot: 'torso',
    name: 'Internal Cryo-Pouch',
    tier: 1,
    price: 70,
    minRep: 0,
    humanityCost: 15,
    shortTag: '-45% Meat Decay',
    description: 'Subdermal refrigerated cavity slowing meat decay by 45% without using an inventory slot.',
  },
  titanium_weave: {
    id: 'titanium_weave',
    slot: 'torso',
    name: 'Subdermal Titanium Weave',
    tier: 2,
    price: 125,
    minRep: 3,
    humanityCost: 25,
    shortTag: '+4 DEF · +25 Max HP',
    description: 'Reinforced ballistic subdermal lattice adding +4 Defense and +25 Maximum HP.',
  },
  biotoxin_scrubber: {
    id: 'biotoxin_scrubber',
    slot: 'torso',
    name: 'Bio-Toxin Scrubber',
    tier: 3,
    price: 190,
    minRep: 6,
    humanityCost: 35,
    shortTag: '-20% Beast Dmg · +35% Stims',
    description: 'Filters underground mutagens (-20% damage from B2–B4 beasts) and boosts stim healing by +35%.',
  },
};

export const CYBERWARE_LIST: CyberwareSpec[] = Object.values(CYBERWARE_CATALOG);
