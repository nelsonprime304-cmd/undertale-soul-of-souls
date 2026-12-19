import { SoundEngine, type MusicMode } from './audio/soundEngine.ts';
import {
  battleCancel,
  battleConfirm,
  battleMoveSubMenu,
  battleSelectVerb,
  createBattleState,
  stepBattle,
} from './battle/battleEngine.ts';
import { renderBattleCanvas, renderPortraitToCanvas } from './battle/battleRenderer.ts';
import { UNIT_ARCHETYPES } from './core/constants.ts';
import type {
  BattleMenuVerb,
  BattleState,
  ChamberId,
  DialogueScript,
  EndingReport,
  RtsOrderMode,
  SoulAbilityId,
  StructureType,
  Vec2,
  Vec3,
  WorldEvent,
  WorldState,
} from './core/types.ts';
import { CHAMBER_SPECS } from './data/chambers.ts';
import {
  buildEndingNarrative,
  getDialogueScript,
  getSavePointMessage,
} from './data/dialogues.es.ts';
import { RuinsSceneController } from './render3d/sceneController.ts';
import {
  buildStructureOnPedestal,
  interactNearest,
  issueRtsOrder,
  useInventoryItemInWorld,
} from './sim/rtsEngine.ts';
import {
  castSoulAbility,
  getSoulAbilityMeta,
  triggerFriskBasicStrike,
  triggerFriskDash,
} from './sim/soulEngine.ts';
import {
  applyBattleResult,
  createWorldState,
  evaluateEnding,
  handleDialogueAction,
  hasSavedGame,
  loadFromStorage,
  saveToStorage,
  stepWorldSimulation,
} from './sim/worldSimulation.ts';
import { HudController, type ProjectedOverlay } from './ui/hudController.ts';
import { InputController } from './ui/inputController.ts';

interface FloatingNumber {
  id: string;
  pos: Vec3;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

const VERB_ORDER: BattleMenuVerb[] = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];

function toWorldMove(raw: { x: number; y: number }, cameraYaw: number): Vec2 {
  if (raw.x === 0 && raw.y === 0) return { x: 0, z: 0 };
  const cos = Math.cos(cameraYaw);
  const sin = Math.sin(cameraYaw);
  return {
    x: raw.x * cos + raw.y * sin,
    z: -raw.x * sin + raw.y * cos,
  };
}

function buildEnrichedEndingReport(state: WorldState): EndingReport {
  const base = evaluateEnding(state);
  const rich = buildEndingNarrative(base.type, state);
  return {
    ...base,
    title: rich.title,
    subtitle: rich.subtitle,
    paragraphs: rich.paragraphs,
    epilogueNotes: rich.epilogueNotes.length > 0 ? rich.epilogueNotes : base.epilogueNotes,
  };
}

class UndertaleSoulOfSoulsApp {
  private state: WorldState;
  private battle: BattleState | null = null;
  private readonly sound: SoundEngine;
  private readonly hud: HudController;
  private readonly scene: RuinsSceneController;
  private readonly input: InputController;
  private readonly battleCtx: CanvasRenderingContext2D | null;

  private readonly floatingNumbers: FloatingNumber[] = [];
  private floatingSeq = 1;
  private queuedScriptIds: string[] = [];
  private queuedBattle: { encounterId: string; unitId?: string } | null = null;

  private lastTimestamp = 0;
  private appElapsed = 0;
  private rafId = 0;

  constructor() {
    this.state = createWorldState();
    this.state.gameMode = 'title';

    this.sound = new SoundEngine();

    this.hud = new HudController(
      {
        onStartNew: () => this.startNewGame(),
        onContinue: () => this.continueSavedGame(),
        onAbilityClick: (id) => this.handleCastAbility(id),
        onOrderClick: (mode) => this.handleQuickOrder(mode),
        onBuildStructure: (pedestalId, type) => this.handleBuildStructure(pedestalId, type),
        onUseItem: (index) => this.handleUseItem(index),
        onDialogueAdvance: () => this.handleDialogueAdvance(),
        onDialogueChoice: (actionId) => this.handleDialogueChoice(actionId),
        onBattleVerbClick: (verb) => this.handleBattleVerbButton(verb),
        onToggleMute: () => this.handleToggleMute(),
        onTogglePause: () => this.handleTogglePause(),
        onRestart: () => this.startNewGame(),
      },
      renderPortraitToCanvas
    );

    this.battleCtx = this.hud.getBattleCanvas().getContext('2d');
    this.scene = new RuinsSceneController(this.hud.getViewportElement());
    this.scene.setTitleCameraMode(true);

    this.input = new InputController(this.hud.getViewportElement(), {
      getGameMode: () => this.state.gameMode,
      getBattlePhase: () => this.battle?.phase ?? null,
      onAnyUserGesture: () => this.sound.unlock(),

      onAbility: (id) => this.handleCastAbility(id),
      onDash: () => this.handleDash(),
      onBasicStrike: () => this.handleBasicStrike(),
      onInteract: () => this.handleInteract(),
      onOrder: (mode) => this.handleQuickOrder(mode),
      onBuildNearest: () => this.openNearestPedestal(),
      onToggleMinimap: () => {
        this.sound.playSfx('move');
        this.hud.toggleMinimap();
      },
      onToggleInventory: () => {
        this.sound.playSfx('move');
        this.hud.toggleInventory(this.state);
      },
      onToggleSlowMo: () => {
        if (this.state.paused) return;
        this.state.tacticalSlowMo = !this.state.tacticalSlowMo;
        this.sound.playSfx('select');
        this.hud.showWhisper(
          this.state.tacticalSlowMo
            ? 'Cámara táctica lenta activada (Espacio para reanudar ritmo).'
            : 'Ritmo normal restaurado.',
          'neutral'
        );
      },
      onCameraOrbit: (dyaw, dpitch) => this.scene.orbitCamera(dyaw, dpitch),
      onCameraZoom: (delta) => this.scene.zoomCamera(delta),
      onCameraRecenter: () => {
        this.scene.recenterCamera();
        this.sound.playSfx('move');
      },
      onEscape: () => this.handleEscape(),

      onViewportLeftClick: (x, y) => this.handleViewportLeftClick(x, y),
      onViewportRightClick: (x, y) => this.handleViewportRightClick(x, y),

      onDialogueAdvance: () => this.handleDialogueAdvance(),

      onBattleMoveMenu: (dx, dy) => this.handleBattleMoveMenu(dx, dy),
      onBattleConfirm: () => this.handleBattleConfirm(),
      onBattleCancel: () => this.handleBattleCancel(),
      onBattleResonance: () => {
        /* consumed in stepBattle */
      },
    });

    this.bindBattleCanvasPointer();
    window.addEventListener('resize', () => this.scene.resize());

    this.hud.setTitleVisible(true, hasSavedGame());
    this.hud.setBattleVisible(false);
    this.hud.hideEnding();

    this.exposeDebugApi();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private bindBattleCanvasPointer(): void {
    const canvas = this.hud.getBattleCanvas();
    canvas.addEventListener('click', (e) => {
      if (this.state.gameMode !== 'battle' || !this.battle) return;
      this.sound.unlock();

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / Math.max(1, rect.width);
      const scaleY = canvas.height / Math.max(1, rect.height);
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      // Exact bottom 4 Undertale buttons drawn in battleRenderer.ts (startX=42, btnW=128, btnGap=14, btnY=430, btnH=38)
      if (cy >= 424 && cy <= 472 && this.battle.phase === 'player_menu') {
        const startX = 42;
        const btnW = 128;
        const btnGap = 14;
        for (let i = 0; i < VERB_ORDER.length; i++) {
          const bx = startX + i * (btnW + btnGap);
          if (cx >= bx && cx <= bx + btnW) {
            this.handleBattleVerbButton(VERB_ORDER[i]);
            return;
          }
        }
      }

      if (
        this.battle.phase === 'fight_bar' ||
        this.battle.phase === 'intro' ||
        this.battle.phase === 'dialogue'
      ) {
        this.handleBattleConfirm();
        return;
      }

      // Clicking inside submenu box selects item row cleanly
      if (
        (this.battle.phase === 'act_select' ||
          this.battle.phase === 'item_select' ||
          this.battle.phase === 'mercy_select') &&
        cx >= this.battle.box.x &&
        cx <= this.battle.box.x + this.battle.box.w &&
        cy >= this.battle.box.y &&
        cy <= this.battle.box.y + this.battle.box.h
      ) {
        const relY = cy - this.battle.box.y - 20;
        const relX = cx - this.battle.box.x;
        const row = Math.max(0, Math.floor(relY / 34));
        const col = relX > this.battle.box.w * 0.5 ? 1 : 0;
        if (this.battle.phase === 'mercy_select') {
          this.battle.subMenuIndex = Math.min(1, row);
        } else if (this.battle.phase === 'act_select') {
          const maxIdx = this.battle.encounter.acts.length; // +1 for Inspeccionar
          this.battle.subMenuIndex = Math.min(maxIdx, row * 2 + col);
        } else if (this.battle.phase === 'item_select') {
          const maxIdx = Math.max(0, this.state.frisk.inventory.length - 1);
          this.battle.subMenuIndex = Math.min(maxIdx, row * 2 + col);
        }
        this.handleBattleConfirm();
      }
    });
  }

  private startNewGame(): void {
    this.sound.unlock();
    this.sound.playSfx('select');
    this.battle = null;
    this.queuedScriptIds = [];
    this.queuedBattle = null;
    this.floatingNumbers.length = 0;

    this.state = createWorldState();
    this.state.gameMode = 'playing';
    this.state.paused = false;

    this.scene.setTitleCameraMode(false);
    this.scene.recenterCamera();
    this.hud.setTitleVisible(false, hasSavedGame());
    this.hud.setBattleVisible(false);
    this.hud.hideEnding();
    this.hud.togglePauseModal(false);
    this.hud.showDialogue(null);
    this.hud.openPedestalPopover(null, null, this.state);

    const startCh = this.state.chambers[this.state.frisk.currentChamber];
    this.hud.showChamberBanner(startCh.name, startCh.subtitle);
  }

  private continueSavedGame(): void {
    this.sound.unlock();
    const loaded = loadFromStorage();
    if (!loaded) {
      this.startNewGame();
      return;
    }
    this.sound.playSfx('save');
    this.battle = null;
    this.queuedScriptIds = [];
    this.queuedBattle = null;
    this.floatingNumbers.length = 0;

    this.state = loaded;
    this.state.gameMode = 'playing';
    this.state.paused = false;

    this.scene.setTitleCameraMode(false);
    this.scene.recenterCamera();
    this.hud.setTitleVisible(false, true);
    this.hud.setBattleVisible(false);
    this.hud.hideEnding();
    this.hud.togglePauseModal(false);
    this.hud.showDialogue(null);

    const ch = this.state.chambers[this.state.frisk.currentChamber];
    this.hud.showChamberBanner(ch.name, ch.subtitle);
    this.hud.showWhisper('Línea temporal restaurada desde tu último Punto de Guardado.', 'pacifist');
  }

  private handleCastAbility(id: SoulAbilityId): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    this.sound.unlock();
    const ok = castSoulAbility(this.state, id);
    if (!ok) {
      this.sound.playSfx('move');
      return;
    }
    if (id === 'pulse') {
      this.sound.playSfx(this.state.soul.route === 'genocide' ? 'slash' : 'pulse');
    } else if (id === 'domain') {
      this.sound.playSfx('purify');
    } else {
      this.sound.playSfx('awakening');
    }
  }

  private handleDash(): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    const raw = this.input.getMoveVector();
    const worldDir = toWorldMove(raw, this.scene.getCameraYaw());
    const dir =
      Math.hypot(worldDir.x, worldDir.z) > 0.05
        ? worldDir
        : { x: Math.sin(this.state.frisk.facing), z: Math.cos(this.state.frisk.facing) };

    if (triggerFriskDash(this.state, dir)) {
      this.sound.playSfx('move');
    }
  }

  private handleBasicStrike(): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    this.sound.unlock();
    if (triggerFriskBasicStrike(this.state)) {
      this.sound.playSfx(this.state.soul.route === 'genocide' ? 'slash' : 'pulse');
    }
  }

  private handleInteract(explicitTargetId?: string): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    this.hud.openPedestalPopover(null, null, this.state);

    const res = interactNearest(this.state, explicitTargetId);
    if (!res.interacted) {
      this.sound.playSfx('move');
      return;
    }

    if (res.kind === 'pedestal' && this.state.selectedPedestalId) {
      const ped = this.state.interactables.find((i) => i.id === this.state.selectedPedestalId);
      if (ped) {
        const screen = this.scene.projectToScreen(ped.pos);
        this.hud.openPedestalPopover(
          ped.id,
          { x: screen.x, y: screen.y },
          this.state
        );
        this.sound.playSfx('select');
      }
    } else if (res.kind === 'hive') {
      this.sound.playSfx(this.state.soul.route === 'pacifist' ? 'purify' : 'slash');
    } else {
      this.sound.playSfx('select');
    }
  }

  private openNearestPedestal(): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    if (this.hud.isPedestalPopoverOpen()) {
      this.hud.openPedestalPopover(null, null, this.state);
      return;
    }
    const f = this.state.frisk.pos;
    let bestId: string | null = null;
    let bestDist = 9.5;
    let bestPos: Vec3 | null = null;
    for (const inter of this.state.interactables) {
      if (inter.type !== 'pedestal') continue;
      const d = Math.hypot(inter.pos.x - f.x, inter.pos.z - f.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = inter.id;
        bestPos = inter.pos;
      }
    }
    if (bestId && bestPos) {
      this.state.selectedPedestalId = bestId;
      const proj = this.scene.projectToScreen(bestPos);
      this.hud.openPedestalPopover(bestId, { x: proj.x, y: proj.y }, this.state);
      this.sound.playSfx('select');
    } else {
      this.hud.showWhisper('Acércate a un Pedestal de las Ruinas para construir.', 'neutral');
    }
  }

  private handleQuickOrder(mode: RtsOrderMode, targetPos?: Vec2): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    const pos = targetPos ?? { x: this.state.frisk.pos.x, z: this.state.frisk.pos.z };
    const count = issueRtsOrder(this.state, mode, pos);
    this.sound.playSfx('select');
    if (mode === 'rally') {
      this.hud.showWhisper(
        count > 0
          ? `Señal de Reagrupar emitida (${count} aliados acuden).`
          : 'Señal de Reagrupar colocada en el suelo.',
        'pacifist'
      );
    } else if (mode === 'evacuate') {
      this.hud.showWhisper(
        count > 0
          ? `¡Evacuación hacia el Hogar de Toriel! (${count} monstruos en retirada)`
          : 'Orden de evacuación transmitida a las Ruinas.',
        'pacifist'
      );
    }
  }

  private handleBuildStructure(pedestalId: string, type: StructureType): void {
    const res = buildStructureOnPedestal(this.state, pedestalId, type);
    if (res.ok) {
      this.sound.playSfx(type === 'crimson_pyre' ? 'slash' : 'purify');
      this.hud.openPedestalPopover(null, null, this.state);
    } else if (res.reason) {
      this.sound.playSfx('move');
      this.hud.showWhisper(res.reason, 'warning');
    }
  }

  private handleUseItem(index: number): void {
    if (this.state.gameMode !== 'playing') return;
    const res = useInventoryItemInWorld(this.state, index);
    if (res.ok) {
      this.sound.playSfx('heal');
      this.hud.showWhisper(res.message, 'pacifist');
      if (this.hud.isInventoryOpen()) {
        // Refresh inventory overlay contents cleanly
        this.hud.toggleInventory(this.state);
        this.hud.toggleInventory(this.state);
      }
    } else {
      this.sound.playSfx('move');
      this.hud.showWhisper(res.message, 'warning');
    }
  }

  private handleViewportLeftClick(clientX: number, clientY: number): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    if (this.hud.isPedestalPopoverOpen()) {
      this.hud.openPedestalPopover(null, null, this.state);
    }

    const pick = this.scene.pickWorldTarget(clientX, clientY, this.state);

    if (pick.unitId) {
      const unit = this.state.units.find((u) => u.alive && u.id === pick.unitId);
      if (unit) {
        const dist = Math.hypot(unit.pos.x - this.state.frisk.pos.x, unit.pos.z - this.state.frisk.pos.z);
        if (dist <= 7.2) {
          this.handleInteract(unit.id);
          return;
        }
        this.state.frisk.moveTarget = { x: unit.pos.x, z: unit.pos.z };
        this.sound.playSfx('move');
        return;
      }
    }

    if (pick.interactableId) {
      if (pick.interactableId.startsWith('hive_')) {
        const chId = pick.interactableId.slice(5) as ChamberId;
        const ch = this.state.chambers[chId];
        if (ch?.hiveAlive && ch.hivePos) {
          const dist = Math.hypot(
            ch.hivePos.x - this.state.frisk.pos.x,
            ch.hivePos.z - this.state.frisk.pos.z
          );
          if (dist <= 8.0) {
            this.handleInteract(pick.interactableId);
            return;
          }
          this.state.frisk.moveTarget = { ...ch.hivePos };
          return;
        }
      } else {
        const inter = this.state.interactables.find((i) => i.id === pick.interactableId);
        if (inter) {
          const dist = Math.hypot(
            inter.pos.x - this.state.frisk.pos.x,
            inter.pos.z - this.state.frisk.pos.z
          );
          if (dist <= Math.max(inter.radius + 3.0, 6.2)) {
            this.handleInteract(inter.id);
            return;
          }
          this.state.frisk.moveTarget = { x: inter.pos.x, z: inter.pos.z };
          this.sound.playSfx('move');
          return;
        }
      }
    }

    if (pick.groundPoint) {
      this.state.frisk.moveTarget = pick.groundPoint;
    }
  }

  private handleViewportRightClick(clientX: number, clientY: number): void {
    if (this.state.gameMode !== 'playing' || this.state.paused) return;
    const pick = this.scene.pickWorldTarget(clientX, clientY, this.state);
    if (pick.groundPoint) {
      this.handleQuickOrder('rally', pick.groundPoint);
    }
  }

  private openDialogueScript(scriptId: string): void {
    const script = getDialogueScript(scriptId, this.state);
    if (!script || script.lines.length === 0) return;

    if (this.state.gameMode === 'dialogue') {
      this.queuedScriptIds.push(scriptId);
      return;
    }

    this.state.gameMode = 'dialogue';
    this.state.frisk.moveTarget = null;
    this.hud.openPedestalPopover(null, null, this.state);
    this.hud.showDialogue(script);
  }

  private openSaveNarrationBox(chamberId: ChamberId): void {
    const text = getSavePointMessage(chamberId, this.state);
    const script: DialogueScript = {
      id: `save_${chamberId}`,
      lines: [
        {
          speaker: '',
          portrait: 'frisk_soul',
          voice: 'narrator',
          text: `${text}\n* Archivo guardado. (HP restaurado al máximo)`,
        },
      ],
    };
    this.state.gameMode = 'dialogue';
    this.state.frisk.moveTarget = null;
    this.hud.showDialogue(script);
  }

  private handleDialogueAdvance(): void {
    if (this.state.gameMode !== 'dialogue') return;
    const res = this.hud.advanceDialogue();
    if (res.waitingChoice) return;
    this.sound.playSfx('select');

    if (res.finished) {
      this.state.gameMode = 'playing';
      if (res.pendingAction) {
        handleDialogueAction(this.state, res.pendingAction);
        this.drainWorldEvents();
      }
      this.flushPostDialogueQueues();
    }
  }

  private handleDialogueChoice(actionId: string): void {
    this.sound.playSfx('select');
    this.hud.showDialogue(null);
    this.state.gameMode = 'playing';
    handleDialogueAction(this.state, actionId);
    this.drainWorldEvents();
    this.flushPostDialogueQueues();
  }

  private flushPostDialogueQueues(): void {
    if (this.state.gameMode !== 'playing') return;

    if (this.queuedBattle) {
      const next = this.queuedBattle;
      this.queuedBattle = null;
      this.startClassicBattle(next.encounterId, next.unitId);
      return;
    }

    if (this.queuedScriptIds.length > 0) {
      const nextId = this.queuedScriptIds.shift()!;
      this.openDialogueScript(nextId);
    }
  }

  private ensureFloweyClimaxUnit(): string | undefined {
    const existing = this.state.units.find((u) => u.kind === 'flowey_root' && u.alive);
    if (existing) return existing.id;

    const arch = UNIT_ARCHETYPES.flowey_root;
    const id = `unit_flowey_root_${this.state.nextEntityId++}`;
    this.state.units.push({
      id,
      kind: 'flowey_root',
      name: arch.name,
      faction: 'infected',
      chamberId: 'toriel_home',
      pos: { x: 58.6, y: CHAMBER_SPECS.toriel_home.bounds.y, z: 2.0 },
      vel: { x: 0, z: 0 },
      facing: -Math.PI / 2,
      hp: arch.maxHp,
      maxHp: arch.maxHp,
      atk: arch.atk,
      speed: 0,
      range: arch.range,
      radius: arch.radius,
      determinationLoad: 100,
      morale: 100,
      alive: true,
      spared: false,
      recruited: false,
      isBoss: true,
      encounterId: 'flowey_root',
      state: 'guard',
      orderTarget: null,
      targetUnitId: null,
      attackCooldown: 1.5,
      hitFlash: 0,
      purifyFlash: 0,
      speechText: '* ¡¿CREES QUE ME VAS A IGNORAR?!',
      speechTimer: 5.0,
      animPhase: 0,
    });
    return id;
  }

  private startClassicBattle(encounterId: string, unitId?: string): void {
    let resolvedUnitId = unitId;
    if (encounterId === 'flowey_root' && !resolvedUnitId) {
      resolvedUnitId = this.ensureFloweyClimaxUnit();
    }

    this.battle = createBattleState(encounterId, this.state.soul, resolvedUnitId);
    this.state.gameMode = 'battle';
    this.state.frisk.moveTarget = null;
    this.input.clearKeys();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.hud.openPedestalPopover(null, null, this.state);
    this.hud.showDialogue(null);
    this.hud.setBattleVisible(true);
    this.sound.playSfx('select');
  }

  private handleBattleMoveMenu(dx: number, dy: number): void {
    if (!this.battle || this.state.gameMode !== 'battle') return;

    if (this.battle.phase === 'player_menu') {
      if (dx !== 0) {
        const idx = VERB_ORDER.indexOf(this.battle.selectedVerb);
        const nextIdx = (idx + (dx > 0 ? 1 : -1) + VERB_ORDER.length) % VERB_ORDER.length;
        battleSelectVerb(this.battle, VERB_ORDER[nextIdx]);
        this.sound.playSfx('move');
      }
      return;
    }

    if (
      this.battle.phase === 'act_select' ||
      this.battle.phase === 'item_select' ||
      this.battle.phase === 'mercy_select'
    ) {
      const delta = dy !== 0 ? dy * (this.battle.phase === 'mercy_select' ? 1 : 2) : dx;
      if (delta !== 0) {
        battleMoveSubMenu(this.battle, delta, this.state.frisk.inventory.length);
        this.sound.playSfx('move');
      }
    }
  }

  private handleBattleVerbButton(verb: BattleMenuVerb): void {
    if (!this.battle || this.state.gameMode !== 'battle') return;
    if (
      this.battle.phase === 'act_select' ||
      this.battle.phase === 'item_select' ||
      this.battle.phase === 'mercy_select'
    ) {
      battleCancel(this.battle);
    }
    if (this.battle.phase === 'player_menu') {
      battleSelectVerb(this.battle, verb);
      this.handleBattleConfirm();
    } else if (
      this.battle.phase === 'intro' ||
      this.battle.phase === 'dialogue' ||
      this.battle.phase === 'fight_bar'
    ) {
      this.handleBattleConfirm();
    }
  }

  private handleBattleConfirm(): void {
    if (!this.battle || this.state.gameMode !== 'battle') return;
    const events = battleConfirm(this.battle, this.state);
    for (const ev of events) {
      if (ev === 'slash') this.sound.playSfx('slash');
      else if (ev === 'hit') this.sound.playSfx('hit');
      else if (ev === 'spare') this.sound.playSfx('spare');
      else if (ev === 'heal') this.sound.playSfx('heal');
      else if (ev === 'talk') this.sound.playVoiceBlip(this.battle.encounter.voice);
      else this.sound.playSfx('select');
    }
  }

  private handleBattleCancel(): void {
    if (!this.battle || this.state.gameMode !== 'battle') return;
    battleCancel(this.battle);
    this.sound.playSfx('move');
  }

  private finishBattle(outcome: 'spare' | 'kill' | 'flee' | 'defeat'): void {
    if (!this.battle) return;
    const enc = this.battle.encounter;
    const sourceUnitId = this.battle.sourceUnitId;
    this.battle = null;
    this.hud.setBattleVisible(false);

    if (outcome === 'defeat') {
      // Soul of Souls refuses to shatter: rewinds safely to last SAVE or restores HP at entrance
      const saved = loadFromStorage();
      if (saved) {
        this.state = saved;
        this.state.gameMode = 'playing';
        this.hud.showWhisper('* Pero tu Alma de las Almas se negó a quebrarse.', 'genocide');
      } else {
        this.state.soul.hp = this.state.soul.maxHp;
        this.state.gameMode = 'playing';
        this.hud.showWhisper('* ...Pero se negó. Tu Alma arde con más fuerza.', 'pacifist');
      }
      this.sound.playSfx('awakening');
      return;
    }

    const expGain = outcome === 'kill' ? enc.expReward : 0;
    const goldGain = outcome === 'flee' ? 0 : enc.goldReward;

    applyBattleResult(this.state, enc.id, sourceUnitId, outcome, expGain, goldGain);
    if (enc.id === 'toriel' && this.state.flags.floweyOutcome === 'pending') {
      this.ensureFloweyClimaxUnit();
    }
    this.drainWorldEvents();
    this.flushPostDialogueQueues();
  }

  private handleToggleMute(): void {
    this.sound.unlock();
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.hud.setMutedUi(next);
  }

  private handleTogglePause(): void {
    if (this.state.gameMode !== 'playing') return;
    this.state.paused = !this.state.paused;
    this.hud.togglePauseModal(this.state.paused);
    this.sound.playSfx('move');
  }

  private handleEscape(): void {
    if (this.hud.closeTransientPanels()) {
      this.state.selectedPedestalId = null;
      this.sound.playSfx('move');
      return;
    }
    if (this.state.gameMode === 'playing') {
      this.handleTogglePause();
    } else if (this.state.gameMode === 'battle') {
      this.handleBattleCancel();
    }
  }

  private drainWorldEvents(): void {
    if (this.state.pendingEvents.length === 0) return;
    const events: WorldEvent[] = this.state.pendingEvents.splice(0, this.state.pendingEvents.length);

    this.scene.handleWorldEvents(events, this.state);

    for (const ev of events) {
      switch (ev.type) {
        case 'chamber_enter':
          this.hud.showChamberBanner(ev.name, ev.subtitle);
          break;
        case 'chamber_purified':
          this.sound.playSfx('purify');
          this.hud.showChamberBanner(`${ev.name} — PURIFICADA`, 'La Determinación se calma en esta sala');
          break;
        case 'whisper':
          this.hud.showWhisper(ev.text, ev.tone);
          break;
        case 'damage_number':
          this.floatingNumbers.push({
            id: `dmg_${this.floatingSeq++}`,
            pos: { x: ev.pos.x, y: ev.pos.y + 1.4, z: ev.pos.z },
            text: String(ev.value),
            color: ev.color,
            age: 0,
            maxAge: 1.05,
          });
          break;
        case 'minute_surge':
          this.sound.playSfx('minute_surge');
          this.hud.showWhisper(
            `✦ Minuto ${ev.minute}: tu Alma de las Almas se vuelve más fuerte (Nivel ${ev.tier}).`,
            this.state.soul.route === 'genocide' ? 'genocide' : 'pacifist'
          );
          break;
        case 'tier_up':
          this.sound.playSfx('awakening');
          this.hud.showWhisper(
            `★ ASCENSIÓN DEL ALMA · Nivel ${ev.tier} (${this.state.soul.layers} capas carmesí)`,
            ev.route === 'genocide' ? 'genocide' : 'pacifist'
          );
          break;
        case 'save_chime':
          saveToStorage(this.state);
          this.sound.playSfx('save');
          this.openSaveNarrationBox(ev.chamberId);
          break;
        case 'spike_toggle':
          this.sound.playSfx('spike');
          break;
        case 'amalgam_mutate':
          this.sound.playSfx('mutate');
          this.hud.showWhisper(`¡${ev.unitName} se ha amalgamado por la Determinación!`, 'warning');
          break;
        case 'unit_spare':
          this.sound.playSfx('spare');
          break;
        case 'unit_death':
          if (ev.isBoss) this.sound.playSfx('slash');
          break;
        case 'dialogue_trigger':
          this.openDialogueScript(ev.scriptId);
          break;
        case 'battle_request':
          if (this.state.gameMode === 'dialogue') {
            this.queuedBattle = { encounterId: ev.encounterId, unitId: ev.unitId };
          } else {
            this.startClassicBattle(ev.encounterId, ev.unitId);
          }
          break;
        case 'ending_trigger': {
          const report = buildEnrichedEndingReport(this.state);
          this.state.gameMode = 'ending';
          this.hud.showDialogue(null);
          this.hud.setBattleVisible(false);
          this.hud.showEnding(report);
          this.sound.playSfx('awakening');
          break;
        }
        default:
          break;
      }
    }
  }

  private buildProjectedOverlays(dt: number): ProjectedOverlay[] {
    const overlays: ProjectedOverlay[] = [];

    // Update & project floating damage / heal numbers
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const f = this.floatingNumbers[i];
      f.age += dt;
      f.pos.y += dt * 1.45;
      if (f.age >= f.maxAge) {
        this.floatingNumbers.splice(i, 1);
        continue;
      }
      const p = this.scene.projectToScreen(f.pos);
      if (p.visible) {
        overlays.push({
          id: f.id,
          x: p.x,
          y: p.y,
          text: f.text,
          kind: 'damage',
          color: f.color,
        });
      }
    }

    if (this.state.gameMode !== 'playing') return overlays;

    const friskPos = this.state.frisk.pos;

    // Unit speech bubbles & subtle nearby boss nameplates
    for (const u of this.state.units) {
      if (!u.alive) continue;
      const dist = Math.hypot(u.pos.x - friskPos.x, u.pos.z - friskPos.z);

      if (u.speechText && u.speechTimer > 0 && dist < 24) {
        const p = this.scene.projectToScreen({ x: u.pos.x, y: u.pos.y + 2.35, z: u.pos.z });
        if (p.visible) {
          overlays.push({
            id: `speech_${u.id}`,
            x: p.x,
            y: p.y,
            text: u.speechText,
            kind: 'speech',
          });
        }
      } else if (u.isBoss && dist < 13.5) {
        const p = this.scene.projectToScreen({ x: u.pos.x, y: u.pos.y + 2.65, z: u.pos.z });
        if (p.visible) {
          overlays.push({
            id: `boss_${u.id}`,
            x: p.x,
            y: p.y,
            text: u.spared ? `★ ${u.name}` : u.name,
            kind: 'boss',
            color: u.spared ? '#ffd966' : undefined,
          });
        }
      }
    }

    // Single crisp [E] prompt for nearest interactable / interactive NPC / active hive
    let bestPrompt: { id: string; pos: Vec3; label: string; dist: number } | null = null;

    for (const inter of this.state.interactables) {
      if (
        (inter.type === 'pickup_ribbon' ||
          inter.type === 'pickup_knife' ||
          inter.type === 'pie_table') &&
        inter.activated
      ) {
        continue;
      }
      const d = Math.hypot(inter.pos.x - friskPos.x, inter.pos.z - friskPos.z);
      if (d <= inter.radius + 1.8 && (!bestPrompt || d < bestPrompt.dist)) {
        bestPrompt = { id: `prompt_${inter.id}`, pos: inter.pos, label: `[E] ${inter.label}`, dist: d };
      }
    }

    for (const u of this.state.units) {
      if (!u.alive) continue;
      const canTalkOrDuel =
        u.id === 'unit_froggit_elder' ||
        u.isBoss ||
        (u.faction === 'infected' && Boolean(u.encounterId));
      if (!canTalkOrDuel) continue;
      const d = Math.hypot(u.pos.x - friskPos.x, u.pos.z - friskPos.z);
      const maxR = u.isBoss ? 4.8 : 3.6;
      if (d <= maxR && (!bestPrompt || d < bestPrompt.dist)) {
        const verb = u.faction === 'infected' ? 'Duelo' : 'Hablar';
        bestPrompt = {
          id: `prompt_${u.id}`,
          pos: { x: u.pos.x, y: u.pos.y + 1.9, z: u.pos.z },
          label: `[E] ${verb}: ${u.name}`,
          dist: d,
        };
      }
    }

    if (bestPrompt) {
      const p = this.scene.projectToScreen({
        x: bestPrompt.pos.x,
        y: bestPrompt.pos.y + 0.9,
        z: bestPrompt.pos.z,
      });
      if (p.visible) {
        overlays.push({
          id: bestPrompt.id,
          x: p.x,
          y: p.y,
          text: bestPrompt.label,
          kind: 'prompt',
        });
      }
    }

    return overlays;
  }

  private resolveMusicMode(): MusicMode {
    if (this.state.gameMode === 'title') return 'title';
    if (this.state.gameMode === 'ending') return 'ending';
    if (this.state.gameMode === 'battle' && this.battle) {
      return this.battle.encounter.isBoss ? 'boss' : 'battle';
    }
    if (this.state.soul.route === 'genocide') return 'ruins_genocide';
    const ch = this.state.chambers[this.state.frisk.currentChamber];
    if (ch && ch.infection >= 38) return 'ruins_infected';
    return 'ruins_calm';
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;
    this.appElapsed += dt;

    if (this.state.gameMode === 'playing' && !this.state.paused) {
      const rawMove = this.input.getMoveVector();
      const worldMove = toWorldMove(rawMove, this.scene.getCameraYaw());
      stepWorldSimulation(this.state, dt, worldMove);
      this.drainWorldEvents();
    } else if (this.state.gameMode === 'dialogue') {
      this.hud.stepDialogueTypewriter(dt, (voice) => this.sound.playVoiceBlip(voice));
    } else if (this.state.gameMode === 'battle' && this.battle) {
      const move = this.input.getMoveVector();
      const resPressed = this.input.consumeBattleResonance();
      const stepRes = stepBattle(this.battle, this.state, dt, {
        moveX: move.x,
        moveY: move.y,
        resonancePressed: resPressed,
      });
      for (const ev of stepRes.events) {
        if (ev === 'hit') this.sound.playSfx('hit');
        else if (ev === 'graze') this.sound.playSfx('graze');
        else if (ev === 'resonance') this.sound.playSfx('pulse');
        else if (ev === 'slash') this.sound.playSfx('slash');
        else if (ev === 'spare') this.sound.playSfx('spare');
        else if (ev === 'heal') this.sound.playSfx('heal');
      }

      if (this.battleCtx && this.battle) {
        renderBattleCanvas(this.battleCtx, this.battle, this.state, this.appElapsed);
      }

      if (stepRes.finished && stepRes.outcome) {
        this.finishBattle(stepRes.outcome);
      }
    }

    // Always render 3D Ruins (title flyover, live gameplay, softly behind dialogues/endings)
    this.scene.syncWorld(this.state, dt);

    // Update ultra-minimalist HUD + diegetic screen projections
    const overlays = this.buildProjectedOverlays(dt);
    const abilityMeta = getSoulAbilityMeta(this.state.soul);
    this.hud.updateHud(this.state, abilityMeta, overlays, dt);

    // Adaptive procedural Web Audio
    this.sound.updateMusic(this.resolveMusicMode(), dt);

    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private exposeDebugApi(): void {
    const api = {
      getState: () => this.state,
      getBattle: () => this.battle,
      startNew: () => this.startNewGame(),
      teleportToChamber: (chamberId: ChamberId) => {
        const b = CHAMBER_SPECS[chamberId].bounds;
        this.state.frisk.pos = { x: b.x, y: b.y, z: b.z };
        this.state.frisk.currentChamber = chamberId;
        this.state.chambers[chamberId].discovered = true;
        this.scene.recenterCamera();
      },
      triggerBattle: (encounterId: string) => {
        this.startClassicBattle(encounterId);
      },
      triggerEndingPreview: (route: 'pacifist' | 'neutral' | 'genocide') => {
        this.state.soul.route = route;
        if (route === 'pacifist') {
          this.state.soul.killsCount = 0;
          this.state.flags.torielOutcome = 'spared';
        } else if (route === 'genocide') {
          this.state.soul.killsCount = 12;
          this.state.soul.lv = 9;
          this.state.flags.torielOutcome = 'killed';
        }
        handleDialogueAction(this.state, 'trigger_ending');
        this.drainWorldEvents();
      },
      advanceMinutes: (minutes: number) => {
        stepWorldSimulation(this.state, minutes * 60, { x: 0, z: 0 });
        this.drainWorldEvents();
      },
    };
    (window as unknown as Record<string, unknown>).__SOUL_OF_SOULS__ = api;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new UndertaleSoulOfSoulsApp();
});
