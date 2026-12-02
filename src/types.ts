export type TileKind =
  | 'empty'
  | 'asphalt'
  | 'sidewalk'
  | 'floor'
  | 'carpet'
  | 'wall'
  | 'window'
  | 'door_closed'
  | 'door_open'
  | 'hatch_closed'
  | 'hatch_open'
  | 'bed'
  | 'counter'
  | 'stairs_up'
  | 'stairs_down'
  | 'manhole'
  | 'water'
  | 'landing'
  | 'streetlamp'
  | 'terminal'
  | 'stash'
  | 'railing'
  | 'neon_sign'
  | 'hvac'
  | 'hazard_acid'
  | 'hazard_shock'
  | 'hazard_steam';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface Tile {
  kind: TileKind;
  glyph: string;
  fg: RGB;
  bg?: RGB;
  walkable: boolean;
  blocksLight: boolean;
  name: string;
  description: string;
  indoor: boolean;
  /** Optional explicit destination Z-level for manholes / deep shafts */
  targetZ?: number;
}

export interface LightSource {
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number;
  color: RGB;
  flicker?: boolean;
  /** Optional directional cone unit vector + min dot product (cos of half-angle) */
  dirX?: number;
  dirY?: number;
  coneCos?: number;
}

export interface MeatDropSpec {
  name: string;
  description: string;
  fg: RGB;
  baseValue: number;
  tier: 1 | 2 | 3;
}

export interface Entity {
  id: string;
  name: string;
  description: string;
  glyph: string;
  fg: RGB;
  x: number;
  y: number;
  z: number;
  kind: 'player' | 'receptionist' | 'citizen' | 'guest' | 'drone' | 'enemy';
  aiTimer?: number;
  homeX?: number;
  homeY?: number;
  dialogue?: string[];
  hostile?: boolean;
  hp?: number;
  maxHp?: number;
  attack?: number;
  defense?: number;
  aggroRange?: number;
  lootCryptos?: number;
  meatDrop?: MeatDropSpec;
  restaurantId?: string;
  vendorShop?: boolean;
  hitFlash?: number;
  /** True for drones, cyborgs, and bio-cybernetic horrors (extra vulnerable to EMP/Taser) */
  cybernetic?: boolean;
  /** Tactical status effect durations (turns remaining) */
  stunnedTurns?: number;
  frozenTurns?: number;
  blindedTurns?: number;
  nettedTurns?: number;
  /** Optional status effect inflicted on player when this enemy lands a melee hit */
  onHitStatus?: { kind: PlayerStatusKind; turns: number; chance: number };
}

export type VehicleKind = 'taxi' | 'cruiser' | 'truck' | 'bike' | 'train';

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  name: string;
  description: string;
  x: number; // top-left x (float for smooth movement)
  y: number; // top-left y (float for smooth movement)
  z: number;
  width: number;
  height: number;
  dx: number; // +1 east, -1 west, 0 none
  dy: number; // +1 south, -1 north, 0 none
  speed: number; // tiles per second
  bodyColor: RGB;
  chassisBg: RGB;
  glassColor: RGB;
  trimColor: RGB;
}

export type ItemCategory =
  | 'consumable'
  | 'weapon'
  | 'ranged'
  | 'tactical'
  | 'ammo'
  | 'armor'
  | 'currency'
  | 'keycard'
  | 'meat'
  | 'cooler'
  | 'junk';

export type WeaponCutStyle = 'blunt' | 'standard' | 'precision' | 'thermal';
export type CutQuality = 'mangled' | 'standard' | 'clean' | 'seared';
export type TacticalToolKind = 'emp' | 'flashbang' | 'cryo';
export type RangedWeaponKind = 'taser' | 'harpoon';
export type PlayerStatusKind = 'acid' | 'shock' | 'burn';

export interface PlayerStatusState {
  acidTurns: number;
  shockTurns: number;
  burnTurns: number;
}

export interface Item {
  id: string;
  name: string;
  description: string;
  glyph: string;
  fg: RGB;
  category: ItemCategory;
  healHp?: number;
  attackBonus?: number;
  defenseBonus?: number;
  cryptoValue?: number;
  equipped?: boolean;
  /** Weapon harvesting style (determines meat cut quality) */
  cutStyle?: WeaponCutStyle;
  /** Tactical throwable tool metadata */
  tacticalKind?: TacticalToolKind;
  charges?: number;
  maxCharges?: number;
  aoeRadius?: number;
  /** Ranged weapon metadata */
  rangedKind?: RangedWeaponKind;
  range?: number;
  ammo?: number;
  maxAmmo?: number;
  rangedDamage?: number;
  /** Ammo pack reload amount */
  ammoAmount?: number;
  /** Cooling gear decay multiplier (e.g. 0.5 = 50% slower freshness decay) */
  decayMultiplier?: number;
  /** Neuro-Blocker duration in turns (suppresses Cyberpsycho penalty & glitches) */
  neuroBlockerTurns?: number;
  /** Player status effects cured when this consumable is used */
  curesStatuses?: PlayerStatusKind[];
  /** Harvested sashimi meat metadata */
  freshness?: number;
  maxFreshness?: number;
  decayPerTurn?: number;
  cutQuality?: CutQuality;
  baseMeatValue?: number;
  meatTier?: 1 | 2 | 3;
  /** Set when meat was chilled by a Cryo-Capsule for slower decay */
  cryoChilled?: boolean;
}

export interface TargetingState {
  slotIdx: number;
  item: Item;
  targetX: number;
  targetY: number;
  range: number;
  aoeRadius: number;
}

export interface CombatVfx {
  kind: 'beam' | 'blast';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z: number;
  radius: number;
  color: RGB;
  life: number;
  maxLife: number;
}

export interface ContractSpec {
  id: string;
  restaurantId: string;
  restaurantName: string;
  targetMeatName: string;
  minFreshness: number;
  requiresCleanCut: boolean;
  bonusCryptos: number;
  bonusRep: number;
}

export interface WorldItem {
  item: Item;
  x: number;
  y: number;
  z: number;
}

export type RestaurantTier = 1 | 2 | 3 | 4;

export interface RestaurantSpec {
  id: string;
  name: string;
  tier: RestaurantTier;
  chefName: string;
  minReputation: number;
  minFreshness: number;
  minMeatTier: 1 | 2 | 3;
  requiresCleanCut: boolean;
  priceMultiplier: number;
  repPerDelivery: number;
  greeting: string;
}

export type PlayerArchetypeId = 'gutter_runner' | 'chrome_butcher' | 'cryo_courier' | 'street_tank';

export interface PlayerArchetype {
  id: PlayerArchetypeId;
  name: string;
  description: string;
  hp: number;
  baseAttack: number;
  baseDefense: number;
  cryptos: number;
  startingItems: string[];
}

export interface BestiaryProgressRecord {
  seen: boolean;
  harvestedCount: number;
  bestCut?: CutQuality;
}

export type CyberwareSlot = 'optics' | 'nervous' | 'arms' | 'torso';

export type CyberwareId =
  | 'gourmet_scanner'
  | 'lowlight_optics'
  | 'bio_thermal'
  | 'synaptic_evade'
  | 'adrenaline_surge'
  | 'micro_sandevistan'
  | 'servo_wrists'
  | 'mantis_blades'
  | 'thermal_edge_injector'
  | 'internal_cryo_pouch'
  | 'titanium_weave'
  | 'biotoxin_scrubber';

export type InstalledCyberware = Partial<Record<CyberwareSlot, CyberwareId>>;

export interface CyberwareSpec {
  id: CyberwareId;
  slot: CyberwareSlot;
  name: string;
  tier: 1 | 2 | 3;
  price: number;
  minRep: number;
  humanityCost: number;
  shortTag: string;
  description: string;
}

export interface SaveSlotData {
  id: string;
  playerName: string;
  archetypeId: PlayerArchetypeId;
  savedAt: number;
  playerPos: { x: number; y: number; z: number };
  stats: PlayerStats;
  inventory: Item[];
  activeContract: ContractSpec;
  fovEnabled: boolean;
  rainEnabled: boolean;
  /** Opened doors/hatches as "z,x,y" keys */
  openedTiles: string[];
  /** Defeated enemy IDs so dead enemies stay dead on reload */
  defeatedEnemyIds: string[];
  /** Ground items snapshot */
  worldItems: WorldItem[];
  /** Whether the Hunter's Bio-Codex (Bestiary) has been purchased */
  bestiaryUnlocked?: boolean;
  /** Discovered & harvested creature records */
  bestiaryProgress?: Record<string, BestiaryProgressRecord>;
  /** Seed used for procedural underground sewer generation */
  worldSeed?: number;
  /** Weapons stored in Capsule Pod 1F-05 Weapon Stash */
  podStash?: Item[];
  /** Installed Ripperdoc Cyberware implants per body slot */
  cyberware?: InstalledCyberware;
  /** Remaining turns of active Neuro-Blocker suppression */
  neuroBlockerTurns?: number;
  /** Active player status effects (Acid/Poison, Shock/Stun, Radiation/Burn) */
  playerStatuses?: PlayerStatusState;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  baseAttack: number;
  baseDefense: number;
  attack: number;
  defense: number;
  cryptos: number;
  reputation: number;
  deliveries: number;
}

export interface LogMessage {
  text: string;
  tone?: 'normal' | 'highlight' | 'info' | 'danger';
}

export type LogFn = (text: string, tone?: LogMessage['tone']) => void;

export interface DistrictZone {
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface WorldData {
  seed: number;
  width: number;
  height: number;
  levels: number;
  levelNames: string[];
  districts: DistrictZone[];
  tiles: Tile[][][]; // [z][y][x]
  lights: LightSource[];
  entities: Entity[];
  vehicles: Vehicle[];
  items: WorldItem[];
}
