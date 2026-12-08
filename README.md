# NeonDystopia 2

Ein browserbasiertes **Cyberpunk ASCII Roguelike** mit 8 vertikalen Ebenen, dynamischer Neon-Beleuchtung, Regen, taktischem Kampf, Cyberware und Schwarzmarkt-Sashimi-Jagd — gebaut mit TypeScript, Vite und HTML5 2D Canvas.

**▶️ [Jetzt direkt im Browser spielen (GitHub Pages)](https://strangeoptics.github.io/NeonDystopia2/)**

![Straßenkreuzung mit fahrendem Verkehr, Scheinwerfern und Neon-Regen](docs/screenshots/street-gf-live.gif)

## Was ist das Spiel?

Du wachst mit fast leerem Konto in **Pod 1F-05** eines engen Kapselhotels in Neon City auf. Echtes Fleisch ist längst ausgestorben — das schnelle Geld liegt im illegalen **Bio-Sashimi-Handel**:

Du steigst über Gullydeckel und U-Bahn-Schächte in die gefluteten Kanäle (**B2**), die Tiefensümpfe (**B3**) und die alten Bio-Reaktor-Gräben (**B4**) hinab, jagst mutierte Kreaturen, erntest frisches Fleisch und lieferst es rechtzeitig an die Restaurants der Stadt, bevor es verdirbt. Mit verdienten Cryptos und Reputation kaufst du bei **Ripperdoc Vance** bessere Klingen, Kühlbehälter, Fernkampfwaffen und Cyberware-Implantate.

## Features

- **8 vertikale Ebenen (`B4` bis `3F`)**: Von den Dächern der Megacity über Skybridges, Straßenverkehr und U-Bahn bis in die tiefsten Bio-Reaktor-Gräben — offene Flächen auf oberen Etagen lassen dich direkt auf tiefere Ebenen hinunterblicken.
- **Dynamische Beleuchtung & Wetter**: Straßenlaternen, flackernde Neonschilder, Fahrzeug-Scheinwerfer, Polizeisirenen und Z-Level-abhängiger Neon-Regen.
- **Bio-Sashimi-Loop**: Schnittqualität (je nach Waffe), Frischegrad mit Verfall pro Runde, Kühlbehälter, Aufträge und 4 Restaurant-Stufen.
- **Taktischer Kampf & Cyberware**: Rundenbasierter Nah- und Fernkampf, Status-Effekte, Umweltgefahren, Bestiarium (Bio-Codex) und Cyberware-Upgrades inkl. Sandevistan.
- **4 Spielbare Klassen & Save-Slots**: *Gutter Runner*, *Chrome Butcher*, *Cryo Courier* und *Street Tank* mit lokalem Speichersystem im Browser.

## Screenshots

### Straßenebene (GF) — Neon-Regen, Verkehr & Läden
![Straßenebene (GF)](docs/screenshots/street-gf.png)

### Obere Laufstege (1F) — Capsule Hotel mit Tiefenblick auf die Straße
![Obere Laufstege (1F)](docs/screenshots/upper-walkways-1f.png)

### Bio-Reaktor-Gräben (B4) — Tiefster Untergrund & Kreaturen
![Bio-Reaktor-Gräben (B4)](docs/screenshots/underground-b4.png)

## Installation & Start

### Voraussetzungen
- [Node.js](https://nodejs.org/) (Version 18 oder neuer) und `npm`

### Schritte

```bash
# 1. Repository klonen
git clone https://github.com/strangeoptics/NeonDystopia2.git
cd NeonDystopia2

# 2. Abhängigkeiten installieren
npm install

# 3. Spiel lokal starten
npm run dev
```

Danach im Browser die angezeigte Adresse öffnen (standardmäßig `http://localhost:5173`).

### Weitere Befehle

```bash
npm run build     # TypeScript-Prüfung & Produktions-Build (dist/)
npm run preview   # Produktions-Build lokal testen
npm test          # Unit-Tests ausführen (Vitest)
```

## Steuerung (Kurzübersicht)

| Taste | Aktion |
| :--- | :--- |
| `W A S D` / `Pfeiltasten` / `Numpad 1–9` | Bewegen / Nahkampf (Bump-to-Attack) |
| `Leertaste` / `Numpad 5` | 1 Runde warten |
| `E` / `Enter` / `<` / `>` | Treppen, Gullydeckel & Ausgänge nutzen |
| `G` | Gegenstand aufheben |
| `1` – `9` | Inventar-Slot benutzen oder ausrüsten |
| `V` | Zielen (Fernkampf / Taktische Items) |
| `Q` | Sandevistan aktivieren (falls installiert) |
| `Mausrad` / `Bild↑` / `Bild↓` (`0` Reset) | Andere Ebenen inspizieren (Z-Peek) |
| `F` / `T` / `M` | Sichtfeld (FOV) / Regen / Audio umschalten |
| `B` / `P` / `?` | Bestiarium / Spielstände / Briefing öffnen |
