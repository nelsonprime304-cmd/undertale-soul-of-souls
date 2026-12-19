import type { BattlePhase, RtsOrderMode, SoulAbilityId, WorldState } from '../core/types.ts';

export interface InputCallbacks {
  getGameMode: () => WorldState['gameMode'];
  getBattlePhase?: () => BattlePhase | null;
  onAnyUserGesture?: () => void;

  // Playing mode actions
  onAbility: (id: SoulAbilityId) => void;
  onBasicStrike?: () => void;
  onDash: () => void;
  onInteract: () => void;
  onOrder: (mode: RtsOrderMode) => void;
  onBuildNearest: () => void;
  onToggleMinimap: () => void;
  onToggleInventory: () => void;
  onToggleSlowMo: () => void;
  onCameraOrbit: (deltaYaw: number, deltaPitch?: number) => void;
  onCameraZoom: (delta: number) => void;
  onCameraRecenter: () => void;
  onEscape: () => void;

  // Mouse interactions on the 3D viewport
  onViewportLeftClick: (clientX: number, clientY: number) => void;
  onViewportRightClick: (clientX: number, clientY: number) => void;

  // Dialogue mode
  onDialogueAdvance: () => void;

  // Battle mode
  onBattleMoveMenu: (dx: number, dy: number) => void;
  onBattleConfirm: () => void;
  onBattleCancel: () => void;
  onBattleResonance?: () => void;
}

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const PREVENT_DEFAULT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export class InputController {
  private readonly viewportEl: HTMLElement;
  private readonly callbacks: InputCallbacks;
  private readonly pressedKeys = new Set<string>();
  private battleResonanceQueued = false;
  private lastMode: WorldState['gameMode'] | null = null;

  // Mouse tracking on 3D viewport
  private leftDown = false;
  private leftStartX = 0;
  private leftStartY = 0;

  private rightDown = false;
  private rightDragged = false;
  private rightStartX = 0;
  private rightStartY = 0;
  private rightLastX = 0;
  private rightLastY = 0;

  // Bound listeners for clean disposal
  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundBlur: () => void;
  private readonly boundPointerDownGlobal: () => void;
  private readonly boundMouseDown: (e: MouseEvent) => void;
  private readonly boundMouseMove: (e: MouseEvent) => void;
  private readonly boundMouseUp: (e: MouseEvent) => void;
  private readonly boundWheel: (e: WheelEvent) => void;
  private readonly boundContextMenu: (e: MouseEvent) => void;

  constructor(viewportEl: HTMLElement, callbacks: InputCallbacks) {
    this.viewportEl = viewportEl;
    this.callbacks = callbacks;

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.clearKeys();
    this.boundPointerDownGlobal = () => this.callbacks.onAnyUserGesture?.();
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseUp = (e) => this.handleMouseUp(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundContextMenu = (e) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('pointerdown', this.boundPointerDownGlobal);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);

    this.viewportEl.addEventListener('mousedown', this.boundMouseDown);
    this.viewportEl.addEventListener('wheel', this.boundWheel, { passive: false });
    this.viewportEl.addEventListener('contextmenu', this.boundContextMenu);
  }

  /**
   * Returns normalized continuous WASD / Arrow movement vector ({ x: -1..1, y: -1..1 }).
   * W / ArrowUp -> y: -1, S / ArrowDown -> y: +1, A / ArrowLeft -> x: -1, D / ArrowRight -> x: +1.
   */
  public getMoveVector(): { x: number; y: number } {
    const mode = this.callbacks.getGameMode();
    if (this.lastMode !== mode) {
      // Avoid sticky movement keys across mode transitions
      if (mode !== 'playing' && mode !== 'battle') {
        this.pressedKeys.clear();
      }
      this.lastMode = mode;
    }

    if (mode !== 'playing' && mode !== 'battle') {
      return { x: 0, y: 0 };
    }

    let x = 0;
    let y = 0;
    if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) x -= 1;
    if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) x += 1;
    if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) y -= 1;
    if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  /**
   * Consumes queued Space / Shift in-box Soul Resonance trigger during Battle enemy turns.
   */
  public consumeBattleResonance(): boolean {
    if (!this.battleResonanceQueued) return false;
    this.battleResonanceQueued = false;
    return true;
  }

  public clearKeys(): void {
    this.pressedKeys.clear();
    this.battleResonanceQueued = false;
    this.leftDown = false;
    this.rightDown = false;
    this.rightDragged = false;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('pointerdown', this.boundPointerDownGlobal);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);

    this.viewportEl.removeEventListener('mousedown', this.boundMouseDown);
    this.viewportEl.removeEventListener('wheel', this.boundWheel);
    this.viewportEl.removeEventListener('contextmenu', this.boundContextMenu);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.callbacks.onAnyUserGesture?.();

    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (PREVENT_DEFAULT_KEYS.has(e.code)) {
      e.preventDefault();
    }

    if (MOVE_KEYS.has(e.code)) {
      this.pressedKeys.add(e.code);
    }

    const mode = this.callbacks.getGameMode();

    if (mode === 'playing') {
      this.handlePlayingKeyDown(e);
    } else if (mode === 'dialogue') {
      this.handleDialogueKeyDown(e);
    } else if (mode === 'battle') {
      this.handleBattleKeyDown(e);
    } else if (e.code === 'Escape' && !e.repeat) {
      this.callbacks.onEscape();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (MOVE_KEYS.has(e.code)) {
      this.pressedKeys.delete(e.code);
    }
  }

  private handlePlayingKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;

    switch (e.code) {
      case 'Digit1':
      case 'Numpad1':
        this.callbacks.onAbility('pulse');
        break;
      case 'Digit2':
      case 'Numpad2':
        this.callbacks.onAbility('domain');
        break;
      case 'Digit3':
      case 'Numpad3':
        this.callbacks.onAbility('awakening');
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.callbacks.onDash();
        break;
      case 'KeyE':
        this.callbacks.onInteract();
        break;
      case 'KeyF':
        this.callbacks.onBasicStrike?.();
        break;
      case 'KeyR':
        this.callbacks.onOrder('rally');
        break;
      case 'KeyT':
        this.callbacks.onOrder('evacuate');
        break;
      case 'KeyB':
        this.callbacks.onBuildNearest();
        break;
      case 'KeyM':
        this.callbacks.onToggleMinimap();
        break;
      case 'KeyI':
        this.callbacks.onToggleInventory();
        break;
      case 'Space':
        this.callbacks.onToggleSlowMo();
        break;
      case 'KeyQ':
        this.callbacks.onCameraOrbit(e.shiftKey ? -0.42 : 0.42, 0);
        break;
      case 'KeyC':
        this.callbacks.onCameraRecenter();
        break;
      case 'Escape':
        this.callbacks.onEscape();
        break;
      default:
        break;
    }
  }

  private handleDialogueKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;

    if (
      e.code === 'KeyZ' ||
      e.code === 'Enter' ||
      e.code === 'Space' ||
      e.code === 'KeyE'
    ) {
      e.preventDefault();
      this.callbacks.onDialogueAdvance();
      return;
    }

    if (e.code === 'Escape') {
      this.callbacks.onEscape();
    }
  }

  private handleBattleKeyDown(e: KeyboardEvent): void {
    const phase = this.callbacks.getBattlePhase?.() ?? null;

    if (phase === 'enemy_turn') {
      if (!e.repeat && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
        e.preventDefault();
        this.battleResonanceQueued = true;
        this.callbacks.onBattleResonance?.();
      }
      return;
    }

    if (e.repeat) return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.callbacks.onBattleMoveMenu(-1, 0);
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.callbacks.onBattleMoveMenu(1, 0);
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.callbacks.onBattleMoveMenu(0, -1);
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.callbacks.onBattleMoveMenu(0, 1);
        break;
      case 'KeyZ':
      case 'Enter':
      case 'Space':
        e.preventDefault();
        this.callbacks.onBattleConfirm();
        break;
      case 'KeyX':
      case 'ShiftLeft':
      case 'ShiftRight':
        e.preventDefault();
        this.callbacks.onBattleCancel();
        break;
      case 'Escape':
        this.callbacks.onEscape();
        break;
      default:
        break;
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    this.callbacks.onAnyUserGesture?.();
    if (this.callbacks.getGameMode() !== 'playing') return;

    if (e.button === 0) {
      this.leftDown = true;
      this.leftStartX = e.clientX;
      this.leftStartY = e.clientY;
    } else if (e.button === 2) {
      this.rightDown = true;
      this.rightDragged = false;
      this.rightStartX = e.clientX;
      this.rightStartY = e.clientY;
      this.rightLastX = e.clientX;
      this.rightLastY = e.clientY;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.rightDown) return;
    if (this.callbacks.getGameMode() !== 'playing') {
      this.rightDown = false;
      return;
    }

    const totalDx = e.clientX - this.rightStartX;
    const totalDy = e.clientY - this.rightStartY;
    if (!this.rightDragged && Math.hypot(totalDx, totalDy) > 6) {
      this.rightDragged = true;
    }

    const stepDx = e.clientX - this.rightLastX;
    const stepDy = e.clientY - this.rightLastY;
    this.rightLastX = e.clientX;
    this.rightLastY = e.clientY;

    if (this.rightDragged && (stepDx !== 0 || stepDy !== 0)) {
      this.callbacks.onCameraOrbit(-stepDx * 0.0065, stepDy * 0.0038);
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    const mode = this.callbacks.getGameMode();

    if (e.button === 0 && this.leftDown) {
      this.leftDown = false;
      if (mode === 'playing') {
        const moved = Math.hypot(e.clientX - this.leftStartX, e.clientY - this.leftStartY);
        if (moved <= 8) {
          this.callbacks.onViewportLeftClick(e.clientX, e.clientY);
        }
      }
    } else if (e.button === 2 && this.rightDown) {
      const wasDragged = this.rightDragged;
      this.rightDown = false;
      this.rightDragged = false;
      if (mode === 'playing' && !wasDragged) {
        this.callbacks.onViewportRightClick(e.clientX, e.clientY);
      }
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.callbacks.getGameMode() !== 'playing') return;
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * Math.min(2.4, Math.max(0.6, Math.abs(e.deltaY) * 0.015));
    this.callbacks.onCameraZoom(delta);
  }
}
