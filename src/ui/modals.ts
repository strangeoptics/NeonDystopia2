import { PLAYER_ARCHETYPES, TELEPORT_PRESETS } from '../systems/saveSystem';
import { getOfferDisplayName, RIPPERDOC_OFFERS } from '../systems/shopSystem';
import { PlayerArchetypeId, SaveSlotData } from '../types';
import { escapeHtml } from './escapeHtml';

export interface DevCheatSpec {
  label: string;
  run: () => void;
}

export interface ModalsCallbacks {
  onPurchaseOffer: (idx: number) => void;
  onSaveNow: () => void;
  onStartNewRunner: (name: string, archetypeId: PlayerArchetypeId) => void;
  onLoadSave: (slot: SaveSlotData) => void;
  onDeleteSave: (slotId: string) => void;
  onTeleport: (x: number, y: number, z: number, label?: string) => void;
  onCopySpawnUrl: () => void;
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

  private shopModal: HTMLElement;
  private shopList: HTMLElement;
  private savesModal: HTMLElement;
  private savesList: HTMLElement;
  private devModal: HTMLElement;
  private devXInput: HTMLInputElement;
  private devYInput: HTMLInputElement;
  private devZInput: HTMLInputElement;
  private cb: ModalsCallbacks;

  constructor(callbacks: ModalsCallbacks) {
    this.cb = callbacks;
    this.shopModal = document.getElementById('shop-modal') as HTMLElement;
    this.shopList = document.getElementById('shop-list') as HTMLElement;
    this.savesModal = document.getElementById('saves-modal') as HTMLElement;
    this.savesList = document.getElementById('saves-list') as HTMLElement;
    this.devModal = document.getElementById('dev-modal') as HTMLElement;
    this.devXInput = document.getElementById('dev-x') as HTMLInputElement;
    this.devYInput = document.getElementById('dev-y') as HTMLInputElement;
    this.devZInput = document.getElementById('dev-z') as HTMLInputElement;

    document.getElementById('shop-close-btn')?.addEventListener('click', () => this.closeShop());
    document.getElementById('open-saves-btn')?.addEventListener('click', () => this.openSaves());
    document.getElementById('saves-close-btn')?.addEventListener('click', () => this.closeSaves());
    document.getElementById('save-now-btn')?.addEventListener('click', () => this.cb.onSaveNow());
    document.getElementById('dev-close-btn')?.addEventListener('click', () => this.closeDev());

    this.setupSavesForm();
    this.setupDevPanel();
  }

  public get isAnyOpen(): boolean {
    return this.shopOpen || this.savesOpen || this.devOpen;
  }

  public openShop(): void {
    this.shopOpen = true;
    this.renderShop();
    this.shopModal.classList.remove('hidden');
  }

  public closeShop(): void {
    this.shopOpen = false;
    this.shopModal.classList.add('hidden');
  }

  public renderShop(): void {
    this.shopList.innerHTML = '';
    RIPPERDOC_OFFERS.forEach((offer, idx) => {
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML = `
        <span class="shop-row-name">${idx + 1}. ${getOfferDisplayName(offer)}</span>
        <span class="shop-row-tag">${offer.tag}</span>
        <span class="shop-row-price">${offer.price}₵</span>
      `;
      row.addEventListener('click', () => this.cb.onPurchaseOffer(idx));
      this.shopList.appendChild(row);
    });
  }

  public openSaves(): void {
    this.closeShop();
    this.closeDev();
    this.savesOpen = true;
    this.renderSavesList();
    this.savesModal.classList.remove('hidden');
  }

  public closeSaves(): void {
    this.savesOpen = false;
    this.savesModal.classList.add('hidden');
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
      loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', () => {
        this.cb.onLoadSave(slot);
        this.closeSaves();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'inv-drop';
      delBtn.textContent = 'Del';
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
        btn.textContent = preset.label;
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
        btn.textContent = ch.label;
        btn.addEventListener('click', ch.run);
        cheatsContainer.appendChild(btn);
      }
    }
  }
}
