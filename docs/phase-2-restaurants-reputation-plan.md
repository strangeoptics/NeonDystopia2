# Phase 2 Plan — Restaurants, Selling & Reputation Ladder ("Gutter to Gourmet")

## Goal

Connect the **Sashimi Harvesting** loop (Phase 1) to a 4-tier **Restaurant Economy & Reputation Progression**:
1. Place **4 distinct restaurants** across the megacity sprawl — from a shady mobile street food cart (`GF`) up to an exclusive corporate rooftop omakase (`3F`).
2. Add **Reputation (`Rep`)** and hunter **Rank** to `PlayerStats` and the `Player Stats` HUD panel.
3. Implement `RestaurantSystem` so bumping into any Chef NPC (or their counter) appraises and buys qualifying meat based on **Reputation**, **Freshness**, **Meat Tier (depth)**, and **Cut Quality**.

---

## The 4 Restaurant Tiers

| Tier | Name | Location | Min Rep | Min Freshness | Min Meat Tier | Clean Cut? | Price Mult | Rep Gain |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | **Gutter-Cart** (Mobile Stall) | `GF` Night-Market Edge (`18..20, 44..47`) | `0` | `20%` | Tier 1 (`B2+`) | No | `0.75×` | `+1` |
| **2** | **Neon-Ramen & Izakaya** | `GF` `RAMEN` Bar (`37..52, 0..6`) | `2` | `50%` | Tier 1 (`B2+`) | No | `1.05×` | `+2` |
| **3** | **Kuro-Neko Cyber-Sushi** | `1F` Above Arcade (`55..65, 8..20`) | `5` | `70%` | Tier 2 (`B3+`) | Yes (no mangled) | `1.45×` | `+3` |
| **4** | **Apex Omakase Penthouse** | `3F` Kowloon Rooftop (`71..82, 4..10`) | `10` | `85%` | Tier 2 (`B3+`, `+30%` on `B4`) | Yes (no mangled) | `2.10×` | `+5` |

---

## Architecture & File Changes

### 1. Types (`src/types.ts`)
- Add `RestaurantTier = 1 | 2 | 3 | 4` and `RestaurantSpec`.
- Add optional `restaurantId?: string` to `Entity`.
- Add `reputation: number` and `deliveries: number` to `PlayerStats`.

### 2. Restaurant Catalog & Chefs (`src/data/restaurants.ts`, `src/data/npcs.ts`)
- Define `RESTAURANTS: Record<string, RestaurantSpec>` for all 4 tiers.
- Add Chef NPC templates (`gutter_chef`, `sushi_chef`, `omakase_chef`) and link `ramen_chef` to `restaurantId: 'neon_ramen'`.

### 3. Restaurant System (`src/systems/restaurantSystem.ts`)
- `getHunterRank(rep: number): string` (`Gutter Runner` → `Sewer Harvester` → `Izakaya Supplier` → `Sushi Purveyor` → `Apex Omakase Legend`).
- `interactWithRestaurant(restaurantId, inventory, stats, log)`:
  - Checks reputation gate; if locked, prints chef flavor text + required Rep.
  - Scans carried `meat` items, buys all qualifying cuts, adds Cryptos & Rep, logs itemized sales + clear reasons for any rejected cuts.
  - If carrying no meat, prints restaurant requirements so the player knows what to hunt.

### 4. World & Controller Integration (`src/world/surface.ts`, `src/systems/npcSystem.ts`, `src/game.ts`)
- Add **Gutter-Cart** (`CART` neon) at `GF` Night-Market edge, convert `1F` above Arcade into **Kuro-Neko Cyber-Sushi** (`SUSHI` neon), and add **Apex Omakase** glass pavilion (`OMAKASE` neon) on `3F` Kowloon Rooftop.
- Route chef & counter interactions in `game.ts` / `npcSystem.ts` to `interactWithRestaurant(...)` and refresh Stats + Inventory panels immediately.

---

## Verification Plan
1. Run `npm run build` (`tsc && vite build`).
2. Verify in browser: harvest a `Chrome-Tooth Rat` (`r`) on `B2`, climb up the Night-Market manhole `(15, 49)` to `GF`, bump into **Gutter-Cart Chef Goro** nearby, confirm Cryptos & Reputation increase in `Player Stats` and the meat item is removed from Inventory.
