# Phase 5 — Kampftiefe: Statuseffekte, Gefahrenzonen & Werkzeuge

Detaillierte Dokumentation aller umgesetzten Systeme aus Abschnitt **1. Kampftiefe** der [ideas.md](./ideas.md).

## Ziel & Gameplay-Loop

Die Unterwelt (`B2–B4`) entwickelt sich von reinem Bump-to-Attack-Nahkampf zu einem taktischen Risiko-Belohnungs-System:
- **Vorbereitung an der Oberfläche**: Beim Ripperdoc Vance (`1F`) deckt man sich mit taktischen Werkzeugen, Fernkampfwaffen, Munition und Gegenmitteln (`Antitox Stim`, `Rad-Cleanse Ampoule`) ein.
- **Taktischer Kampf im Untergrund**: Fernkampfwaffen und Granaten schwächen, betäuben, blenden oder frieren gefährliche Gegner ein — verursachen bei Kills aber standardmäßig `Mangled Cut`. Für maximalen Profit finisht man geschwächte oder eingefrorene Gegner im Nahkampf mit einer Präzisions- oder Thermalklinge.
- **Umgebungs- & Status-Management**: Säurepfützen, unter Strom stehendes Kanalwasser, pulsierende Dampfrohre sowie `B2–B4`-Gegner lösen Statuseffekte aus, die durch Positionierung, Timing, Rüstung/Cyberware und Gegenmittel gekontert werden können.

---

## 1. Taktische Werkzeuge & Fernkampf

Implementiert in `src/systems/tacticalSystem.ts`, `src/systems/inventorySystem.ts`, `src/data/items.ts` und `src/data/npcs.ts`.

### 1.1 Taktische Wurfwerkzeuge (`category: 'tactical'`)
Alle Werkzeuge starten mit `2` Ladungen, sind bis maximal `5` Ladungen pro Inventar-Slot stapelbar (`charges / maxCharges`) und wirken im Radius `r = 2` (Wurfweite: `7` Felder, freie Sichtlinie erforderlich).

| Werkzeug | Glyph | Preis (Vance) | Wirkung |
| :--- | :---: | :---: | :--- |
| **EMP-Granate** (`emp_grenade`) | `*` | `22₵` (`x2`) | **Cyber-Gegner & Drohnen**: `16` EMP-Schaden + **Stun 5 Züge**. **Organische Gegner**: `6` Schaden + **Stun 2 Züge**. |
| **Flashbang** (`flashbang`) | `*` | `18₵` (`x2`) | **Blendet alle Gegner** im Radius für **4 Züge** (`blindedTurns`). Geblendete Gegner stolpern ziellos und greifen den Spieler nicht an. |
| **Cryo-Kapsel** (`cryo_capsule`) | `*` | `28₵` (`x2`) | **Friert Gegner** für **4 Züge** ein (`8` Schaden, `frozenTurns`). **Fleisch-Synergie**: Eingefrorene Kreaturen droppen beim Tod **`Cryo-Chilled`**-Fleisch (**-40 % Verfallsrate**). Zusätzlich wird liegendes Fleisch im Radius — sowie getragenes Fleisch, falls der Spieler im Explosionsradius steht (ohne Eigenschaden) — ebenfalls Cryo-gekühlt. |

> **Cybernetic-Tagging (`cybernetic: true`)**: Folgende Gegner sind besonders anfällig für EMP, Taser und unter Strom stehendes Wasser: `Chrome Ganger`, `Rogue Security Drone`, `Cyber-Psycho`, `Bloat-Gator`, `Wire-Leech Swarm`, `Glass-Eyed Chimera`, `The Sump Leviathan`, `Plasma-Nautilus`, `Null-Core Hydra`.

### 1.2 Fernkampfwaffen & Munition (`category: 'ranged'` / `'ammo'`)

| Gegenstand | Glyph | Preis (Vance) | Werte & Effekt |
| :--- | :---: | :---: | :--- |
| **Taser Pistol** (`taser_pistol`) | `⌐` | `55₵` | Reichweite `6`, `6/6` Munition, `9` Schaden (`+4` gegen Cyber-Gegner), **Stun `2` Züge** (`3` Züge gegen Cyber-Gegner). |
| **Harpoon Net-Gun** (`harpoon_net`) | `}` | `75₵` | Reichweite `7`, `4/4` Munition, `13` Schaden, **Netted `4` Züge** (Gegner kann sich nicht bewegen, aber im Nahkampf angreifen). |
| **Tactical Ammo Cell** (`ammo_cell`) | `:` | `16₵` | Lädt `+4` Munition in die erste nicht volle getragene Fernkampfwaffe nach. Doppel-Funde derselben Fernkampfwaffe laden ebenfalls automatisch nach statt einen zweiten Slot zu belegen. |

- **Sashimi Trade-off**: Kills durch Projektile oder Granaten erzeugen standardmäßig **`Mangled Cut` (`0.75×` Wert)** — selbst wenn eine Präzisionsklinge ausgerüstet ist.
- **Rüstungsdurchdringung**: Fernkampfschüsse ignorieren `50 %` der gegnerischen `DEF` (Mindestschaden `2`).

### 1.3 Gegner-Statuseffekte (`src/systems/npcSystem.ts`)
- **`stunnedTurns`**: Gegner setzt seinen Zug vollständig aus.
- **`frozenTurns`**: Gegner setzt seinen Zug aus; bei Kill (Nah- oder Fernkampf) erhält gedropptes Fleisch den Bonus **`cryoChilled` (-40 % Verfall)**.
- **`blindedTurns`**: Gegner verliert das Ziel, stolpert zufällig 1 Feld (sofern nicht `netted`) und greift nicht an.
- **`nettedTurns`**: Gegner ist bewegungsunfähig, kann aber noch angreifen, falls der Spieler direkt angrenzt.

### 1.4 Zielmodus & Steuerung (`src/input/inputController.ts`, `src/game.ts`)
- **Starten**: Inventar-Slot `1–9` / Klick auf eine Fernkampfwaffe oder Granate, oder **`V`** (Quick-Aim auf die erste geladene Waffe/Granate). Das Fadenkreuz rastet automatisch auf dem nächsten sichtbaren Gegner in Reichweite ein.
- **Zielen**: Mauszeiger bewegen, `WASD` / Pfeiltasten / Numpad, oder **`Tab`** zum Durchschalten aller sichtbaren Gegner in Reichweite.
- **Auslösen**: Linksklick auf den Canvas, `Enter`, `Space`, `E` oder `V`.
- **Abbrechen**: `Esc` oder Rechtsklick (verbraucht keinen Zug).

### 1.5 Shop, Welt-Loot & Dev-Support
- **Ripperdoc Vance (`1F`)**: Neuer Tab **`[TACTICAL & RANGED]`** mit Tasten `1–6` für alle Granaten, Fernkampfwaffen und Ammo Cells.
- **Welt-Spawns**:
  - *Oberfläche*: `Taser Pistol` (`GF`), `EMP Grenade` (`GF`), `Flashbang` (`2F`).
  - *Untergrund*: `Flashbang` & `Ammo Cell` (`B2`), `EMP Grenade` & `Cryo-Capsule` (`B3`), `Cryo-Capsule`, `Harpoon Net-Gun` & `Ammo Cell` (`B4`).
- **Dev Panel (`F9` / `Ctrl+Shift+D`)**: Neuer Button **`+Tactical Kit`** (gibt Taser Pistol, EMP-Granate x2, Cryo-Kapsel x2).

---

## 2. Umgebungsgefahren (`B2–B4`)

Implementiert in `src/systems/hazardSystem.ts`, `src/world/tiles.ts` und `src/world/underground.ts`.

Alle Gefahren-Tiles sind begehbar (`walkable: true`), sodass sie niemals die prozedurale Wegfindung/Konnektivität blockieren, und werden mit einem Sicherheitsabstand von mindestens `3.5` Feldern um alle Leitern, Schächte, Kanaldeckel und Initial-Spawns generiert.

| Gefahr | TileKind | Glyph | Ebenen (Patches) | Wirkung & Besonderheiten |
| :--- | :---: | :---: | :---: | :--- |
| **Säurepfütze** | `hazard_acid` | `≈` | `B2` (4), `B3` (5), `B4` (3) | **Spieler**: `5` Basis-Schaden (reduziert durch `DEF`, halbiert durch `Bio-Mesh`, `Reactor Aegis` oder `Biotoxin Scrubber`) + löst **`ACID` (3t)** aus. **Gegner**: `5` Schaden (`Toxic Sludge Slime` ist immun). |
| **Elektrifiziertes Kanalwasser** | `hazard_shock` | `~` | `B2` (3), `B3` (5), `B4` (4) | **Spieler**: `6` Basis-Schaden (halbiert durch `Reactor Aegis`) + `50 %` Chance auf **`SHOCK` (1t)**. **Gegner**: `6` Schaden; **Cyber-Gegner** erhalten **`10` Schaden + 1 Zug Stun** (`Wire-Leech Swarm` & `Plasma-Nautilus` sind immun). |
| **Leckendes Dampfrohr** | `hazard_steam` | `^` / `▒` | `B2` (4), `B3` (4), `B4` (6 Plasma) | **3-Züge-Rhythmus**: Zug `1 mod 3` = sicher (Abkühlung), Zug `2 mod 3` = **Warnung** (Zischen + gelbes Pulsieren), Zug `0 mod 3` = **Eruption!** (`7` Schaden in `B2`/`B3`, `9` in `B4`; halbiert durch `Reactor Aegis`) + löst **`RAD/BURN` (3t)** aus. Gegner, die durch Dampf sterben, droppen **`Seared Cut`**-Fleisch. |

---

## 3. Spieler-Statuseffekte & Gegenmittel

Implementiert in `src/systems/statusSystem.ts`, `src/systems/inventorySystem.ts`, `src/systems/saveSystem.ts` und `src/game.ts`.

### 3.1 Statuseffekte (`PlayerStatusState`)

| Status | HUD-Badge | Auslöser | Effekt pro Zug | Schutz / Reduktion |
| :--- | :---: | :--- | :--- | :--- |
| **Gift / Säure** (`acidTurns`) | `[ACID Xt]` | `B2`-`Toxic Sludge Slime` (`55 %`, 4t), Säurepfützen (3t) | `3` Schaden/Zug | `Bio-Mesh Exosuit`, `Reactor Aegis Suit` oder `Biotoxin Scrubber` reduzieren DoT auf **`1` Schaden/Zug**. |
| **Schock / Stun** (`shockTurns`) | `[SHOCK Xt]` | `B3`-`Wire-Leech Swarm` (`45 %`, 1t), elektrifiziertes Wasser (`50 %`, 1t) | Verhindert den nächsten Bewegungs-/Angriffszug (verbraucht 1t Schock). **Inventar-Items (`1–9`) bleiben nutzbar!** | — (reinigbar per `Antitox Stim` / `Abyssal Nano-Vial`). |
| **Strahlung / Verbrennung** (`burnTurns`) | `[RAD/BURN Xt]` | `B4`-Gegner (`Plasma-Nautilus` 45 % / 3t, `Null-Core Hydra` 50 % / 4t, `Abyssal Sovereign` 55 % / 5t), Dampfrohr-Eruptionen (3t), **B4-Umgebungsstrahlung** (alle `8` Züge in `B4`, 3t) | `4` Schaden/Zug + **`-2 ATK`** solange aktiv | `Reactor Aegis Suit` halbiert Burn-DoT auf **`2` Schaden/Zug** und **blockiert B4-Umgebungsstrahlung vollständig**. |

### 3.2 Gegenmittel & Heilung

| Item | Preis (Vance) | Fundorte | Heilung & Reinigung |
| :--- | :---: | :--- | :--- |
| **Antitox Stim** (`antitox_stim`) | `22₵` (`[GEAR]`) | `B2`-Loot, Vance | `+35 HP` · Entfernt **Gift/Säure (`acid`) & Schock (`shock`)**. |
| **Rad-Cleanse Ampoule** (`rad_cleanse`) | `24₵` (`[GEAR]`) | `B3`/`B4`-Loot, Vance | `+20 HP` · Entfernt **Strahlung/Verbrennung (`burn`) & Gift/Säure (`acid`)**. |
| **Abyssal Nano-Vial** (`abyss_nano_vial`) | — | `B3`/`B4`-Loot | `+60 HP` · Entfernt **alle Statuseffekte** (`acid`, `shock`, `burn`). |

- **Reset & Persistenz**: Aktive Statuseffekte werden im Save-Slot (`SaveSlotData.playerStatuses`) gespeichert und beim Schlafen in Pod `1F-05`, beim Respawn nach Flatline sowie beim Dev-Cheat `Full Heal` vollständig zurückgesetzt.

---

## 4. Visuals, HUD & Web Audio SFX

- **Renderer (`src/renderer.ts`)**:
  - Bresenham-Schusslinie, AoE-Vorschau, pulsierendes Zielkreuz sowie kurzlebige **Strahl- & Explosions-VFX** (`CombatVfx`).
  - Animierte Gefahren-Tiles: blubbernde Säure (`≈`/`~`), zufällige cyanfarbene Stromfunken (`*`), dreistufige Dampfrohr-Anzeige (`^` gedimmt → `^` gelb blinkend → `▒` glühend orange).
  - Status-Overlays auf betroffenen Gegnern (`FROZEN`, `STUN`, `BLIND`, `NET`) und auf dem Spieler-`@` (`ACID`, `SHOCK`, `RAD/BURN`).
- **HUD & Mouseview (`src/ui/hudView.ts`)**:
  - Neue `STS`-Zeile im Stats-Panel bei aktiven Spieler-Statuseffekten.
  - Munitions- (`[6/6]`), Ladungs- (`[x2]`), Ammo- (`[+4]`) und Cryo-Chilled-Indikatoren (`*`) im Inventar.
  - Mouseview zeigt `[CYBER | STUN | FROZEN | BLIND | NET]` auf Gegnern sowie den Live-Status von Gefahren-Tiles (z. B. `[HAZARD: PRESSURIZING — ERUPTS NEXT TURN]`).
- **Prozedurales Web Audio (`src/audio.ts`)**:
  - `playRangedShot('taser' | 'harpoon')`, `playTacticalBlast('emp' | 'flashbang' | 'cryo')` und `playHazardTick('acid' | 'shock' | 'steam')`.
  - Angepasste Schrittgeräusche (`water` für Säure/Stromwasser, `metal` für Dampfgitter).

---

## 5. Architektur & Testabdeckung

### Neue Module
- `src/systems/tacticalSystem.ts` — Bresenham Line-of-Fire, Zielsuche, Fernkampf- & Granaten-Auflösung, Cryo-Chilling.
- `src/systems/hazardSystem.ts` — Säure-, Strom- und Dampf-Rundenlogik für Spieler & Gegner inkl. 3-Züge-Dampfzyklus.
- `src/systems/statusSystem.ts` — Spieler-Statuseffekte (`acid`, `shock`, `burn`), B4-Umgebungsstrahlung, Shock-Unterbrechung und Gegenmittel-Purge.

### Unit-Tests (Vitest)
- `tests/tacticalCombat.test.ts` (6 Tests): Sichtlinienprüfung, EMP vs. Cyber/Organic, Flashbang-Blinding, Cryo-Freeze + Cryo-Chilled-Harvest, Taser/Harpoon + Mangled-Cut Trade-off, Stapeln & Ammo-Cell-Nachladen.
- `tests/hazards.test.ts` (4 Tests): Deterministische B2–B4-Generierung mit Anker-Abstand, Säure-Resistenz, Slime-/Leech-Immunitäten, Cyber-Strom-Stun, 3-Züge-Dampfzyklus & `Seared Cut`-Drops.
- `tests/statusEffects.test.ts` (4 Tests): Acid-DoT & Bio-Mesh-Schutz, Antitox-Purge, Shock-Stun-Unterbrechung, Burn-DoT + `-2 ATK`, B4-Geiger-Strahlung vs. Reactor Aegis, Rad-Cleanse-Purge & Gegner-Metadaten.
