# Phase 4 Plan — Cyberware & Implants (Ripperdoc Expansion)

## Goal

Expand **Ripperdoc Vance** (`1F` Clinic) from a simple gear vendor into a full **Cyberware Surgery** clinic with 4 permanent implant slots, a **Humanity / Cyberpsychosis** risk-reward trade-off, and direct gameplay synergies across combat, sashimi harvesting, FOV/thermal vision, and Pod `1F-05` rest cycles.

---

## Core Mechanics

### 1. Four Implant Slots
Each slot holds at most **1 active implant** at a time (swapping replaces the existing implant with a **50% Crypto refund**; removing an implant restores its Humanity cost):
- **`optics`** (Head / Vision)
- **`nervous`** (Reflexes / Active Skill)
- **`arms`** (Combat & Harvesting Cuts)
- **`torso`** (Survivability & Internal Cooling)

### 2. Humanity & Cyberpsychosis
- Players start at **`100 / 100` Humanity**.
- Each installed implant reduces current Humanity (`-15` for Tier 1, `-25` for Tier 2, `-35` for Tier 3).
- **Tiers**:
  - **`60 – 100` (Stable)**: Normal behavior.
  - **`30 – 59` (Edgerunner)**: `+2 ATK` bonus from chrome overdrive.
  - **`0 – 29` (Cyberpsycho Edge)**: `+4 ATK` and `+10%` Crit chance, **but** high-society restaurants (**Kuro-Neko** & **Apex Omakase**) apply a **`-20%` payout penalty** because the runner appears dangerously unstable.

---

## Implant Catalog (12 Implants)

| Slot | Implant | Price | Min Rep | Humanity | Effects |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Optics** | `Gourmet-Scanner HUD` | `45₵` | `0` | `-15` | Mouseview highlights active **Contract targets** & Clean-Cut meat value. |
| **Optics** | `Abyssal Low-Light Optics` | `95₵` | `2` | `-25` | `+4` FOV radius for spotting threats deeper in `B2–B4` tunnels. |
| **Optics** | `Kiroshi Bio-Thermal v2` | `180₵` | `5` | `-35` | `+2` FOV radius + detects hostile creatures **through walls** within `9` tiles as pulsing thermal `?` signatures. |
| **Nervous** | `Synaptic Evade` | `55₵` | `0` | `-15` | `15%` melee dodge chance + `+8%` critical hit chance. |
| **Nervous** | `Adrenaline Surge` | `110₵` | `2` | `-25` | Auto-triggers once per night below `30%` HP (`+25 HP` & `+4 ATK` for 5 turns; resets when sleeping in Pod `1F-05`). |
| **Nervous** | `Micro-Sandevistan` | `220₵` | `6` | `-35` | **Active Skill (`Q`)**: Freezes enemies for `3` turns (`25`-turn cooldown; resets on Pod sleep). |
| **Arms** | `Precision Servo-Wrists` | `60₵` | `0` | `-15` | `+2 ATK` and **`+15%` meat sale bonus** on Clean/Seared cuts. |
| **Arms** | `Subdermal Mantis Blades` | `135₵` | `4` | `-25` | `+5 ATK` and guaranteed **Clean Cut** even when unarmed or holding blunt tools. |
| **Arms** | `Thermal-Edge Injector` | `210₵` | `8` | `-35` | `+3 ATK`; precision blades keep full **Clean Cut (`1.35×`)** value while gaining **Seared (`-35%`)** slow decay. |
| **Torso** | `Internal Cryo-Pouch` | `70₵` | `0` | `-15` | Built-in `-45%` meat decay (no inventory slot needed; stacks gently with Cryo-Stasis Case). |
| **Torso** | `Subdermal Titanium Weave` | `125₵` | `3` | `-25` | Permanent `+4 DEF` and `+25 Max HP`. |
| **Torso** | `Bio-Toxin Scrubber` | `190₵` | `6` | `-35` | `-20%` damage from `B2–B4` creatures + `+35%` healing from stim consumables. |

---

## Architecture & File Changes

1. **Types & Catalog (`src/types.ts`, `src/data/cyberware.ts`)**:
   - `CyberwareSlot`, `CyberwareId`, `CyberwareSpec`, `InstalledCyberware`, `CyberwareEffects`.
   - `SaveSlotData.cyberware` for per-profile persistence.
2. **Cyberware Engine (`src/systems/cyberwareSystem.ts`)**:
   - `computeCyberwareEffects(installed, adrenalineTurns)` aggregates Humanity, ATK/DEF/MaxHP, Crit/Dodge, FOV bonus, thermal range, meat decay multiplier, sale multiplier, stim bonus, and active Sandevistan/Adrenaline flags.
   - `installCyberware(...)` & `removeCyberware(...)` handle Rep gates, Cryptos, 50% swap refunds, and stat recomputation.
3. **Gameplay Integration**:
   - `inventorySystem.ts`: applies Cyberware ATK, DEF, MaxHP, and stim healing bonuses.
   - `sashimiSystem.ts`: integrates `Internal Cryo-Pouch` decay multiplier and `Thermal-Edge Injector` slow-decay Clean Cuts.
   - `npcSystem.ts`: applies `Synaptic Evade` dodge/crit, `Subdermal Mantis Blades` Clean Cut, `Bio-Toxin Scrubber` creature damage reduction, and `Adrenaline Surge` trigger.
   - `restaurantSystem.ts`: applies `Precision Servo-Wrists` `+15%` Clean/Seared bonus and Cyberpsycho (`< 30 Humanity`) `-20%` penalty at Tier 3–4 restaurants.
   - `renderer.ts` & `hudView.ts`: draws pulsing Bio-Thermal `?` wall-piercing blips, Gourmet-Scanner Mouseview tags, Humanity readout, and Sandevistan (`Q`) status.
   - `ui/modals.ts` & `inputController.ts`: adds **Gear & Coolers** / **Cyberware Surgery** tabs to Ripperdoc Vance's modal (`#shop-modal`) and binds **`Q`** to trigger Micro-Sandevistan.
   - `homebaseSystem.ts`: sleeping in Pod `1F-05` resets `Adrenaline Surge` and `Micro-Sandevistan` cooldowns.

---

## Verification Plan
1. Run `npm run build` (`tsc && vite build`) for strict TypeScript verification.
2. Run `npm test` including `tests/cyberware.test.ts` covering install/swap/remove refunds, Humanity tiers, combat/sashimi/restaurant modifiers, and Sandevistan turn-freeze behavior.
