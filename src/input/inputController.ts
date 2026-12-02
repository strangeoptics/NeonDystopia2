export interface InputCallbacks {
  onResize: () => void;
  onMouseMove: (clientX: number, clientY: number) => void;
  onMouseLeave: () => void;
  onCanvasClick: (clientX: number, clientY: number) => void;
  onWheelZPeek: (delta: number) => void;
  onToggleDev: () => void;
  onCloseModals: () => void;
  onCloseShop: () => void;
  onPurchaseOffer: (idx: number) => void;
  onToggleSaves: () => void;
  onToggleBestiary: () => void;
  onToggleIntro: () => void;
  onZPeek: (delta: number) => void;
  onResetZPeek: () => void;
  onRespawn: () => void;
  onMove: (dx: number, dy: number) => void;
  onWaitTurn: () => void;
  onUseStairs: (dir: 'up' | 'down' | 'auto') => void;
  onPickup: () => void;
  onUseInventorySlot: (slotIdx: number) => void;
  onQuickAim: () => void;
  onTargetMove: (dx: number, dy: number) => void;
  onTargetCycle: () => void;
  onTargetConfirm: () => void;
  onTargetCancel: () => void;
  onToggleFov: () => void;
  onToggleRain: () => void;
  onToggleAudio: () => void;
  onActivateSandevistan: () => void;
  onUserGesture: () => void;
  isDead: () => boolean;
  isTargeting: () => boolean;
  isDevOpen: () => boolean;
  isSavesOpen: () => boolean;
  isShopOpen: () => boolean;
  isBestiaryOpen: () => boolean;
  isStashOpen: () => boolean;
  isIntroOpen: () => boolean;
}

export class InputController {
  private cb: InputCallbacks;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.cb = callbacks;
    this.bind(canvas);
  }

  private bind(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => this.cb.onResize());

    window.addEventListener('pointerdown', () => {
      this.cb.onUserGesture();
    });

    const audioBtn = document.getElementById('toggle-audio-btn');
    audioBtn?.addEventListener('click', () => {
      this.cb.onUserGesture();
      this.cb.onToggleAudio();
    });

    window.addEventListener('keydown', (e) => {
      this.cb.onUserGesture();
      if (e.repeat && (e.key === 'e' || e.key === 'E' || e.key === '<' || e.key === '>')) {
        return;
      }
      if (this.handleKeyDown(e)) {
        e.preventDefault();
      }
    });

    canvas.addEventListener('mousemove', (e) => {
      this.cb.onMouseMove(e.clientX, e.clientY);
    });

    canvas.addEventListener('click', (e) => {
      if (this.cb.isTargeting()) {
        this.cb.onCanvasClick(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener('contextmenu', (e) => {
      if (this.cb.isTargeting()) {
        e.preventDefault();
        this.cb.onTargetCancel();
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (
          this.cb.isShopOpen() ||
          this.cb.isSavesOpen() ||
          this.cb.isDevOpen() ||
          this.cb.isBestiaryOpen() ||
          this.cb.isStashOpen() ||
          this.cb.isIntroOpen()
        )
          return;
        e.preventDefault();
        this.cb.onWheelZPeek(e.deltaY < 0 ? 1 : -1);
      },
      { passive: false }
    );

    canvas.addEventListener('mouseleave', () => {
      this.cb.onMouseLeave();
    });
  }

  private handleKeyDown(e: KeyboardEvent): boolean {
    const key = e.key;
    const code = e.code;

    // Dev Panel toggle: Ctrl+Shift+D or F9
    if ((e.ctrlKey && e.shiftKey && (key === 'D' || key === 'd')) || key === 'F9') {
      this.cb.onToggleDev();
      return true;
    }

    // Allow normal typing when focused in an input/select inside a modal
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      if (key === 'Escape') {
        this.cb.onCloseModals();
        return true;
      }
      return false;
    }

    if (this.cb.isIntroOpen()) {
      if (key === 'Escape' || key === 'Enter' || key === ' ' || key === '?') {
        this.cb.onToggleIntro();
        return true;
      }
      return true;
    }

    if (this.cb.isDevOpen()) {
      if (key === 'Escape') {
        this.cb.onCloseModals();
        return true;
      }
      return false;
    }

    if (this.cb.isSavesOpen()) {
      if (key === 'Escape' || key === 'p' || key === 'P') {
        this.cb.onToggleSaves();
        return true;
      }
      return false;
    }

    if (this.cb.isStashOpen()) {
      if (key === 'Escape') {
        this.cb.onCloseModals();
        return true;
      }
      return true;
    }

    if (this.cb.isBestiaryOpen()) {
      if (key === 'Escape' || key === 'b' || key === 'B') {
        this.cb.onToggleBestiary();
        return true;
      }
      return true;
    }

    if (this.cb.isShopOpen()) {
      if (key === 'Escape') {
        this.cb.onCloseShop();
        return true;
      }
      if (key >= '1' && key <= '9') {
        this.cb.onPurchaseOffer(parseInt(key, 10) - 1);
        return true;
      }
      return true;
    }

    if (this.cb.isTargeting()) {
      if (key === 'Escape') {
        this.cb.onTargetCancel();
        return true;
      }
      if (key === 'Tab') {
        this.cb.onTargetCycle();
        return true;
      }
      if (key === 'Enter' || key === ' ' || key === 'e' || key === 'E' || key === 'v' || key === 'V') {
        this.cb.onTargetConfirm();
        return true;
      }
      let tdx = 0;
      let tdy = 0;
      if (code === 'Numpad8' || key === 'ArrowUp' || key === 'w' || key === 'W') tdy = -1;
      else if (code === 'Numpad2' || key === 'ArrowDown' || key === 's' || key === 'S') tdy = 1;
      else if (code === 'Numpad4' || key === 'ArrowLeft' || key === 'a' || key === 'A') tdx = -1;
      else if (code === 'Numpad6' || key === 'ArrowRight' || key === 'd' || key === 'D') tdx = 1;
      else if (code === 'Numpad7') { tdx = -1; tdy = -1; }
      else if (code === 'Numpad9') { tdx = 1; tdy = -1; }
      else if (code === 'Numpad1') { tdx = -1; tdy = 1; }
      else if (code === 'Numpad3') { tdx = 1; tdy = 1; }
      if (tdx !== 0 || tdy !== 0) {
        this.cb.onTargetMove(tdx, tdy);
        return true;
      }
      return true;
    }

    if (key === 'p' || key === 'P') {
      this.cb.onToggleSaves();
      return true;
    }
    if (key === 'b' || key === 'B') {
      this.cb.onToggleBestiary();
      return true;
    }
    if (key === '?') {
      this.cb.onToggleIntro();
      return true;
    }

    if (key === 'PageUp') {
      this.cb.onZPeek(1);
      return true;
    }
    if (key === 'PageDown') {
      this.cb.onZPeek(-1);
      return true;
    }
    if (key === 'Home' || key === '0') {
      this.cb.onResetZPeek();
      return true;
    }

    if (this.cb.isDead()) {
      if (key === 'r' || key === 'R') {
        this.cb.onRespawn();
        return true;
      }
      return false;
    }

    let dx = 0;
    let dy = 0;

    // Numpad 8-directional movement (checked via e.code so top-row 1-9 remain inventory hotkeys)
    if (code === 'Numpad8') dy = -1;
    else if (code === 'Numpad2') dy = 1;
    else if (code === 'Numpad4') dx = -1;
    else if (code === 'Numpad6') dx = 1;
    else if (code === 'Numpad7') { dx = -1; dy = -1; }
    else if (code === 'Numpad9') { dx = 1; dy = -1; }
    else if (code === 'Numpad1') { dx = -1; dy = 1; }
    else if (code === 'Numpad3') { dx = 1; dy = 1; }
    else if (code === 'Numpad5' || key === ' ') {
      this.cb.onWaitTurn();
      return true;
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W') dy = -1;
    else if (key === 'ArrowDown' || key === 's' || key === 'S') dy = 1;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') dx = -1;
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') dx = 1;
    else if (key === '<' || key === ',') {
      this.cb.onUseStairs('up');
      return true;
    } else if (key === '>' || key === '.') {
      this.cb.onUseStairs('down');
      return true;
    } else if (key === 'e' || key === 'E' || key === 'Enter') {
      this.cb.onUseStairs('auto');
      return true;
    } else if (key === 'g' || key === 'G') {
      this.cb.onPickup();
      return true;
    } else if (key >= '1' && key <= '9') {
      this.cb.onUseInventorySlot(parseInt(key, 10) - 1);
      return true;
    } else if (key === 'f' || key === 'F') {
      this.cb.onToggleFov();
      return true;
    } else if (key === 't' || key === 'T') {
      this.cb.onToggleRain();
      return true;
    } else if (key === 'm' || key === 'M') {
      this.cb.onToggleAudio();
      return true;
    } else if (key === 'q' || key === 'Q') {
      this.cb.onActivateSandevistan();
      return true;
    } else if (key === 'v' || key === 'V') {
      this.cb.onQuickAim();
      return true;
    } else {
      return false;
    }

    this.cb.onMove(dx, dy);
    return true;
  }
}
