import { CYBERWARE_CATALOG, CYBERWARE_LIST, CYBERWARE_SLOT_LABELS, CYBERWARE_SLOTS } from '../data/cyberware';
import { BESTIARY_CATALOG, BestiarySystem } from '../systems/bestiarySystem';
import { computeCyberwareEffects, MAX_HUMANITY } from '../systems/cyberwareSystem';
import { MAX_STASH_SLOTS } from '../systems/homebaseSystem';
import { CUT_QUALITY_META } from '../systems/sashimiSystem';
import { PLAYER_ARCHETYPES, TELEPORT_PRESETS } from '../systems/saveSystem';
import { getOfferDisplayName, RIPPERDOC_OFFERS, RIPPERDOC_TACTICAL_OFFERS } from '../systems/shopSystem';
import { CyberwareId, CyberwareSlot, InstalledCyberware, Item, PlayerArchetypeId, PlayerStats, SaveSlotData } from '../types';
import { escapeHtml } from './escapeHtml';

export interface DevCheatSpec {
  label: string;
  run: () => void;
}

export interface ModalsCallbacks {
  onPurchaseOffer: (idx: number) => void;
  onInstallCyberware: (id: CyberwareId) => void;
  onRemoveCyberware: (slot: CyberwareSlot) => void;
  getInstalledCyberware: () => InstalledCyberware;
  getNeuroBlockerTurns: () => number;
  getPlayerStats: () => PlayerStats;
  onSaveNow: () => void;
  onRestartRun: () => void;
  onStartNewRunner: (name: string, archetypeId: PlayerArchetypeId) => void;
  onLoadSave: (slot: SaveSlotData) => void;
  onDeleteSave: (slotId: string) => void;
  onTeleport: (x: number, y: number, z: number, label?: string) => void;
  onCopySpawnUrl: () => void;
  onRequestBestiary: () => void;
  onPodSleep: () => void;
  onDepositWeapon: (invIdx: number) => void;
  onWithdrawWeapon: (stashIdx: number) => void;
  getInventory: () => Item[];
  getPodStash: () => Item[];
  isBestiaryUnlocked: () => boolean;
  getBestiarySystem: () => BestiarySystem;
  getPlayerPos: () => { x: number; y: number; z: number };
  getSavesList: () => SaveSlotData[];
  getActiveSaveId: () => string;
  getLevelName: (z: number) => string;
  getDevCheats: () => DevCheatSpec[];
}

export class GameModals {
  public shopOpen = false;
  public savesOpen = false;
  public devOpen = false;
  public bestiaryOpen = false;
  public stashOpen = false;
  public introOpen = false;

  private shopModal: HTMLElement;
  private shopList: HTMLElement;
  private shopGearView: HTMLElement;
  private shopCyberView: HTMLElement;
  private shopTabGear: HTMLElement;
  private shopTabTactical: HTMLElement | null;
  private shopTabCyber: HTMLElement;
  private cyberSummary: HTMLElement;
  private cyberList: HTMLElement;
  private shopActiveTab: 'gear' | 'tactical' | 'cyberware' = 'gear';
  private savesModal: HTMLElement;
  private savesList: HTMLElement;
  private devModal: HTMLElement;
  private bestiaryModal: HTMLElement;
  private bestiarySummary: HTMLElement;
  private bestiaryList: HTMLElement;
  private stashModal: HTMLElement;
  private stashStoredHead: HTMLElement;
  private stashStoredList: HTMLElement;
  private stashCarriedList: HTMLElement;
  private introModal: HTMLElement | null;
  private bestiaryBtn: HTMLElement | null;
  private restartBtn: HTMLElement | null;
  private restartConfirmTimer: number | null = null;
  private bestiaryFilter: string = 'all';
  private devXInput: HTMLInputElement;
  private devYInput: HTMLInputElement;
  private devZInput: HTMLInputElement;
  private cb: ModalsCallbacks;

  constructor(callbacks: ModalsCallbacks) {
    this.cb = callbacks;
    this.shopModal = document.getElementById('shop-modal') as HTMLElement;
    this.shopList = document.getElementById('shop-list') as HTMLElement;
    this.shopGearView = document.getElementById('shop-gear-view') as HTMLElement;
    this.shopCyberView = document.getElementById('shop-cyber-view') as HTMLElement;
    this.shopTabGear = document.getElementById('shop-tab-gear') as HTMLElement;
    this.shopTabTactical = document.getElementById('shop-tab-tactical');
    this.shopTabCyber = document.getElementById('shop-tab-cyberware') as HTMLElement;
    this.cyberSummary = document.getElementById('cyber-summary') as HTMLElement;
    this.cyberList = document.getElementById('cyber-list') as HTMLElement;
    this.savesModal = document.getElementById('saves-modal') as HTMLElement;
    this.savesList = document.getElementById('saves-list') as HTMLElement;
    this.devModal = document.getElementById('dev-modal') as HTMLElement;
    this.bestiaryModal = document.getElementById('bestiary-modal') as HTMLElement;
    this.bestiarySummary = document.getElementById('bestiary-summary') as HTMLElement;
    this.bestiaryList = document.getElementById('bestiary-list') as HTMLElement;
    this.stashModal = document.getElementById('stash-modal') as HTMLElement;
    this.stashStoredHead = document.getElementById('stash-stored-head') as HTMLElement;
    this.stashStoredList = document.getElementById('stash-stored-list') as HTMLElement;
    this.stashCarriedList = document.getElementById('stash-carried-list') as HTMLElement;
    this.introModal = document.getElementById('intro-modal');
    this.bestiaryBtn = document.getElementById('open-bestiary-btn');
    this.restartBtn = document.getElementById('restart-run-btn');
    this.devXInput = document.getElementById('dev-x') as HTMLInputElement;
    this.devYInput = document.getElementById('dev-y') as HTMLInputElement;
    this.devZInput = document.getElementById('dev-z') as HTMLInputElement;

    document.getElementById('shop-close-btn')?.addEventListener('click', () => this.closeShop());
    this.shopTabGear.addEventListener('click', () => this.setShopTab('gear'));
    this.shopTabTactical?.addEventListener('click', () => this.setShopTab('tactical'));
    this.shopTabCyber.addEventListener('click', () => this.setShopTab('cyberware'));
    document.getElementById('open-saves-btn')?.addEventListener('click', () => this.openSaves());
    document.getElementById('saves-close-btn')?.addEventListener('click', () => this.closeSaves());
    document.getElementById('save-now-btn')?.addEventListener('click', () => this.cb.onSaveNow());
    this.restartBtn?.addEventListener('click', () => this.handleRestartClick());
    document.getElementById('dev-close-btn')?.addEventListener('click', () => this.closeDev());
    document.getElementById('bestiary-close-btn')?.addEventListener('click', () => this.closeBestiary());
    document.getElementById('stash-close-btn')?.addEventListener('click', () => this.closeStash());
    document.getElementById('pod-sleep-btn')?.addEventListener('click', () => this.cb.onPodSleep());
    document.getElementById('open-intro-btn')?.addEventListener('click', () => this.openIntro());
    document.getElementById('intro-close-btn')?.addEventListener('click', () => this.closeIntro());
    document.getElementById('intro-start-btn')?.addEventListener('click', () => this.closeIntro());
    this.bestiaryBtn?.addEventListener('click', () => this.cb.onRequestBestiary());

    const tabs = document.querySelectorAll<HTMLButtonElement>('.bestiary-tab');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.bestiaryFilter = tab.dataset.filter ?? 'all';
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        this.renderBestiary();
      });
    });

    this.setupSavesForm();
    this.setupDevPanel();
    this.syncBestiaryButton();
  }

  public get isAnyOpen(): boolean {
    return this.shopOpen || this.savesOpen || this.devOpen || this.bestiaryOpen || this.stashOpen || this.introOpen;
  }

  public openIntro(): void {
    if (!this.introModal) return;
    this.closeShop();
    this.closeSaves();
    this.closeBestiary();
    this.closeStash();
    this.closeDev();
    this.introOpen = true;
    this.introModal.classList.remove('hidden');
  }

  public closeIntro(): void {
    this.introOpen = false;
    this.introModal?.classList.add('hidden');
  }

  public syncBestiaryButton(): void {
    if (!this.bestiaryBtn) return;
    const unlocked = this.cb.isBestiaryUnlocked();
    this.bestiaryBtn.textContent = unlocked ? '[B:CODEX]' : '[B:CODEX*]';
    this.bestiaryBtn.classList.toggle('locked', !unlocked);
    this.bestiaryBtn.title = unlocked
      ? "Open Hunter's Bestiary / Bio-Codex (B)"
      : "Locked — Buy Hunter's Bio-Codex (25₵) at Ripperdoc Vance (1F)";
  }

  public openShop(): void {
    this.closeBestiary();
    this.closeStash();
    this.shopOpen = true;
    this.setShopTab(this.shopActiveTab);
    this.shopModal.classList.remove('hidden');
  }

  public get activeShopTab(): 'gear' | 'tactical' | 'cyberware' {
    return this.shopActiveTab;
  }

  public setShopTab(tab: 'gear' | 'tactical' | 'cyberware'): void {
    this.shopActiveTab = tab;
    const isCyber = tab === 'cyberware';
    this.shopTabGear.classList.toggle('active', tab === 'gear');
    this.shopTabTactical?.classList.toggle('active', tab === 'tactical');
    this.shopTabCyber.classList.toggle('active', isCyber);
    this.shopGearView.classList.toggle('hidden', isCyber);
    this.shopCyberView.classList.toggle('hidden', !isCyber);
    if (!isCyber) {
      this.renderShop();
    } else {
      this.renderCyberware();
    }
  }

  public closeShop(): void {
    this.shopOpen = false;
    this.shopModal.classList.add('hidden');
  }

  public renderCyberware(): void {
    const installed = this.cb.getInstalledCyberware();
    const stats = this.cb.getPlayerStats();
    const neuroTurns = this.cb.getNeuroBlockerTurns();
    const fx = computeCyberwareEffects(installed, 0, neuroTurns);

    const hColor = fx.neuroBlockerActive
      ? '#a887ff'
      : fx.humanityState === 'cyberpsycho'
        ? '#ff6868'
        : fx.humanityState === 'edgerunner'
          ? '#f0d848'
          : '#64e84c';
    const stateLabel =
      fx.humanityState === 'cyberpsycho'
        ? fx.neuroBlockerActive
          ? `CYBERPSYCHO (SUPPRESSED · ${neuroTurns}t)`
          : 'CYBERPSYCHO (-20% Luxury Sales)'
        : fx.humanityState === 'edgerunner'
          ? fx.neuroBlockerActive
            ? `EDGERUNNER (+2 ATK · BLK ${neuroTurns}t)`
            : 'EDGERUNNER (+2 ATK)'
          : 'STABLE';

    this.cyberSummary.innerHTML = `
      <span>Humanity: <b style="color:${hColor}">${fx.humanity}/${MAX_HUMANITY}</b> (${stateLabel})</span>
      <span>Cryptos: <b>${stats.cryptos}₵</b> · Rep <b>${stats.reputation}</b></span>
    `;

    this.cyberList.innerHTML = '';
    for (const slot of CYBERWARE_SLOTS) {
      const currentId = installed[slot];
      const currentSpec = currentId ? CYBERWARE_CATALOG[currentId] : undefined;

      const header = document.createElement('div');
      header.className = 'cyber-slot-header';
      header.innerHTML = `<span>${escapeHtml(CYBERWARE_SLOT_LABELS[slot])}${currentSpec ? ` — ${escapeHtml(currentSpec.name)}` : ' — Empty'}</span>`;

      if (currentSpec) {
        const remBtn = document.createElement('button');
        remBtn.className = 'inv-drop';
        remBtn.textContent = `[REMOVE +${Math.floor(currentSpec.price * 0.5)}₵]`;
        remBtn.addEventListener('click', () => this.cb.onRemoveCyberware(slot));
        header.appendChild(remBtn);
      }
      this.cyberList.appendChild(header);

      const slotOffers = CYBERWARE_LIST.filter((c) => c.slot === slot);
      for (const spec of slotOffers) {
        const isInstalled = currentId === spec.id;
        const repLocked = stats.reputation < spec.minRep;
        const tradeIn = currentSpec && !isInstalled ? Math.floor(currentSpec.price * 0.5) : 0;
        const netCost = Math.max(0, spec.price - tradeIn);

        const row = document.createElement('div');
        row.className = `cyber-row${isInstalled ? ' installed' : ''}${repLocked && !isInstalled ? ' locked' : ''}`;
        row.innerHTML = `
          <div class="cyber-info">
            <span class="cyber-name">${escapeHtml(spec.name)} <span style="color:#5ce1e6;font-weight:normal">(${escapeHtml(spec.shortTag)})</span></span>
            <span class="cyber-desc">${escapeHtml(spec.description)}</span>
          </div>
          <div class="cyber-meta">
            ${isInstalled ? '<span style="color:#64e84c">INSTALLED</span>' : `${netCost}₵`}<br/>
            <span style="color:#9aa5a2;font-size:10px">-${spec.humanityCost} Hum${spec.minRep > 0 ? ` · ${spec.minRep} Rep` : ''}</span>
          </div>
        `;
        if (!isInstalled) {
          row.addEventListener('click', () => this.cb.onInstallCyberware(spec.id));
        }
        this.cyberList.appendChild(row);
      }
    }
  }

  public renderShop(): void {
    this.shopList.innerHTML = '';
    const bestiaryOwned = this.cb.isBestiaryUnlocked();
    const offers = this.shopActiveTab === 'tactical' ? RIPPERDOC_TACTICAL_OFFERS : RIPPERDOC_OFFERS;
    offers.forEach((offer, idx) => {
      const owned = Boolean(offer.unlocksBestiary && bestiaryOwned);
      const row = document.createElement('div');
      row.className = `shop-row${owned ? ' owned' : ''}`;
      row.innerHTML = `
        <span class="shop-row-name">${idx + 1}. ${escapeHtml(getOfferDisplayName(offer))}</span>
        <span class="shop-row-tag">${escapeHtml(offer.tag)}</span>
        <span class="shop-row-price">${owned ? 'OWNED' : `${offer.price}₵`}</span>
      `;
      row.addEventListener('click', () => this.cb.onPurchaseOffer(idx));
      this.shopList.appendChild(row);
    });
  }

  public openStash(): void {
    this.closeShop();
    this.closeSaves();
    this.closeDev();
    this.closeBestiary();
    this.stashOpen = true;
    this.renderStash();
    this.stashModal.classList.remove('hidden');
  }

  public closeStash(): void {
    this.stashOpen = false;
    this.stashModal.classList.add('hidden');
  }

  public renderStash(): void {
    const stash = this.cb.getPodStash();
    const inv = this.cb.getInventory();
    this.stashStoredHead.textContent = `── STORED WEAPONS (${stash.length}/${MAX_STASH_SLOTS}) ──`;

    this.stashStoredList.innerHTML = '';
    if (stash.length === 0) {
      this.stashStoredList.innerHTML = `<div class="inv-empty">-- locker empty (click carried weapon below to store) --</div>`;
    } else {
      stash.forEach((weapon, idx) => {
        const row = document.createElement('div');
        row.className = 'shop-row';
        const atk = weapon.attackBonus ? `+${weapon.attackBonus} ATK` : '';
        const cut = weapon.cutStyle ? ` | ${weapon.cutStyle}` : '';
        row.innerHTML = `
          <span class="shop-row-name">${escapeHtml(weapon.name)}</span>
          <span class="shop-row-tag">${escapeHtml(atk + cut)}</span>
          <span class="shop-row-price">[TAKE]</span>
        `;
        row.addEventListener('click', () => this.cb.onWithdrawWeapon(idx));
        this.stashStoredList.appendChild(row);
      });
    }

    this.stashCarriedList.innerHTML = '';
    const carriedWeapons: Array<{ item: Item; invIdx: number }> = [];
    inv.forEach((item, invIdx) => {
      if (item.category === 'weapon') carriedWeapons.push({ item, invIdx });
    });

    if (carriedWeapons.length === 0) {
      this.stashCarriedList.innerHTML = `<div class="inv-empty">-- no weapons in inventory --</div>`;
    } else {
      for (const { item, invIdx } of carriedWeapons) {
        const row = document.createElement('div');
        row.className = 'shop-row';
        const atk = item.attackBonus ? `+${item.attackBonus} ATK` : '';
        const eq = item.equipped ? ' [E]' : '';
        row.innerHTML = `
          <span class="shop-row-name">${escapeHtml(item.name)}${eq}</span>
          <span class="shop-row-tag">${escapeHtml(atk)}</span>
          <span class="shop-row-price">[STORE]</span>
        `;
        row.addEventListener('click', () => this.cb.onDepositWeapon(invIdx));
        this.stashCarriedList.appendChild(row);
      }
    }
  }

  public openBestiary(): void {
    this.closeShop();
    this.closeSaves();
    this.closeDev();
    this.closeStash();
    this.bestiaryOpen = true;
    this.renderBestiary();
    this.bestiaryModal.classList.remove('hidden');
  }

  public closeBestiary(): void {
    this.bestiaryOpen = false;
    this.bestiaryModal.classList.add('hidden');
  }

  public renderBestiary(): void {
    const sys = this.cb.getBestiarySystem();
    const counts = sys.getCounts();
    this.bestiarySummary.innerHTML = `
      <span>Discovered: <b>${counts.discovered}/${counts.total}</b></span>
      <span>Harvested: <b>${counts.harvested}/${counts.total}</b></span>
    `;

    this.bestiaryList.innerHTML = '';
    const entries =
      this.bestiaryFilter === 'all'
        ? BESTIARY_CATALOG
        : BESTIARY_CATALOG.filter((e) => String(e.habitatZ) === this.bestiaryFilter);

    for (const entry of entries) {
      const rec = sys.getProgress(entry.templateId);
      const card = document.createElement('div');

      if (!rec.seen) {
        card.className = 'bestiary-card undiscovered';
        card.innerHTML = `
          <div class="bestiary-card-head">
            <div class="bestiary-card-title">
              <span class="bestiary-glyph">?</span>
              <span>??? (Unencountered)</span>
            </div>
            <span class="bestiary-meta">Tier ${entry.meatTier}</span>
          </div>
          <div class="bestiary-meta">Habitat: ${escapeHtml(entry.habitatLabel)} · ${escapeHtml(entry.habitatDetail)}</div>
        `;
      } else {
        card.className = 'bestiary-card';
        const fgColor = `rgb(${entry.fg.r}, ${entry.fg.g}, ${entry.fg.b})`;
        const statusBadge =
          rec.harvestedCount > 0
            ? `<span class="bestiary-badge">★ HARVESTED ×${rec.harvestedCount}${rec.bestCut ? ` · Best: ${CUT_QUALITY_META[rec.bestCut].label}` : ''}</span>`
            : `<span class="bestiary-badge seen">ENCOUNTERED</span>`;
        card.innerHTML = `
          <div class="bestiary-card-head">
            <div class="bestiary-card-title">
              <span class="bestiary-glyph" style="color:${fgColor}">${escapeHtml(entry.glyph)}</span>
              <span>${escapeHtml(entry.name)}</span>
            </div>
            ${statusBadge}
          </div>
          <div class="bestiary-meta">Habitat: ${escapeHtml(entry.habitatLabel)} — ${escapeHtml(entry.habitatDetail)}</div>
          <div class="bestiary-meta">Drop: <b>${escapeHtml(entry.meatName)}</b> (Tier ${entry.meatTier} · Base ${entry.baseMeatValue}₵) · HP ${entry.hp} / ATK ${entry.attack} / DEF ${entry.defense}</div>
          <div class="bestiary-weapon">Best Cut Weapon: ${escapeHtml(entry.bestWeaponTip)}</div>
          <div class="bestiary-alt">Tip: ${escapeHtml(entry.altWeaponTip)}</div>
        `;
      }

      this.bestiaryList.appendChild(card);
    }
  }

  public openSaves(): void {
    this.closeShop();
    this.closeDev();
    this.closeBestiary();
    this.savesOpen = true;
    this.renderSavesList();
    this.savesModal.classList.remove('hidden');
  }

  public closeSaves(): void {
    this.savesOpen = false;
    this.resetRestartConfirm();
    this.savesModal.classList.add('hidden');
  }

  private resetRestartConfirm(): void {
    if (this.restartConfirmTimer !== null) {
      window.clearTimeout(this.restartConfirmTimer);
      this.restartConfirmTimer = null;
    }
    if (this.restartBtn) {
      this.restartBtn.textContent = '[RESTART RUN]';
      this.restartBtn.classList.remove('confirming');
    }
  }

  private handleRestartClick(): void {
    if (!this.restartBtn) return;
    if (this.restartConfirmTimer !== null) {
      this.resetRestartConfirm();
      this.cb.onRestartRun();
      return;
    }
    this.restartBtn.textContent = '[CONFIRM RESTART?]';
    this.restartBtn.classList.add('confirming');
    this.restartConfirmTimer = window.setTimeout(() => {
      this.resetRestartConfirm();
    }, 4000);
  }

  public renderSavesList(): void {
    this.savesList.innerHTML = '';
    const list = this.cb.getSavesList();
    const activeId = this.cb.getActiveSaveId();

    if (list.length === 0) {
      this.savesList.innerHTML = `<div class="inv-empty">No saved runners yet.</div>`;
      return;
    }

    for (const slot of list) {
      const row = document.createElement('div');
      row.className = `save-row${slot.id === activeId ? ' active' : ''}`;
      const archName = PLAYER_ARCHETYPES[slot.archetypeId]?.name ?? slot.archetypeId;
      const floorName = this.cb.getLevelName(slot.playerPos.z);

      const meta = document.createElement('div');
      meta.className = 'save-meta';
      meta.innerHTML = `
        <span class="save-name">${escapeHtml(slot.playerName)} · ${escapeHtml(archName)}${slot.id === activeId ? ' [ACTIVE]' : ''}</span>
        <span class="save-sub">${floorName} · ${slot.stats.cryptos}₵ · Rep ${slot.stats.reputation}</span>
      `;

      const btns = document.createElement('div');
      btns.className = 'save-btns';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'dev-btn dev-btn-accent';
      loadBtn.textContent = '[LOAD]';
      loadBtn.addEventListener('click', () => {
        this.cb.onLoadSave(slot);
        this.closeSaves();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'inv-drop';
      delBtn.textContent = '[DEL]';
      delBtn.addEventListener('click', () => {
        this.cb.onDeleteSave(slot.id);
        this.renderSavesList();
      });

      btns.appendChild(loadBtn);
      btns.appendChild(delBtn);
      row.appendChild(meta);
      row.appendChild(btns);
      this.savesList.appendChild(row);
    }
  }

  public openDev(): void {
    this.closeShop();
    this.closeSaves();
    this.closeBestiary();
    this.devOpen = true;
    this.syncDevCoords();
    this.devModal.classList.remove('hidden');
  }

  public closeDev(): void {
    this.devOpen = false;
    this.devModal.classList.add('hidden');
  }

  public syncDevCoords(): void {
    const p = this.cb.getPlayerPos();
    this.devXInput.value = String(p.x);
    this.devYInput.value = String(p.y);
    this.devZInput.value = String(p.z);
  }

  private setupSavesForm(): void {
    const classSelect = document.getElementById('new-runner-class') as HTMLSelectElement | null;
    const descEl = document.getElementById('new-runner-desc');
    const nameInput = document.getElementById('new-runner-name') as HTMLInputElement | null;
    const createBtn = document.getElementById('create-runner-btn');

    if (classSelect) {
      classSelect.innerHTML = '';
      for (const arch of Object.values(PLAYER_ARCHETYPES)) {
        const opt = document.createElement('option');
        opt.value = arch.id;
        opt.textContent = arch.name;
        classSelect.appendChild(opt);
      }
      const updateDesc = () => {
        const arch = PLAYER_ARCHETYPES[classSelect.value as PlayerArchetypeId];
        if (descEl && arch) descEl.textContent = arch.description;
      };
      classSelect.addEventListener('change', updateDesc);
      updateDesc();
    }

    createBtn?.addEventListener('click', () => {
      const chosenName = nameInput?.value || 'Vex';
      const chosenClass = (classSelect?.value as PlayerArchetypeId) || 'gutter_runner';
      this.cb.onStartNewRunner(chosenName, chosenClass);
      if (nameInput) nameInput.value = '';
    });
  }

  private setupDevPanel(): void {
    const tpContainer = document.getElementById('dev-teleports');
    if (tpContainer) {
      tpContainer.innerHTML = '';
      for (const preset of Object.values(TELEPORT_PRESETS)) {
        const btn = document.createElement('button');
        btn.className = 'dev-btn';
        btn.textContent = `[${preset.label}]`;
        btn.addEventListener('click', () => this.cb.onTeleport(preset.x, preset.y, preset.z, preset.label));
        tpContainer.appendChild(btn);
      }
    }

    document.getElementById('dev-tp-btn')?.addEventListener('click', () => {
      this.cb.onTeleport(Number(this.devXInput.value), Number(this.devYInput.value), Number(this.devZInput.value));
    });

    document.getElementById('dev-copy-url-btn')?.addEventListener('click', () => {
      this.cb.onCopySpawnUrl();
    });

    const cheatsContainer = document.getElementById('dev-cheats');
    if (cheatsContainer) {
      cheatsContainer.innerHTML = '';
      for (const ch of this.cb.getDevCheats()) {
        const btn = document.createElement('button');
        btn.className = 'dev-btn';
        btn.textContent = `[${ch.label}]`;
        btn.addEventListener('click', ch.run);
        cheatsContainer.appendChild(btn);
      }
    }
  }
}
