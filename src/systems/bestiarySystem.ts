import { NPC_TEMPLATES, NpcTemplateId } from '../data/npcs';
import { BestiaryProgressRecord, CutQuality, Entity, LogFn, RGB } from '../types';
import { B2_Z, B3_Z, B4_Z } from '../world/tiles';

export interface BestiaryEntry {
  templateId: NpcTemplateId;
  name: string;
  description: string;
  glyph: string;
  fg: RGB;
  habitatZ: number;
  habitatLabel: string;
  habitatDetail: string;
  meatName: string;
  meatTier: 1 | 2 | 3;
  baseMeatValue: number;
  hp: number;
  attack: number;
  defense: number;
  bestWeaponTip: string;
  altWeaponTip: string;
}

interface CreatureMeta {
  templateId: NpcTemplateId;
  habitatZ: number;
  habitatLabel: string;
  habitatDetail: string;
  bestWeaponTip: string;
  altWeaponTip: string;
}

const CREATURE_META: CreatureMeta[] = [
  // B2 — Upper Sewers
  {
    templateId: 'chrome_rat',
    habitatZ: B2_Z,
    habitatLabel: 'B2 — Upper Sewers',
    habitatDetail: 'Drainage corridors & manhole tunnels',
    bestWeaponTip: 'Monowire Blade (Clean Cut 1.35×)',
    altWeaponTip: 'Avoid blunt weapons (Mangled 0.75×)',
  },
  {
    templateId: 'toxic_slime',
    habitatZ: B2_Z,
    habitatLabel: 'B2 — Upper Sewers',
    habitatDetail: 'Murky sewer canals & slime pools',
    bestWeaponTip: 'Monowire Blade (Clean Cut 1.35×)',
    altWeaponTip: 'Thermal Katana seals jelly (-35% decay)',
  },
  {
    templateId: 'bloat_gator',
    habitatZ: B2_Z,
    habitatLabel: 'B2 — Upper Sewers',
    habitatDetail: 'Deep B2 flood channels & canal junctions',
    bestWeaponTip: 'Monowire Blade (Clean Cut 1.35×)',
    altWeaponTip: 'Thermal Katana (Seared 1.25×, slower decay)',
  },
  // B3 — Abyssal Sump
  {
    templateId: 'wire_leech',
    habitatZ: B3_Z,
    habitatLabel: 'B3 — Abyssal Sump',
    habitatDetail: 'Flooded bioluminescent sump chambers',
    bestWeaponTip: 'Void Monoblade / Monowire (Clean 1.35×)',
    altWeaponTip: 'Thermal Katana (Seared 1.25×, -35% decay)',
  },
  {
    templateId: 'spore_walker',
    habitatZ: B3_Z,
    habitatLabel: 'B3 — Abyssal Sump',
    habitatDetail: 'Fungal caverns & damp B3 grottos',
    bestWeaponTip: 'Void Monoblade / Monowire (Clean 1.35×)',
    altWeaponTip: 'Thermal Katana (Seared 1.25×, -35% decay)',
  },
  {
    templateId: 'glass_chimera',
    habitatZ: B3_Z,
    habitatLabel: 'B3 — Abyssal Sump',
    habitatDetail: 'Deep sump ruins & surveillance nests',
    bestWeaponTip: 'Void Monoblade (Clean 1.35×, Kuro-Neko Req)',
    altWeaponTip: 'Thermal Katana (Seared 1.25× + Cryo Case)',
  },
  {
    templateId: 'sump_leviathan',
    habitatZ: B3_Z,
    habitatLabel: 'B3 — Abyssal Sump',
    habitatDetail: 'Central flooded B3 abyssal basin',
    bestWeaponTip: 'Void Monoblade / Scalpel (Clean 1.35×)',
    altWeaponTip: 'Thermal Katana + Cryo-Stasis Case for 3F Omakase',
  },
  // B4 — Bio-Reactor Trenches
  {
    templateId: 'plasma_nautilus',
    habitatZ: B4_Z,
    habitatLabel: 'B4 — Bio-Reactor Trenches',
    habitatDetail: 'Plasma-coolant canals & reactor walkways',
    bestWeaponTip: 'Singularity Scalpel / Void Blade (Clean 1.35×)',
    altWeaponTip: 'Thermal Katana + Cryo-Stasis Case for long climb',
  },
  {
    templateId: 'cryo_seraph',
    habitatZ: B4_Z,
    habitatLabel: 'B4 — Bio-Reactor Trenches',
    habitatDetail: 'Frozen coolant vats & outer B4 trenches',
    bestWeaponTip: 'Singularity Scalpel / Void Blade (Clean 1.35×)',
    altWeaponTip: 'Thermal Katana (Seared 1.25×, -35% decay)',
  },
  {
    templateId: 'null_hydra',
    habitatZ: B4_Z,
    habitatLabel: 'B4 — Bio-Reactor Trenches',
    habitatDetail: 'Ruptured fusion conduits in inner B4',
    bestWeaponTip: 'Singularity Scalpel (Clean 1.35×, max payout)',
    altWeaponTip: 'Thermal Katana + Cryo-Stasis Case for 3F Apex',
  },
  {
    templateId: 'abyssal_sovereign',
    habitatZ: B4_Z,
    habitatLabel: 'B4 — Bio-Reactor Trenches',
    habitatDetail: 'Core Bio-Reactor Sanctum (deepest B4)',
    bestWeaponTip: 'Singularity Scalpel (Clean 1.35×) + Cryo Case',
    altWeaponTip: 'Deliver ≥85% fresh to 3F Apex Omakase (2.1× +30%)',
  },
];

export const BESTIARY_CATALOG: BestiaryEntry[] = CREATURE_META.map((meta) => {
  const tpl = NPC_TEMPLATES[meta.templateId];
  const meat = tpl.meatDrop;
  return {
    templateId: meta.templateId,
    name: tpl.name,
    description: tpl.description,
    glyph: tpl.glyph,
    fg: { ...tpl.fg },
    habitatZ: meta.habitatZ,
    habitatLabel: meta.habitatLabel,
    habitatDetail: meta.habitatDetail,
    meatName: meat?.name ?? 'Unknown Cut',
    meatTier: meat?.tier ?? 1,
    baseMeatValue: meat?.baseValue ?? 0,
    hp: tpl.maxHp ?? tpl.hp ?? 10,
    attack: tpl.attack ?? 5,
    defense: tpl.defense ?? 0,
    bestWeaponTip: meta.bestWeaponTip,
    altWeaponTip: meta.altWeaponTip,
  };
});

const CUT_RANK: Record<CutQuality, number> = {
  mangled: 1,
  standard: 2,
  seared: 3,
  clean: 4,
};

/**
 * Extracts the NPC template ID from a spawned entity ID (`templateId@z,x,y`).
 */
export function extractTemplateId(entity: Entity): NpcTemplateId | null {
  const raw = entity.id.split('@')[0] as NpcTemplateId;
  if (raw in NPC_TEMPLATES) return raw;
  // Fallback: match by name
  const match = BESTIARY_CATALOG.find((e) => e.name === entity.name);
  return match ? match.templateId : null;
}

export class BestiarySystem {
  public unlocked = false;
  private progress: Record<string, BestiaryProgressRecord> = {};

  public reset(): void {
    this.unlocked = false;
    this.progress = {};
  }

  public loadState(unlocked: boolean, progress?: Record<string, BestiaryProgressRecord>): void {
    this.unlocked = unlocked;
    this.progress = {};
    if (progress) {
      for (const [k, v] of Object.entries(progress)) {
        this.progress[k] = {
          seen: Boolean(v.seen),
          harvestedCount: v.harvestedCount ?? 0,
          bestCut: v.bestCut,
        };
      }
    }
  }

  public exportState(): { unlocked: boolean; progress: Record<string, BestiaryProgressRecord> } {
    const copy: Record<string, BestiaryProgressRecord> = {};
    for (const [k, v] of Object.entries(this.progress)) {
      copy[k] = { ...v };
    }
    return { unlocked: this.unlocked, progress: copy };
  }

  public getProgress(templateId: NpcTemplateId): BestiaryProgressRecord {
    return this.progress[templateId] ?? { seen: false, harvestedCount: 0 };
  }

  public getCounts(): { discovered: number; harvested: number; total: number } {
    let discovered = 0;
    let harvested = 0;
    for (const entry of BESTIARY_CATALOG) {
      const rec = this.progress[entry.templateId];
      if (rec?.seen) discovered++;
      if (rec && rec.harvestedCount > 0) harvested++;
    }
    return { discovered, harvested, total: BESTIARY_CATALOG.length };
  }

  /**
   * Unlocks a harvestable creature in the Bestiary upon direct combat contact
   * (either attacking the creature or being struck by it).
   * Returns true if this was the creature's first combat encounter.
   */
  public recordCombatEncounter(entity: Entity, log?: LogFn): boolean {
    if (!entity.meatDrop) return false;
    const tplId = extractTemplateId(entity);
    if (!tplId) return false;

    const existing = this.progress[tplId];
    if (existing?.seen) return false;

    this.progress[tplId] = {
      seen: true,
      harvestedCount: existing?.harvestedCount ?? 0,
      bestCut: existing?.bestCut,
    };

    if (this.unlocked && log) {
      log(`Bio-Codex logged new creature from combat: ${entity.name}! Press B to inspect.`, 'info');
    }
    return true;
  }

  /**
   * Records a harvested creature and updates the best cut quality achieved for it.
   */
  public recordHarvest(entity: Entity, cutQuality: CutQuality): void {
    if (!entity.meatDrop) return;
    const tplId = extractTemplateId(entity);
    if (!tplId) return;

    const prev = this.progress[tplId] ?? { seen: true, harvestedCount: 0 };
    const prevRank = prev.bestCut ? CUT_RANK[prev.bestCut] : 0;
    const nextBest = CUT_RANK[cutQuality] >= prevRank ? cutQuality : prev.bestCut;

    this.progress[tplId] = {
      seen: true,
      harvestedCount: prev.harvestedCount + 1,
      bestCut: nextBest,
    };
  }
}
