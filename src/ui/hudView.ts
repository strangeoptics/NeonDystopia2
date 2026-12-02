import { CellInspection } from '../renderer';
import { CyberwareEffects, MAX_HUMANITY } from '../systems/cyberwareSystem';
import { getHunterRank } from '../systems/restaurantSystem';
import { calculateMeatValue, CUT_QUALITY_META, getBestCoolerInfo, getFreshnessGrade } from '../systems/sashimiSystem';
import { PLAYER_ARCHETYPES } from '../systems/saveSystem';
import { ContractSpec, Item, LogMessage, PlayerArchetypeId, PlayerStats } from '../types';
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

export class HudView {
  private statsBody: HTMLElement;
  private levelBody: HTMLElement | null;
  private inventoryBody: HTMLElement;
  private logEl: HTMLElement;
  private mouseviewEl: HTMLElement;
  private audioBtn: HTMLElement | null;
  private lastMouseviewHtml = '';

  constructor() {
    this.statsBody = document.getElementById('stats-body') as HTMLElement;
    this.levelBody = document.getElementById('level-body');
    this.inventoryBody = document.getElementById('inventory-body') as HTMLElement;
    this.logEl = document.getElementById('log-messages') as HTMLElement;
    this.mouseviewEl = document.getElementById('mouseview-content') as HTMLElement;
    this.audioBtn = document.getElementById('toggle-audio-btn');
  }

  public renderStats(
    playerName: string,
    archetypeId: PlayerArchetypeId,
    stats: PlayerStats,
    inventory: Item[],
    cyberFx?: CyberwareEffects,
    sandevistanState?: { activeTurns: number; cooldown: number }
  ): void {
    const hpColor = stats.hp <= 30 ? 'color:#ff6868;font-weight:bold' : '';
    const rank = getHunterRank(stats.reputation);
    const cooler = getBestCoolerInfo(inventory, cyberFx);
    const coolerLine = cooler.mult < 1 ? `\nCooler: ${cooler.label}` : '';
    const archName = PLAYER_ARCHETYPES[archetypeId]?.name ?? archetypeId;

    let humanityLine = '';
    if (cyberFx && cyberFx.humanity < MAX_HUMANITY) {
      const hColor =
        cyberFx.humanityState === 'cyberpsycho'
          ? '#ff6868'
          : cyberFx.humanityState === 'edgerunner'
            ? '#f0d848'
            : '#5ce1e6';
      const hTag =
        cyberFx.humanityState === 'cyberpsycho'
          ? 'PSYCHO'
          : cyberFx.humanityState === 'edgerunner'
            ? 'EDGE'
            : 'OK';
      humanityLine = `\n<span style="color:${hColor}">Humanity: ${cyberFx.humanity}/${MAX_HUMANITY} (${hTag})</span>`;
    }

    let sandyLine = '';
    if (cyberFx?.hasSandevistan && sandevistanState) {
      const sLabel =
        sandevistanState.activeTurns > 0
          ? `<span style="color:#64e84c;font-weight:bold">ACTIVE (${sandevistanState.activeTurns}t)</span>`
          : sandevistanState.cooldown > 0
            ? `<span style="color:#9aa5a2">CD ${sandevistanState.cooldown}t</span>`
            : `<span style="color:#5ce1e6">READY</span>`;
      sandyLine = `\nSandevistan [Q]: ${sLabel}`;
    }

    this.statsBody.innerHTML =
      `<span style="color:#f0d848;font-weight:bold">${escapeHtml(playerName)}</span> <span style="color:#9aa5a2;font-size:11px">(${escapeHtml(archName)})</span>\n` +
      `<span style="${hpColor}">HP: ${stats.hp}/${stats.maxHp}</span>\n` +
      `Attack: ${stats.attack}\n` +
      `Defense: ${stats.defense}\n` +
      `<div class="stat-spacer"></div>` +
      `Cryptos: ${stats.cryptos}\n` +
      `Rep: ${stats.reputation} (${rank})${coolerLine}${humanityLine}${sandyLine}`;
  }

  public renderLevelPanel(state: LevelPanelState): void {
    if (this.audioBtn) {
      this.audioBtn.textContent = state.audioEnabled ? 'SFX:ON' : 'SFX:OFF';
      this.audioBtn.style.color = state.audioEnabled ? '' : '#9aa5a2';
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
      <div style="height:6px"></div>
      <div class="key-row"><span>Move (8-dir)</span><span class="key-cap">WASD/Arrows/Num</span></div>
      <div class="key-row"><span>Stairs / Peek</span><span class="key-cap">&lt;/&gt;/E · Wheel/PgUp</span></div>
      <div class="key-row"><span>Pickup / Use</span><span class="key-cap">G / 1-9</span></div>
      <div class="key-row"><span>FOV/Rain/SFX</span><span class="key-cap">F(${state.fovEnabled ? 'ON' : 'OFF'}) T(${state.rainEnabled ? 'ON' : 'OFF'}) M(${state.audioEnabled ? 'ON' : 'OFF'})</span></div>
      <div class="contract-box">
        <div class="contract-title">Contract (+${c.bonusCryptos}₵ · +${c.bonusRep} Rep)</div>
        <div class="contract-detail">${escapeHtml(c.targetMeatName)} (≥${c.minFreshness}%) → ${escapeHtml(c.restaurantName)}</div>
      </div>
    `;
  }

  public renderInventory(
    inventory: Item[],
    onUseSlot: (idx: number) => void,
    onDropSlot: (idx: number) => void
  ): void {
    this.inventoryBody.innerHTML = '';
    if (inventory.length === 0) {
      this.inventoryBody.innerHTML = `<div class="inv-empty">Empty — press G on items to grab.</div>`;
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
      } else if (item.category === 'meat') {
        const fresh = Math.round(item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const val = calculateMeatValue(item);
        const cutLabel = CUT_QUALITY_META[item.cutQuality ?? 'standard'].label;
        row.title = `${item.name} (${fresh}% ${grade.label} · ${cutLabel} · Est. ${val}₵) — ${item.description}`;
        const meta = document.createElement('span');
        meta.className = 'inv-meat-meta';
        meta.style.color = grade.color;
        meta.textContent = val > 0 ? `${fresh}%·${val}₵` : 'SPOIL';
        row.appendChild(meta);
      }

      const dropBtn = document.createElement('button');
      dropBtn.className = 'inv-drop';
      dropBtn.textContent = 'x';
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
    hint.textContent = 'Click or 1-9: Use/Equip · x: Drop';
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
      div.textContent = msg.text;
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
    activeContract?: ContractSpec
  ): void {
    if (!info) {
      this.setMouseviewHtml(`<div class="mv-meta">Hover over any ASCII tile to inspect it.</div>`);
      return;
    }

    if (info.visibility === 0) {
      this.setMouseviewHtml(`
        <div class="mv-title">Unexplored</div>
        <div class="mv-meta">Out of Sight · (${info.x}, ${info.y})</div>
        <div class="mv-desc">Obscured by darkness or solid walls.</div>
      `);
      return;
    }

    const levelTag =
      info.depthDelta === 0
        ? `Current Floor (Z=${info.z})`
        : `${info.depthDelta} Floor${info.depthDelta > 1 ? 's' : ''} Below (Z=${info.z})`;

    if (info.visibility === 1) {
      this.setMouseviewHtml(`
        <div class="mv-title">${escapeHtml(info.tile.name)}</div>
        <div class="mv-meta">${levelTag} · Last Seen (Memory) · (${info.x}, ${info.y})</div>
        <div class="mv-desc">${escapeHtml(info.tile.description)}</div>
      `);
      return;
    }

    const lightPct = Math.min(100, Math.round(info.lightLevel * 85));

    let title = info.tile.name;
    let desc = info.tile.description;
    if (info.vehicle) {
      title = info.vehicle.name;
      desc = info.vehicle.description;
    } else if (info.entity) {
      title = info.entity.name;
      if (info.entity.hostile) {
        let gourmetTag = '';
        if (gourmetScanner && info.entity.meatDrop) {
          const cleanEst = Math.round(info.entity.meatDrop.baseValue * 1.5 * 1.35);
          const isTarget = activeContract && activeContract.targetMeatName === info.entity.meatDrop.name;
          gourmetTag = ` [${isTarget ? '★ CONTRACT · ' : ''}T${info.entity.meatDrop.tier} ~${cleanEst}₵ Prime Clean]`;
        }
        desc = `HP ${info.entity.hp}/${info.entity.maxHp} · ATK ${info.entity.attack} · DEF ${info.entity.defense}${gourmetTag} · ${info.entity.description}`;
      } else {
        desc = info.entity.description;
      }
    } else if (info.item) {
      title = info.item.item.name;
      if (info.item.item.category === 'meat') {
        const fresh = Math.round(info.item.item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const cutLabel = CUT_QUALITY_META[info.item.item.cutQuality ?? 'standard'].label;
        const val = calculateMeatValue(info.item.item);
        desc = `[${fresh}% ${grade.label} · ${cutLabel} · ~${val}₵] ${info.item.item.description} (Press G)`;
      } else {
        desc = `${info.item.item.description} (Stand on tile & press G)`;
      }
    } else if (info.overheadSign) {
      const fl = info.overheadSign.floorsAbove;
      title = `${info.overheadSign.tile.name} (${fl}F Above · Z=${info.overheadSign.z})`;
      desc = `Overhead facade neon sign mounted ${fl} floor${fl > 1 ? 's' : ''} above. Scroll Mouse Wheel or press PageUp to peek!`;
    }

    this.setMouseviewHtml(`
      <div class="mv-title">${escapeHtml(title)}</div>
      <div class="mv-meta">${levelTag} · Light ${lightPct}% · (${info.x}, ${info.y})</div>
      <div class="mv-desc">${escapeHtml(desc)}</div>
    `);
  }
}
