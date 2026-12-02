import { CellInspection } from '../renderer';
import {
  CyberwareEffects,
  glitchBorderText,
  glitchItemName,
  glitchStatValue,
  HumanityState,
  MAX_HUMANITY,
} from '../systems/cyberwareSystem';
import { getHazardStatusTag } from '../systems/hazardSystem';
import { getHunterRank } from '../systems/restaurantSystem';
import { calculateMeatValue, CUT_QUALITY_META, getBestCoolerInfo, getFreshnessGrade } from '../systems/sashimiSystem';
import { PLAYER_ARCHETYPES } from '../systems/saveSystem';
import { ContractSpec, Item, LogMessage, PlayerArchetypeId, PlayerStats, PlayerStatusState } from '../types';
import { escapeHtml } from './escapeHtml';

export interface LevelPanelState {
  floorName: string;
  z: number;
  viewZ: number;
  viewFloorName: string;
  viewZOffset: number;
  district: string;
  x: number;
  y: number;
  fovEnabled: boolean;
  rainEnabled: boolean;
  audioEnabled: boolean;
  activeContract: ContractSpec;
}

function renderAsciiBar(current: number, max: number, width = 10): string {
  const ratio = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  const filled = Math.round(ratio * width);
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
}

export class HudView {
  private statsPanel: HTMLElement | null;
  private inventoryPanel: HTMLElement | null;
  private logPanel: HTMLElement | null;
  private statsBody: HTMLElement;
  private levelBody: HTMLElement | null;
  private inventoryTitle: HTMLElement | null;
  private inventoryBody: HTMLElement;
  private logEl: HTMLElement;
  private mouseviewEl: HTMLElement;
  private audioBtn: HTMLElement | null;
  private lastMouseviewHtml = '';
  private activeGlitch: { el: HTMLElement; original: string; remaining: number } | null = null;
  private glitchCooldown = 2.5;

  constructor() {
    this.statsPanel = document.getElementById('stats-panel');
    this.inventoryPanel = document.getElementById('inventory-panel');
    this.logPanel = document.getElementById('log-panel');
    this.statsBody = document.getElementById('stats-body') as HTMLElement;
    this.levelBody = document.getElementById('level-body');
    this.inventoryTitle = document.getElementById('inventory-title');
    this.inventoryBody = document.getElementById('inventory-body') as HTMLElement;
    this.logEl = document.getElementById('log-messages') as HTMLElement;
    this.mouseviewEl = document.getElementById('mouseview-content') as HTMLElement;
    this.audioBtn = document.getElementById('toggle-audio-btn');
  }

  private restoreActiveGlitch(): void {
    if (!this.activeGlitch) return;
    const { el, original } = this.activeGlitch;
    if (el.isConnected) {
      el.textContent = original;
      el.classList.remove('hud-glitch-pulse');
    }
    this.activeGlitch = null;
  }

  /**
   * Drives subtle, short-lived HUD micro-flickers (HP/HUM readout jumps,
   * corrupted panel borders/separators, and paranoid inventory item names)
   * in Edgerunner and Cyberpsycho states. Suppressed while Neuro-Blocker is active.
   */
  public updateHudGlitches(dt: number, state: HumanityState, neuroBlockerActive: boolean): void {
    if (state === 'stable' || neuroBlockerActive) {
      this.restoreActiveGlitch();
      return;
    }

    if (this.activeGlitch) {
      this.activeGlitch.remaining -= dt;
      if (this.activeGlitch.remaining <= 0) {
        this.restoreActiveGlitch();
      }
      return;
    }

    this.glitchCooldown -= dt;
    if (this.glitchCooldown > 0) return;

    const isPsycho = state === 'cyberpsycho';
    this.glitchCooldown = isPsycho ? 2.4 + Math.random() * 2.8 : 5.2 + Math.random() * 4.5;
    const duration = isPsycho ? 0.16 + Math.random() * 0.08 : 0.13 + Math.random() * 0.05;

    const roll = Math.random();
    let targetEl: HTMLElement | null = null;
    let glitchedText: string | null = null;

    if (roll < (isPsycho ? 0.36 : 0.3)) {
      // 1. Stat readout micro-flicker (HP or HUM)
      const hpEl = this.statsBody.querySelector<HTMLElement>('.stat-hp-val');
      const humEl = this.statsBody.querySelector<HTMLElement>('.stat-hum-val');
      const pickHum = humEl && (!hpEl || Math.random() < 0.55);
      targetEl = pickHum ? humEl : hpEl;
      if (targetEl) {
        glitchedText = glitchStatValue(pickHum ? 'hum' : 'hp', state);
      }
    } else if (roll < (isPsycho ? 0.72 : 0.55)) {
      // 2. Inventory paranoia (briefly distorts a random carried item name)
      const itemNames = Array.from(this.inventoryBody.querySelectorAll<HTMLElement>('.inv-name'));
      if (itemNames.length > 0) {
        targetEl = itemNames[Math.floor(Math.random() * itemNames.length)] ?? null;
        if (targetEl && targetEl.textContent) {
          glitchedText = glitchItemName(targetEl.textContent, state);
        }
      }
    }

    if (!targetEl || !glitchedText) {
      // 3. Corrupted panel titles / separator lines
      const borderCandidates: HTMLElement[] = [];
      const sep = this.statsBody.querySelector<HTMLElement>('.stat-sep');
      if (sep) borderCandidates.push(sep);
      const statsTitle = this.statsPanel?.querySelector<HTMLElement>('.panel-title-inline');
      if (statsTitle) borderCandidates.push(statsTitle);
      if (this.inventoryTitle) borderCandidates.push(this.inventoryTitle);
      const logTitle = this.logPanel?.querySelector<HTMLElement>('.panel-title-inline');
      if (logTitle) borderCandidates.push(logTitle);

      if (borderCandidates.length > 0) {
        targetEl = borderCandidates[Math.floor(Math.random() * borderCandidates.length)] ?? null;
        if (targetEl && targetEl.textContent) {
          glitchedText = glitchBorderText(targetEl.textContent, state);
        }
      }
    }

    if (targetEl && glitchedText && targetEl.textContent !== null && glitchedText !== targetEl.textContent) {
      const original = targetEl.textContent;
      targetEl.textContent = glitchedText;
      targetEl.classList.add('hud-glitch-pulse');
      this.activeGlitch = { el: targetEl, original, remaining: duration };
    }
  }

  public renderStats(
    playerName: string,
    archetypeId: PlayerArchetypeId,
    stats: PlayerStats,
    inventory: Item[],
    cyberFx?: CyberwareEffects,
    sandevistanState?: { activeTurns: number; cooldown: number },
    neuroBlockerTurns = 0,
    playerStatuses?: PlayerStatusState
  ): void {
    this.restoreActiveGlitch();
    const glitchActive = Boolean(cyberFx && !cyberFx.neuroBlockerActive);
    const isEdgeGlitch = glitchActive && cyberFx?.humanityState === 'edgerunner';
    const isPsychoGlitch = glitchActive && cyberFx?.humanityState === 'cyberpsycho';
    this.statsPanel?.classList.toggle('hud-edgerunner', isEdgeGlitch);
    this.statsPanel?.classList.toggle('hud-cyberpsycho', isPsychoGlitch);
    this.inventoryPanel?.classList.toggle('hud-edgerunner', isEdgeGlitch);
    this.inventoryPanel?.classList.toggle('hud-cyberpsycho', isPsychoGlitch);
    this.logPanel?.classList.toggle('hud-edgerunner', isEdgeGlitch);
    this.logPanel?.classList.toggle('hud-cyberpsycho', isPsychoGlitch);

    const hpRatio = stats.maxHp > 0 ? stats.hp / stats.maxHp : 0;
    const hpColor = hpRatio <= 0.3 ? '#ff5e5e' : hpRatio <= 0.6 ? '#f0d848' : '#64e84c';
    const hpBar = renderAsciiBar(stats.hp, stats.maxHp, 10);
    const hpNums = `${String(stats.hp).padStart(3)}/${stats.maxHp}`;

    const rank = getHunterRank(stats.reputation);
    const cooler = getBestCoolerInfo(inventory, cyberFx);
    const coolerLine = cooler.mult < 1 ? `\n<span style="color:#5ce1e6">CLR</span> ${escapeHtml(cooler.label)}` : '';
    const archName = PLAYER_ARCHETYPES[archetypeId]?.name ?? archetypeId;

    let humanityLine = '';
    if (cyberFx && (cyberFx.humanity < MAX_HUMANITY || neuroBlockerTurns > 0)) {
      const suppressed = neuroBlockerTurns > 0;
      const hColor = suppressed
        ? '#a887ff'
        : cyberFx.humanityState === 'cyberpsycho'
          ? '#ff5e5e'
          : cyberFx.humanityState === 'edgerunner'
            ? '#f0d848'
            : '#5ce1e6';
      const hTag = suppressed
        ? `BLK ${neuroBlockerTurns}t`
        : cyberFx.humanityState === 'cyberpsycho'
          ? 'PSY'
          : cyberFx.humanityState === 'edgerunner'
            ? 'EDG'
            : 'OK ';
      const hBar = renderAsciiBar(cyberFx.humanity, MAX_HUMANITY, 10);
      humanityLine = `\n<span style="color:#7a8a86">HUM</span> <span style="color:${hColor}">[${hBar}]</span> <span class="stat-hum-val">${String(cyberFx.humanity).padStart(3)}</span> <span class="hum-tag" style="color:${hColor}">${hTag}</span>`;
    }

    let sandyLine = '';
    if (cyberFx?.hasSandevistan && sandevistanState) {
      const sLabel =
        sandevistanState.activeTurns > 0
          ? `<span style="color:#64e84c;font-weight:bold">[ACTIVE ${sandevistanState.activeTurns}t]</span>`
          : sandevistanState.cooldown > 0
            ? `<span style="color:#7a8a86">[CD ${sandevistanState.cooldown}t]</span>`
            : `<span style="color:#5ce1e6">[READY]</span>`;
      sandyLine = `\n<span style="color:#7a8a86">SND</span> ${sLabel} <span style="color:#7a8a86">[Q]</span>`;
    }

    let statusLine = '';
    if (playerStatuses) {
      const badges: string[] = [];
      if (playerStatuses.acidTurns > 0) {
        badges.push(`<span style="color:#64e84c;font-weight:bold">[ACID ${playerStatuses.acidTurns}t]</span>`);
      }
      if (playerStatuses.shockTurns > 0) {
        badges.push(`<span style="color:#5ce1e6;font-weight:bold">[SHOCK ${playerStatuses.shockTurns}t]</span>`);
      }
      if (playerStatuses.burnTurns > 0) {
        badges.push(`<span style="color:#ff6e48;font-weight:bold">[RAD/BURN ${playerStatuses.burnTurns}t]</span>`);
      }
      if (badges.length > 0) {
        statusLine = `\n<span style="color:#7a8a86">STS</span> ${badges.join(' ')}`;
      }
    }

    const atkStr = String(stats.attack).padStart(2, ' ');
    const defStr = String(stats.defense).padStart(2, ' ');
    const crStr = String(stats.cryptos);

    this.statsBody.innerHTML =
      `<span style="color:#f0d848;font-weight:bold">${escapeHtml(playerName.toUpperCase())}</span> <span style="color:#7a8a86">[${escapeHtml(archName)}]</span>\n` +
      `<span style="color:#7a8a86">HP </span> <span style="color:${hpColor}">[${hpBar}]</span> <span class="stat-hp-val" style="color:${hpColor}">${hpNums}</span>` +
      `${humanityLine}\n` +
      `<span class="stat-sep">──────────────────────────────</span>\n` +
      `<span style="color:#7a8a86">ATK</span> ${atkStr}  <span style="color:#7a8a86">DEF</span> ${defStr}  <span style="color:#f0d848">₵ ${crStr}</span>\n` +
      `<span style="color:#7a8a86">REP</span> ${String(stats.reputation).padStart(2, ' ')}  <span style="color:#5ce1e6">[${escapeHtml(rank)}]</span>` +
      `${coolerLine}${sandyLine}${statusLine}`;
  }

  public renderLevelPanel(state: LevelPanelState): void {
    if (this.audioBtn) {
      this.audioBtn.textContent = state.audioEnabled ? '[SFX:ON]' : '[SFX:OFF]';
      this.audioBtn.style.color = state.audioEnabled ? '' : '#7a8a86';
    }
    if (!this.levelBody) return;
    const c = state.activeContract;
    const peekLine =
      state.viewZOffset !== 0
        ? `<div class="key-row" style="color:#5ce1e6;font-weight:bold"><span>PEEKING</span><span>${escapeHtml(state.viewFloorName)} (${state.viewZOffset > 0 ? `+${state.viewZOffset}` : state.viewZOffset}F)</span></div>`
        : '';
    this.levelBody.innerHTML = `
      <div class="floor-badge">${escapeHtml(state.floorName)} (Z=${state.z})</div>
      ${peekLine}
      <div class="key-row"><span>District</span><span class="key-cap">${escapeHtml(state.district)}</span></div>
      <div class="key-row"><span>Pos</span><span class="key-cap">${state.x}, ${state.y}</span></div>
      <div class="key-row"><span>Move</span><span class="key-cap">WASD/Arrows/Num</span></div>
      <div class="key-row"><span>Stairs/Peek</span><span class="key-cap">&lt;/&gt;/E | Wheel</span></div>
      <div class="key-row"><span>Pickup/Use</span><span class="key-cap">G / 1-9</span></div>
      <div class="key-row"><span>FOV/Rain/SFX</span><span class="key-cap">F(${state.fovEnabled ? 'ON' : 'OFF'}) T(${state.rainEnabled ? 'ON' : 'OFF'}) M(${state.audioEnabled ? 'ON' : 'OFF'})</span></div>
      <div class="contract-box">
        <div class="contract-title">Contract (+${c.bonusCryptos}₵ | +${c.bonusRep} Rep)</div>
        <div class="contract-detail">${escapeHtml(c.targetMeatName)} (≥${c.minFreshness}%) → ${escapeHtml(c.restaurantName)}</div>
      </div>
    `;
  }

  public renderInventory(
    inventory: Item[],
    onUseSlot: (idx: number) => void,
    onDropSlot: (idx: number) => void
  ): void {
    this.restoreActiveGlitch();
    if (this.inventoryTitle) {
      this.inventoryTitle.textContent = `├─INVENTORY (${inventory.length}/9)─┤`;
    }

    this.inventoryBody.innerHTML = '';
    if (inventory.length === 0) {
      this.inventoryBody.innerHTML = `<div class="inv-empty">-- empty (press G to grab) --</div>`;
      return;
    }

    inventory.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'inv-row';
      row.title = `${item.description} (Click or press ${idx + 1} to use/equip)`;

      const slot = document.createElement('span');
      slot.className = 'inv-slot';
      slot.textContent = `${idx + 1}.`;

      const glyph = document.createElement('span');
      glyph.className = 'inv-glyph';
      glyph.textContent = item.glyph;
      glyph.style.color = `rgb(${item.fg.r}, ${item.fg.g}, ${item.fg.b})`;

      const name = document.createElement('span');
      name.className = 'inv-name';
      name.textContent = item.name;

      row.appendChild(slot);
      row.appendChild(glyph);
      row.appendChild(name);

      if (item.equipped) {
        const badge = document.createElement('span');
        badge.className = 'inv-badge';
        badge.textContent = '[E]';
        row.appendChild(badge);
      } else if (item.category === 'ranged') {
        const badge = document.createElement('span');
        badge.className = 'inv-meat-meta';
        const ammo = item.ammo ?? 0;
        const maxAmmo = item.maxAmmo ?? 6;
        badge.style.color = ammo > 0 ? '#5ce1e6' : '#ff6868';
        badge.textContent = `[${ammo}/${maxAmmo}]`;
        row.appendChild(badge);
      } else if (item.category === 'tactical') {
        const badge = document.createElement('span');
        badge.className = 'inv-meat-meta';
        badge.style.color = '#f0d848';
        badge.textContent = `[x${item.charges ?? 1}]`;
        row.appendChild(badge);
      } else if (item.category === 'ammo') {
        const badge = document.createElement('span');
        badge.className = 'inv-meat-meta';
        badge.style.color = '#f0d848';
        badge.textContent = `[+${item.ammoAmount ?? 4}]`;
        row.appendChild(badge);
      } else if (item.category === 'meat') {
        const fresh = Math.round(item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const val = calculateMeatValue(item);
        const cutLabel = CUT_QUALITY_META[item.cutQuality ?? 'standard'].label;
        const chillSuffix = item.cryoChilled ? ' · Cryo-Chilled' : '';
        row.title = `${item.name} (${fresh}% ${grade.label} | ${cutLabel}${chillSuffix} | Est. ${val}₵) — ${item.description}`;
        const meta = document.createElement('span');
        meta.className = 'inv-meat-meta';
        meta.style.color = grade.color;
        meta.textContent = val > 0 ? `${item.cryoChilled ? '*' : ''}${renderAsciiBar(fresh, 100, 4)} ${val}₵` : 'SPOIL';
        row.appendChild(meta);
      }

      const dropBtn = document.createElement('button');
      dropBtn.className = 'inv-drop';
      dropBtn.textContent = '[x]';
      dropBtn.title = `Drop ${item.name}`;
      dropBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onDropSlot(idx);
      });
      row.appendChild(dropBtn);

      row.addEventListener('click', () => onUseSlot(idx));
      this.inventoryBody.appendChild(row);
    });

    const hint = document.createElement('div');
    hint.className = 'inv-hint';
    hint.textContent = '──────────────────────────────\n[1-9]:Use/Aim  [V]:Aim [x]:Drop';
    this.inventoryBody.appendChild(hint);
  }

  public renderLogs(logs: LogMessage[]): void {
    this.logEl.innerHTML = '';
    const recent = logs.slice(-6);
    recent.forEach((msg, idx) => {
      const div = document.createElement('div');
      div.className = 'log-entry';
      if (msg.tone === 'highlight') div.classList.add('highlight');
      else if (msg.tone === 'info') div.classList.add('info');
      else if (msg.tone === 'danger') div.classList.add('danger');
      else if (idx === recent.length - 1) div.classList.add('latest');
      else if (idx <= recent.length - 5) div.classList.add('age-old');

      const prompt = document.createElement('span');
      prompt.className = 'log-prompt';
      prompt.textContent = '> ';
      div.appendChild(prompt);
      div.appendChild(document.createTextNode(msg.text));
      this.logEl.appendChild(div);
    });
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private setMouseviewHtml(html: string): void {
    if (html === this.lastMouseviewHtml) return;
    this.lastMouseviewHtml = html;
    this.mouseviewEl.innerHTML = html;
  }

  public renderMouseview(
    info: CellInspection | null,
    gourmetScanner = false,
    activeContract?: ContractSpec,
    turnCount = 0
  ): void {
    if (!info) {
      this.setMouseviewHtml(`<div class="mv-meta">&gt; Hover over any ASCII tile to inspect.</div>`);
      return;
    }

    if (info.visibility === 0) {
      this.setMouseviewHtml(`
        <div class="mv-title">[?] Unexplored</div>
        <div class="mv-meta">OUT OF SIGHT | (${info.x},${info.y})</div>
        <div class="mv-desc">Obscured by darkness or solid walls.</div>
      `);
      return;
    }

    const levelTag =
      info.depthDelta === 0
        ? `Z=${info.z}`
        : `Z=${info.z} (-${info.depthDelta}F)`;

    if (info.visibility === 1) {
      this.setMouseviewHtml(`
        <div class="mv-title">[${escapeHtml(info.tile.glyph)}] ${escapeHtml(info.tile.name)}</div>
        <div class="mv-meta">${levelTag} | MEMORY | (${info.x},${info.y})</div>
        <div class="mv-desc">${escapeHtml(info.tile.description)}</div>
      `);
      return;
    }

    const lightPct = Math.min(100, Math.round(info.lightLevel * 85));
    const lightBar = renderAsciiBar(lightPct, 100, 5);

    let title = info.tile.name;
    let desc = info.tile.description;
    let glyph = info.tile.glyph;
    let glyphColor = `rgb(${info.tile.fg.r}, ${info.tile.fg.g}, ${info.tile.fg.b})`;

    if (info.vehicle) {
      title = info.vehicle.name;
      desc = info.vehicle.description;
      glyph = '#';
      glyphColor = '#f0d848';
    } else if (info.entity) {
      title = info.entity.name;
      glyph = info.entity.glyph;
      glyphColor = `rgb(${info.entity.fg.r}, ${info.entity.fg.g}, ${info.entity.fg.b})`;
      if (info.entity.hostile) {
        let gourmetTag = '';
        if (gourmetScanner && info.entity.meatDrop) {
          const cleanEst = Math.round(info.entity.meatDrop.baseValue * 1.5 * 1.35);
          const isTarget = activeContract && activeContract.targetMeatName === info.entity.meatDrop.name;
          gourmetTag = ` [${isTarget ? '*CONTRACT | ' : ''}T${info.entity.meatDrop.tier} ~${cleanEst}₵]`;
        }
        const statusTags: string[] = [];
        if (info.entity.cybernetic) statusTags.push('CYBER');
        if ((info.entity.stunnedTurns ?? 0) > 0) statusTags.push(`STUN ${info.entity.stunnedTurns}t`);
        if ((info.entity.frozenTurns ?? 0) > 0) statusTags.push(`FROZEN ${info.entity.frozenTurns}t`);
        if ((info.entity.blindedTurns ?? 0) > 0) statusTags.push(`BLIND ${info.entity.blindedTurns}t`);
        if ((info.entity.nettedTurns ?? 0) > 0) statusTags.push(`NET ${info.entity.nettedTurns}t`);
        const statusStr = statusTags.length > 0 ? ` [${statusTags.join(' | ')}]` : '';
        desc = `HP ${info.entity.hp}/${info.entity.maxHp} | ATK ${info.entity.attack} | DEF ${info.entity.defense}${statusStr}${gourmetTag} — ${info.entity.description}`;
      } else {
        desc = info.entity.description;
      }
    } else if (info.item) {
      title = info.item.item.name;
      glyph = info.item.item.glyph;
      glyphColor = `rgb(${info.item.item.fg.r}, ${info.item.item.fg.g}, ${info.item.item.fg.b})`;
      if (info.item.item.category === 'meat') {
        const fresh = Math.round(info.item.item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const cutLabel = CUT_QUALITY_META[info.item.item.cutQuality ?? 'standard'].label;
        const val = calculateMeatValue(info.item.item);
        desc = `[${fresh}% ${grade.label} | ${cutLabel} | ~${val}₵] ${info.item.item.description} (G)`;
      } else {
        desc = `${info.item.item.description} (Stand & press G)`;
      }
    } else if (info.overheadSign) {
      const fl = info.overheadSign.floorsAbove;
      title = `${info.overheadSign.tile.name} (+${fl}F | Z=${info.overheadSign.z})`;
      glyph = info.overheadSign.tile.glyph;
      glyphColor = `rgb(${info.overheadSign.tile.fg.r}, ${info.overheadSign.tile.fg.g}, ${info.overheadSign.tile.fg.b})`;
      desc = `Overhead neon sign ${fl}F above. Scroll Wheel or PageUp to peek.`;
    } else {
      const hazardTag = getHazardStatusTag(info.tile.kind, turnCount);
      if (hazardTag) {
        desc = `${hazardTag} — ${desc}`;
      }
    }

    this.setMouseviewHtml(`
      <div class="mv-title"><span class="mv-glyph" style="color:${glyphColor}">[${escapeHtml(glyph)}]</span> ${escapeHtml(title)}</div>
      <div class="mv-meta">${levelTag} | LIT [${lightBar}] ${lightPct}% | (${info.x},${info.y})</div>
      <div class="mv-desc">${escapeHtml(desc)}</div>
    `);
  }
}
