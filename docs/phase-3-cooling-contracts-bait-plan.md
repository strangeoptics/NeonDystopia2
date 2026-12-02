# Phase 3 Plan — Cooling Gear, Shop Upgrades, Special Contracts & Meat Bait

## Goal

Complete the **"Gutter to Gourmet"** progression loop with three synergistic systems:
1. **Cooling Gear & Black-Market Shop**: Buyable `Insulated Cooler Bag` (`-50%` decay) and `Cryo-Stasis Case` (`-80%` decay), plus precision blades and stims from **Ripperdoc Vance** (`1F` Clinic) and **Chef Goro** (`GF` Gutter-Cart).
2. **Special Restaurant Contracts**: Active reputation-scaled delivery orders displayed in the HUD that award large bonus Cryptos & Reputation upon completion and automatically roll the next tier contract.
3. **Dropped Meat as Tactical Bait**: Dropping spoiled (or fresh) meat (`x`) onto the ground lures nearby underground creatures (`meatDrop` beasts/horrors) to divert and devour the bait instead of chasing the player.

---

## Architecture & File Changes

### 1. Types (`src/types.ts`)
- Extend `ItemCategory` with `'cooler'`.
- Add `decayMultiplier?: number` to `Item` (for cooling gear).
- Add `ContractSpec` (`id`, `restaurantId`, `restaurantName`, `targetMeatName`, `minFreshness`, `requiresCleanCut`, `bonusCryptos`, `bonusRep`, `description`) and `ShopOffer` (`id`, `templateId`, `price`, `minRep?`).

### 2. Cooling Gear Catalog (`src/data/items.ts`)
- Add `insulated_cooler` (`=`, cyan-white, `decayMultiplier: 0.5`, `-50%` meat decay) and `cryo_case` (`=`, ice-cyan, `decayMultiplier: 0.2`, `-80%` meat decay).

### 3. Systems (`src/systems/`)
- `src/systems/sashimiSystem.ts`:
  - `getBestCoolerMultiplier(inventory: Item[]): { mult: number; label: string }`
  - Update `decayMeatTurn(...)` to apply the player's best cooler multiplier to carried meat!
- `src/systems/contractSystem.ts`:
  - `ContractSystem`: manages the active `ContractSpec`, auto-generates contracts matching player reputation tier (`B2` → `B3` → `B4`), and checks/completes contracts when meat is sold in `RestaurantSystem`.
- `src/systems/shopSystem.ts`:
  - `RIPPERDOC_SHOP`: Stims, Insulated Cooler Bag (`35₵`), Monowire Blade (`65₵`), Cryo-Stasis Case (`120₵`), Thermal Katana (`145₵`).
  - `buyShopOffer(offer, inventory, stats, log)`: checks Cryptos, inventory capacity, deducts cost, and adds item.
- `src/systems/npcSystem.ts`:
  - Update `runEnemyTurn`: hostile creatures with `meatDrop` smell dropped `%` meat on the floor within 6 tiles, divert toward it, and devour it on arrival (removing the item & skipping their attack on the player for that turn!).

### 4. UI & Controller (`index.html`, `src/style.css`, `src/game.ts`)
- **Active Contract** readout inside `#level-panel` (compact gold/cyan objective line).
- **Cooler Status** inside `#stats-panel` when carrying a cooler.
- **Retro ASCII Shop Overlay** (`#shop-modal`) triggered when bumping into **Ripperdoc Vance** (`d`) — buy with keys `1–5` or click, close with `Esc` or button!
- Update `AGENTS.md` with Phase 3 modules.

---

## Verification Plan
1. Run `npm run build` (`tsc && vite build`) to verify strict TypeScript compilation.
2. Verify in browser: confirm Active Contract in HUD, open Ripperdoc Vance's shop overlay, verify cooler multiplier & bait logic compile and run with zero runtime errors.
