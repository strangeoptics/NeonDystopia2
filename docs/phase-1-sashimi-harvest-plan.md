# Phase 1 Plan — Sashimi Harvest: Meat Drops, Freshness Timer & Cut Quality

## Goal

Implement the core **Sashimi Harvesting** gameplay loop for **NeonDystopia**:
1. Underground creatures (`B2`, `B3`, `B4`) drop tiered raw meat (`%`) upon defeat.
2. **Cut Quality** depends on the player's equipped weapon (`blunt`, `standard`, `precision`, `thermal`).
3. **Freshness Timer (`100% → 0%`)** decays on every player turn (both in inventory and on the ground), dynamically updating estimated Crypto value and freshness grade.
4. Clear visual feedback in the **Inventory** sidebar, **Log**, and **Mouseview**.

---

## Architecture & File Changes

### 1. Core Types (`src/types.ts`)
- Extend `ItemCategory` with `'meat'`.
- Add `CutQuality = 'mangled' | 'standard' | 'clean' | 'seared'` and `WeaponCutStyle = 'blunt' | 'standard' | 'precision' | 'thermal'`.
- Extend `Item` with optional fields:
  - `cutStyle?: WeaponCutStyle`
  - `freshness?: number`, `maxFreshness?: number`, `decayPerTurn?: number`
  - `cutQuality?: CutQuality`
  - `baseMeatValue?: number`, `meatTier?: 1 | 2 | 3`
- Extend `Entity` with optional `meatDrop?: MeatDropSpec` (`name`, `description`, `fg`, `baseValue`, `tier`).

### 2. Data Catalogs (`src/data/items.ts` & `src/data/npcs.ts`)
- Tag weapons in `ITEM_TEMPLATES` with `cutStyle`:
  - `shock_baton`, `pipe_wrench` → `'blunt'` (`Mangled Cut ×0.75`)
  - `monowire_blade`, `void_monoblade`, `singularity_scalpel` → `'precision'` (`Clean Cut ×1.35`)
  - `thermal_katana` → `'thermal'` (`Seared Cut ×1.25`, 35% slower decay)
- Add `meatDrop` definitions to all harvestable creatures across `B2`, `B3`, and `B4`:
  - **B2 (`tier: 1`)**: `chrome_rat` (12₵), `toxic_slime` (22₵), `bloat_gator` (40₵)
  - **B3 (`tier: 2`)**: `wire_leech` (55₵), `spore_walker` (70₵), `glass_chimera` (95₵), `sump_leviathan` (160₵)
  - **B4 (`tier: 3`)**: `plasma_nautilus` (140₵), `cryo_seraph` (185₵), `null_hydra` (240₵), `abyssal_sovereign` (380₵)

### 3. Sashimi System (`src/systems/sashimiSystem.ts`)
- `getCutQualityForWeapon(weapon?: Item): CutQuality`
- `createMeatItem(creature: Entity, cutQuality: CutQuality): Item`
- `getFreshnessGrade(freshness: number)`:
  - `80–100%`: **Prime** (`×1.5`)
  - `50–79%`: **Fresh** (`×1.0`)
  - `20–49%`: **Stale** (`×0.45`)
  - `0–19%`: **Spoiled** (`×0.0`)
- `calculateMeatValue(item: Item): number`
- `decayMeatTurn(inventory: Item[], worldItems: WorldItem[], log: LogFn): boolean` — decrements freshness per player turn and logs threshold warnings when carried meat becomes **Stale** or **Spoiled**.

### 4. Combat, Turn Loop & UI (`src/systems/npcSystem.ts`, `src/game.ts`, `src/style.css`)
- `NpcSystem.attackEnemy` accepts the player's equipped weapon; on creature kill, spawns the harvested `%` meat item with the computed `CutQuality`.
- `NeonDystopiaGame` ticks `decayMeatTurn()` on each player turn (movement, combat, wait, pickup, stair/manhole transition) and refreshes the Inventory panel when freshness changes.
- **Inventory UI**: Displays freshness percentage, color-coded freshness indicator, cut quality, and live estimated Crypto value (`96% · 81₵`).
- **Mouseview**: Displays full freshness grade, cut quality, and estimated Crypto value for ground meat items.

---

## Verification Plan
1. Run `npm run build` (`tsc && vite build`) to confirm strict TypeScript compliance.
2. Verify in browser: kill a sewer creature (`r` Chrome-Tooth Rat on `B2`), confirm `%` meat drop with cut quality and `100%` freshness, pick up via `G`, walk several steps and confirm freshness ticks down cleanly in the Inventory panel.
