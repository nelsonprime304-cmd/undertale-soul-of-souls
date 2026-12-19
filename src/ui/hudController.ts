import { ARMOR_STATS, STRUCTURE_CATALOG, WEAPON_STATS } from '../core/constants.ts';
import type {
  BattleMenuVerb,
  DialogueScript,
  EndingReport,
  PortraitId,
  RtsOrderMode,
  SoulAbilityId,
  StructureType,
  VoiceId,
  WorldState,
} from '../core/types.ts';
import { CHAMBER_ORDER, CHAMBER_SPECS } from '../data/chambers.ts';

export interface HudCallbacks {
  onStartNew: () => void;
  onContinue: () => void;
  onAbilityClick: (id: SoulAbilityId) => void;
  onOrderClick: (mode: RtsOrderMode) => void;
  onBuildStructure: (pedestalId: string, type: StructureType) => void;
  onUseItem: (index: number) => void;
  onDialogueAdvance: () => void;
  onDialogueChoice: (actionId: string) => void;
  onBattleVerbClick: (verb: BattleMenuVerb) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export interface ProjectedOverlay {
  id: string;
  x: number;
  y: number;
  text: string;
  kind: 'speech' | 'damage' | 'prompt' | 'boss';
  color?: string;
}

export interface AbilityMetaEntry {
  name: string;
  shortDesc: string;
  color: string;
  unlocked: boolean;
}

const MINUTE_RING_CIRCUMFERENCE = 2 * Math.PI * 7.5;
const STRUCTURE_TYPES: StructureType[] = [
  'purification_hearth',
  'spike_ward',
  'web_beacon',
  'crimson_pyre',
];

function toRoman(num: number): string {
  const n = Math.max(1, Math.floor(num));
  if (n > 39) return `${n}`;
  const table: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required HUD element #${id}`);
  }
  return el as T;
}

export class HudController {
  private readonly callbacks: HudCallbacks;
  private readonly drawPortrait?: (
    ctx: CanvasRenderingContext2D,
    portrait: PortraitId,
    t: number
  ) => void;

  // Core containers
  private readonly viewportEl: HTMLElement;
  private readonly vignetteEl: HTMLElement | null;
  private readonly projectedEl: HTMLElement;
  private readonly hudRootEl: HTMLElement;
  private readonly hudTopLeftEl: HTMLElement;
  private readonly hudBottomDockEl: HTMLElement;
  private readonly titleOverlayEl: HTMLElement;
  private readonly battleOverlayEl: HTMLElement;
  private readonly battleCanvasEl: HTMLCanvasElement;
  private readonly endingOverlayEl: HTMLElement;

  // Top-left Soul & HP indicators
  private readonly soulEmblemEl: HTMLElement;
  private readonly hudLvEl: HTMLElement;
  private readonly hudTierEl: HTMLElement;
  private readonly hudMinuteRingEl: SVGCircleElement;
  private readonly hudSlowMoBadgeEl: HTMLElement;
  private readonly hudHpFillEl: HTMLElement;
  private readonly hudHpTextEl: HTMLElement;
  private readonly hudChamberNameEl: HTMLElement;
  private readonly hudHopeEl: HTMLElement;
  private readonly hudGoldEl: HTMLElement;

  // Top-right buttons
  private readonly btnMinimapEl: HTMLButtonElement;
  private readonly btnInventoryEl: HTMLButtonElement;
  private readonly btnMuteEl: HTMLButtonElement;
  private readonly btnPauseEl: HTMLButtonElement;
  private readonly iconAudioOnEl: Element;
  private readonly iconAudioOffEl: Element;

  // Bottom dock controls
  private readonly abilityButtons: Record<SoulAbilityId, HTMLButtonElement>;
  private readonly btnOrderRallyEl: HTMLButtonElement;
  private readonly btnOrderEvacuateEl: HTMLButtonElement;

  // Title buttons
  private readonly btnStartNewEl: HTMLButtonElement;
  private readonly btnContinueEl: HTMLButtonElement;
  private readonly btnControlsEl: HTMLButtonElement;

  // Minimap
  private readonly minimapPanelEl: HTMLElement;
  private readonly minimapCanvasEl: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly minimapPurifiedEl: HTMLElement;
  private minimapOpen = false;
  private minimapPulseTime = 0;

  // Banners & Whispers
  private readonly chamberBannerEl: HTMLElement;
  private readonly chamberBannerTitleEl: HTMLElement;
  private readonly chamberBannerSubEl: HTMLElement;
  private chamberBannerTimer = 0;
  private readonly whisperToastEl: HTMLElement;
  private whisperTimer = 0;

  // Dialogue
  private readonly dialogueBoxEl: HTMLElement;
  private readonly dialoguePortraitWrapEl: HTMLElement;
  private readonly dialoguePortraitCanvasEl: HTMLCanvasElement;
  private readonly dialoguePortraitCtx: CanvasRenderingContext2D | null;
  private readonly dialogueSpeakerEl: HTMLElement;
  private readonly dialogueTextEl: HTMLElement;
  private readonly dialogueChoicesEl: HTMLElement;
  private readonly dialogueHintEl: HTMLElement;
  private activeScript: DialogueScript | null = null;
  private dialogueLineIndex = 0;
  private dialogueCharProgress = 0;
  private dialogueCharsShown = 0;
  private dialogueLineComplete = false;
  private dialoguePortraitTime = 0;
  private dialogueBlipCounter = 0;

  // Pedestal Popover
  private readonly pedestalPopoverEl: HTMLElement;
  private readonly pedestalTitleEl: HTMLElement;
  private readonly pedestalOptionsEl: HTMLElement;
  private activePedestalId: string | null = null;

  // Inventory Modal
  private readonly inventoryModalEl: HTMLElement;
  private readonly sheetSoulEmblemEl: HTMLElement;
  private readonly sheetTierTitleEl: HTMLElement;
  private readonly sheetRouteLabelEl: HTMLElement;
  private readonly sheetStatsEl: HTMLElement;
  private readonly sheetGearEl: HTMLElement;
  private readonly sheetItemsListEl: HTMLElement;
  private inventoryOpen = false;
  private inventoryRefreshTimer = 0;
  private lastInventorySignature = '';

  // Pause & Controls Modals
  private readonly pauseModalEl: HTMLElement;
  private readonly btnPauseMuteEl: HTMLButtonElement;
  private readonly controlsModalEl: HTMLElement;
  private controlsOpen = false;

  // Ending Screen
  private readonly endingBadgeEl: HTMLElement;
  private readonly endingTitleEl: HTMLElement;
  private readonly endingSubtitleEl: HTMLElement;
  private readonly endingParagraphsEl: HTMLElement;
  private readonly endingEpilogueEl: HTMLElement;
  private readonly endingStatsEl: HTMLElement;

  // Pooled screen-projected diegetic overlay DOM elements
  private readonly overlayPool = new Map<string, HTMLElement>();
  private lastState: WorldState | null = null;
  private smoothedVignetteInfection = 0;
  private dockEngagedTimer = 0;

  constructor(
    callbacks: HudCallbacks,
    drawPortrait?: (ctx: CanvasRenderingContext2D, portrait: PortraitId, t: number) => void
  ) {
    this.callbacks = callbacks;
    this.drawPortrait = drawPortrait;

    this.viewportEl = getEl<HTMLElement>('viewport-3d');
    this.vignetteEl = document.getElementById('atmosphere-vignette');
    this.projectedEl = getEl<HTMLElement>('projected-overlays');
    this.hudRootEl = getEl<HTMLElement>('hud-root');
    this.hudTopLeftEl = getEl<HTMLElement>('hud-top-left');
    this.hudBottomDockEl = getEl<HTMLElement>('hud-bottom-dock');
    this.titleOverlayEl = getEl<HTMLElement>('title-overlay');
    this.battleOverlayEl = getEl<HTMLElement>('battle-overlay');
    this.battleCanvasEl = getEl<HTMLCanvasElement>('battle-canvas');
    this.endingOverlayEl = getEl<HTMLElement>('ending-overlay');

    this.soulEmblemEl = getEl<HTMLElement>('soul-emblem');
    this.hudLvEl = getEl<HTMLElement>('hud-lv');
    this.hudTierEl = getEl<HTMLElement>('hud-tier');
    const minuteCircle = document.getElementById('hud-minute-ring');
    if (!minuteCircle) throw new Error('Missing #hud-minute-ring');
    this.hudMinuteRingEl = minuteCircle as unknown as SVGCircleElement;
    this.hudSlowMoBadgeEl = getEl<HTMLElement>('hud-slowmo-badge');
    this.hudHpFillEl = getEl<HTMLElement>('hud-hp-fill');
    this.hudHpTextEl = getEl<HTMLElement>('hud-hp-text');
    this.hudChamberNameEl = getEl<HTMLElement>('hud-chamber-name');
    this.hudHopeEl = getEl<HTMLElement>('hud-hope');
    this.hudGoldEl = getEl<HTMLElement>('hud-gold');

    this.btnMinimapEl = getEl<HTMLButtonElement>('btn-minimap');
    this.btnInventoryEl = getEl<HTMLButtonElement>('btn-inventory');
    this.btnMuteEl = getEl<HTMLButtonElement>('btn-mute');
    this.btnPauseEl = getEl<HTMLButtonElement>('btn-pause');
    const audioOn = document.getElementById('icon-audio-on');
    const audioOff = document.getElementById('icon-audio-off');
    if (!audioOn || !audioOff) throw new Error('Missing audio icon elements');
    this.iconAudioOnEl = audioOn;
    this.iconAudioOffEl = audioOff;

    this.abilityButtons = {
      pulse: getEl<HTMLButtonElement>('ability-pulse'),
      domain: getEl<HTMLButtonElement>('ability-domain'),
      awakening: getEl<HTMLButtonElement>('ability-awakening'),
    };
    this.btnOrderRallyEl = getEl<HTMLButtonElement>('btn-order-rally');
    this.btnOrderEvacuateEl = getEl<HTMLButtonElement>('btn-order-evacuate');

    this.btnStartNewEl = getEl<HTMLButtonElement>('btn-start-new');
    this.btnContinueEl = getEl<HTMLButtonElement>('btn-continue');
    this.btnControlsEl = getEl<HTMLButtonElement>('btn-controls');

    this.minimapPanelEl = getEl<HTMLElement>('minimap-panel');
    this.minimapCanvasEl = getEl<HTMLCanvasElement>('minimap-canvas');
    this.minimapCtx = this.minimapCanvasEl.getContext('2d');
    this.minimapPurifiedEl = getEl<HTMLElement>('minimap-purified-count');

    this.chamberBannerEl = getEl<HTMLElement>('chamber-banner');
    this.chamberBannerTitleEl = getEl<HTMLElement>('chamber-banner-title');
    this.chamberBannerSubEl = getEl<HTMLElement>('chamber-banner-sub');
    this.whisperToastEl = getEl<HTMLElement>('whisper-toast');

    this.dialogueBoxEl = getEl<HTMLElement>('dialogue-box');
    this.dialoguePortraitWrapEl = getEl<HTMLElement>('dialogue-portrait-wrap');
    this.dialoguePortraitCanvasEl = getEl<HTMLCanvasElement>('dialogue-portrait');
    this.dialoguePortraitCtx = this.dialoguePortraitCanvasEl.getContext('2d');
    this.dialogueSpeakerEl = getEl<HTMLElement>('dialogue-speaker');
    this.dialogueTextEl = getEl<HTMLElement>('dialogue-text');
    this.dialogueChoicesEl = getEl<HTMLElement>('dialogue-choices');
    this.dialogueHintEl = getEl<HTMLElement>('dialogue-hint');

    this.pedestalPopoverEl = getEl<HTMLElement>('pedestal-popover');
    this.pedestalTitleEl = getEl<HTMLElement>('pedestal-title');
    this.pedestalOptionsEl = getEl<HTMLElement>('pedestal-options');

    this.inventoryModalEl = getEl<HTMLElement>('inventory-modal');
    this.sheetSoulEmblemEl = getEl<HTMLElement>('sheet-soul-emblem');
    this.sheetTierTitleEl = getEl<HTMLElement>('sheet-tier-title');
    this.sheetRouteLabelEl = getEl<HTMLElement>('sheet-route-label');
    this.sheetStatsEl = getEl<HTMLElement>('sheet-stats');
    this.sheetGearEl = getEl<HTMLElement>('sheet-gear');
    this.sheetItemsListEl = getEl<HTMLElement>('sheet-items-list');

    this.pauseModalEl = getEl<HTMLElement>('pause-modal');
    this.btnPauseMuteEl = getEl<HTMLButtonElement>('btn-pause-mute');
    this.controlsModalEl = getEl<HTMLElement>('controls-modal');

    this.endingBadgeEl = getEl<HTMLElement>('ending-badge');
    this.endingTitleEl = getEl<HTMLElement>('ending-title');
    this.endingSubtitleEl = getEl<HTMLElement>('ending-subtitle');
    this.endingParagraphsEl = getEl<HTMLElement>('ending-paragraphs');
    this.endingEpilogueEl = getEl<HTMLElement>('ending-epilogue');
    this.endingStatsEl = getEl<HTMLElement>('ending-stats');

    this.bindStaticEvents();
  }

  public setTitleVisible(visible: boolean, hasSave: boolean): void {
    this.titleOverlayEl.classList.toggle('hidden', !visible);
    this.btnContinueEl.classList.toggle('hidden', !hasSave);
    if (visible) {
      this.hudRootEl.classList.add('hidden');
      this.clearProjectedOverlays();
      this.closePedestalPopover();
      this.closeInventory();
      this.togglePauseModal(false);
    }
  }

  public setBattleVisible(visible: boolean): void {
    this.battleOverlayEl.classList.toggle('hidden', !visible);
    if (visible) {
      this.hudRootEl.classList.add('hidden');
      this.vignetteEl?.classList.add('hidden');
      this.clearProjectedOverlays();
      this.closePedestalPopover();
      this.closeInventory();
    }
  }

  public getBattleCanvas(): HTMLCanvasElement {
    return this.battleCanvasEl;
  }

  public getViewportElement(): HTMLElement {
    return this.viewportEl;
  }

  public updateHud(
    state: WorldState,
    abilityMeta: Record<SoulAbilityId, AbilityMetaEntry>,
    overlays: ProjectedOverlay[],
    dt: number
  ): void {
    this.lastState = state;
    const showHud = state.gameMode === 'playing' || state.gameMode === 'dialogue';
    this.hudRootEl.classList.toggle('hidden', !showHud);

    // Update cinematic non-blocking atmosphere vignette (route, chamber infection & surges)
    if (this.vignetteEl) {
      const showVignette =
        state.gameMode === 'playing' ||
        state.gameMode === 'dialogue' ||
        state.gameMode === 'title';
      this.vignetteEl.classList.toggle('hidden', !showVignette);
      if (showVignette) {
        const currentCh = state.chambers[state.frisk.currentChamber];
        const rawInfection =
          state.gameMode === 'title' || !currentCh
            ? 0.14
            : Math.max(0, Math.min(1, (currentCh.infection - 18) / 82));
        const blend = Math.min(1, Math.max(0, dt) * 2.4);
        this.smoothedVignetteInfection += (rawInfection - this.smoothedVignetteInfection) * blend;
        this.vignetteEl.dataset.route = state.soul.route;
        this.vignetteEl.style.setProperty(
          '--vignette-infection',
          this.smoothedVignetteInfection.toFixed(3)
        );
        this.vignetteEl.classList.toggle(
          'is-surging',
          state.soul.recentSurgeTimer > 0 || state.soul.awakeningTimer > 0
        );
      }
    }

    // Hide bottom dock during dialogue, battle, title, or ending
    const showDock = state.gameMode === 'playing' && !this.isDialogueOpen();
    this.hudBottomDockEl.classList.toggle('hidden', !showDock);
    if (this.dockEngagedTimer > 0) {
      this.dockEngagedTimer = Math.max(0, this.dockEngagedTimer - Math.min(Math.max(dt, 0), 0.1));
    }

    // Tick transient banners regardless of mode
    this.stepBanners(dt);

    if (!showHud) {
      this.clearProjectedOverlays();
      if (this.isPedestalPopoverOpen()) {
        this.closePedestalPopover();
      }
      return;
    }

    // Top-left slim strip
    const { soul, frisk } = state;
    this.hudTopLeftEl.dataset.route = soul.route;
    this.soulEmblemEl.style.setProperty('--soul-layers', String(soul.layers));
    this.soulEmblemEl.classList.toggle('is-surging', soul.recentSurgeTimer > 0);
    this.soulEmblemEl.classList.toggle('is-awakening', soul.awakeningTimer > 0);

    this.hudLvEl.textContent = String(soul.lv);
    this.hudTierEl.textContent = `Alma ${toRoman(soul.tier)}`;

    const clampedMinute = Math.max(0, Math.min(1, soul.minuteProgress));
    this.hudMinuteRingEl.style.strokeDashoffset = String(
      MINUTE_RING_CIRCUMFERENCE * (1 - clampedMinute)
    );
    this.hudSlowMoBadgeEl.classList.toggle('hidden', !state.tacticalSlowMo);

    const hpPct = soul.maxHp > 0 ? Math.max(0, Math.min(100, (soul.hp / soul.maxHp) * 100)) : 0;
    this.hudHpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    this.hudHpFillEl.classList.toggle('is-low', hpPct <= 28);
    this.hudHpTextEl.textContent = `${Math.max(0, Math.ceil(soul.hp))}/${Math.ceil(soul.maxHp)}`;

    const chamber = state.chambers[frisk.currentChamber];
    this.hudChamberNameEl.textContent = chamber ? chamber.name : 'Las Ruinas';
    this.hudHopeEl.textContent = `✦${Math.floor(soul.hope)}`;
    this.hudGoldEl.textContent = `${Math.floor(soul.gold)}G`;

    // Bottom 4-slot dock
    if (showDock) {
      const abilities: SoulAbilityId[] = ['pulse', 'domain', 'awakening'];
      let anyCooling = false;
      for (const id of abilities) {
        const btn = this.abilityButtons[id];
        const meta = abilityMeta[id];
        const cd = Math.max(0, soul.cooldowns[id] ?? 0);
        const maxCd = Math.max(0.1, soul.maxCooldowns[id] ?? 1);
        const cooling = cd > 0.05;
        if (cooling) anyCooling = true;

        btn.style.setProperty('--slot-accent', meta.color);
        btn.title = `${meta.name}: ${meta.shortDesc}`;
        btn.classList.toggle('is-cooling', cooling);
        btn.classList.toggle('is-locked', !meta.unlocked);
        btn.disabled = !meta.unlocked;

        const nameEl = btn.querySelector('.ability-name');
        const cdMaskEl = btn.querySelector('.ability-cd-mask') as HTMLElement | null;
        const cdTextEl = btn.querySelector('.ability-cd-text');
        if (nameEl) nameEl.textContent = meta.name;
        if (cdMaskEl) {
          const ratio = cooling ? Math.min(1, cd / maxCd) : 0;
          cdMaskEl.style.transform = `scaleY(${ratio.toFixed(3)})`;
        }
        if (cdTextEl) {
          cdTextEl.textContent = cooling ? `${cd.toFixed(1)}s` : '';
        }
      }

      this.hudBottomDockEl.classList.toggle(
        'is-engaged',
        anyCooling || soul.awakeningTimer > 0 || this.dockEngagedTimer > 0
      );

      this.btnOrderRallyEl.classList.toggle('is-active', state.orderMode === 'rally');
      this.btnOrderEvacuateEl.classList.toggle('is-active', state.orderMode === 'evacuate');
    }

    // Diegetic screen-projected overlays
    this.syncProjectedOverlays(state.gameMode === 'playing' ? overlays : []);

    // Collapsible 8-chamber minimap — ONLY updated when expanded!
    if (this.minimapOpen && state.gameMode === 'playing') {
      this.minimapPulseTime += dt;
      this.renderMinimap(state);
    }

    // Gently keep inventory sheet synced if open
    if (this.inventoryOpen) {
      this.inventoryRefreshTimer += dt;
      if (this.inventoryRefreshTimer >= 0.25) {
        this.inventoryRefreshTimer = 0;
        this.renderInventorySheet(state);
      }
    }
  }

  public showDialogue(script: DialogueScript | null): void {
    this.activeScript = script;
    this.dialogueLineIndex = 0;
    this.dialogueCharProgress = 0;
    this.dialogueCharsShown = 0;
    this.dialogueLineComplete = false;
    this.dialoguePortraitTime = 0;
    this.dialogueBlipCounter = 0;

    if (!script || script.lines.length === 0) {
      this.activeScript = null;
      this.dialogueBoxEl.classList.add('hidden');
      this.dialogueChoicesEl.classList.add('hidden');
      this.dialogueChoicesEl.innerHTML = '';
      return;
    }

    this.closePedestalPopover();
    this.closeInventory();
    this.dialogueBoxEl.classList.remove('hidden');
    this.prepareCurrentDialogueLine();
  }

  public stepDialogueTypewriter(dt: number, onVoiceBlip?: (voice: VoiceId) => void): void {
    if (!this.activeScript) return;
    const line = this.activeScript.lines[this.dialogueLineIndex];
    if (!line) return;

    this.dialoguePortraitTime += Math.min(dt, 0.1);
    this.renderDialoguePortrait(line.portrait);

    if (this.dialogueLineComplete) return;

    const charsPerSec = 44;
    this.dialogueCharProgress += Math.max(0, dt) * charsPerSec;
    const targetChars = Math.min(line.text.length, Math.floor(this.dialogueCharProgress));

    if (targetChars > this.dialogueCharsShown) {
      const newlyRevealed = line.text.slice(this.dialogueCharsShown, targetChars);
      this.dialogueCharsShown = targetChars;
      const shownSlice = line.text.slice(0, this.dialogueCharsShown);
      const needsAsterisk = !line.text.trimStart().startsWith('*');
      this.dialogueTextEl.textContent = needsAsterisk ? `* ${shownSlice}` : shownSlice;

      if (onVoiceBlip) {
        for (let i = 0; i < newlyRevealed.length; i++) {
          const ch = newlyRevealed[i];
          if (ch !== ' ' && ch !== '\n' && ch !== '.' && ch !== ',') {
            this.dialogueBlipCounter++;
            if (this.dialogueBlipCounter % 2 === 1) {
              onVoiceBlip(line.voice);
            }
          }
        }
      }
    }

    if (this.dialogueCharsShown >= line.text.length) {
      this.finishCurrentDialogueLine();
    }
  }

  public advanceDialogue(): {
    finished: boolean;
    pendingAction?: string;
    waitingChoice?: boolean;
  } {
    if (!this.activeScript) {
      return { finished: true };
    }

    const line = this.activeScript.lines[this.dialogueLineIndex];
    if (!line) {
      this.showDialogue(null);
      return { finished: true };
    }

    if (!this.dialogueLineComplete) {
      this.dialogueCharsShown = line.text.length;
      this.dialogueCharProgress = line.text.length;
      const needsAsterisk = !line.text.trimStart().startsWith('*');
      this.dialogueTextEl.textContent = needsAsterisk ? `* ${line.text}` : line.text;
      this.finishCurrentDialogueLine();
      return {
        finished: false,
        waitingChoice: Boolean(line.choices && line.choices.length > 0),
      };
    }

    if (line.choices && line.choices.length > 0) {
      return { finished: false, waitingChoice: true };
    }

    this.dialogueLineIndex++;
    if (this.dialogueLineIndex >= this.activeScript.lines.length) {
      const pendingAction = this.activeScript.onCompleteAction;
      this.showDialogue(null);
      return { finished: true, pendingAction };
    }

    this.prepareCurrentDialogueLine();
    return { finished: false };
  }

  public isDialogueOpen(): boolean {
    return this.activeScript !== null;
  }

  public showChamberBanner(name: string, subtitle: string): void {
    this.chamberBannerTitleEl.textContent = name;
    this.chamberBannerSubEl.textContent = subtitle;
    this.chamberBannerEl.classList.remove('hidden');
    // Force layout transition cleanly
    this.chamberBannerEl.classList.add('is-visible');
    this.chamberBannerTimer = 3.2;
  }

  public showWhisper(
    text: string,
    tone: 'neutral' | 'pacifist' | 'genocide' | 'warning' = 'neutral'
  ): void {
    this.whisperToastEl.dataset.tone = tone;
    this.whisperToastEl.textContent = text.startsWith('*') ? text : `* ${text}`;
    this.whisperToastEl.classList.remove('hidden');
    this.whisperToastEl.classList.add('is-visible');
    this.whisperTimer = 3.8;
  }

  public openPedestalPopover(
    pedestalId: string | null,
    screenPos: { x: number; y: number } | null,
    state: WorldState
  ): void {
    if (!pedestalId || !screenPos) {
      this.closePedestalPopover();
      return;
    }

    this.activePedestalId = pedestalId;
    const pedInteractable = state.interactables.find((item) => item.id === pedestalId);
    const existingStructure = state.structures.find(
      (s) => s.pedestalId === pedestalId && s.active
    );

    this.pedestalTitleEl.textContent = pedInteractable ? pedInteractable.label : 'PEDESTAL';
    this.pedestalOptionsEl.innerHTML = '';

    for (const type of STRUCTURE_TYPES) {
      const spec = STRUCTURE_CATALOG[type];
      const isUpgrade = existingStructure && existingStructure.type === type;
      const canAfford = state.soul.hope >= spec.costHope && state.soul.gold >= spec.costGold;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pedestal-btn';
      btn.dataset.hint = spec.routeHint;
      btn.disabled = !canAfford;

      const topRow = document.createElement('div');
      topRow.className = 'pedestal-btn-top';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'pedestal-name';
      nameSpan.textContent = isUpgrade
        ? `${spec.name} (Nv.${existingStructure.level + 1})`
        : spec.name;

      const costSpan = document.createElement('span');
      costSpan.className = 'pedestal-cost';
      costSpan.textContent = `✦${spec.costHope} · ${spec.costGold}G`;

      topRow.appendChild(nameSpan);
      topRow.appendChild(costSpan);

      const descDiv = document.createElement('div');
      descDiv.className = 'pedestal-desc';
      descDiv.textContent = spec.desc;

      btn.appendChild(topRow);
      btn.appendChild(descDiv);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onBuildStructure(pedestalId, type);
        this.closePedestalPopover();
      });

      this.pedestalOptionsEl.appendChild(btn);
    }

    this.pedestalPopoverEl.classList.remove('hidden');

    // Clamp cleanly within viewport so it never clips off-screen
    const popW = 270;
    const popH = 265;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(12, Math.min(vw - popW - 12, screenPos.x - popW * 0.5));
    const top = Math.max(58, Math.min(vh - popH - 72, screenPos.y - popH - 18));
    this.pedestalPopoverEl.style.left = `${Math.round(left)}px`;
    this.pedestalPopoverEl.style.top = `${Math.round(top)}px`;
  }

  public isPedestalPopoverOpen(): boolean {
    return this.activePedestalId !== null && !this.pedestalPopoverEl.classList.contains('hidden');
  }

  public toggleMinimap(): void {
    this.minimapOpen = !this.minimapOpen;
    this.minimapPanelEl.classList.toggle('hidden', !this.minimapOpen);
    this.btnMinimapEl.classList.toggle('is-active', this.minimapOpen);
    this.btnMinimapEl.blur();
    if (this.minimapOpen && this.lastState) {
      this.renderMinimap(this.lastState);
    }
  }

  public toggleInventory(state: WorldState): void {
    this.inventoryOpen = !this.inventoryOpen;
    this.inventoryModalEl.classList.toggle('hidden', !this.inventoryOpen);
    this.btnInventoryEl.classList.toggle('is-active', this.inventoryOpen);
    if (this.inventoryOpen) {
      this.closePedestalPopover();
      this.lastInventorySignature = '';
      this.renderInventorySheet(state);
    }
  }

  public togglePauseModal(paused: boolean): void {
    this.pauseModalEl.classList.toggle('hidden', !paused);
    this.btnPauseEl.classList.toggle('is-active', paused);
    if (paused) {
      this.closePedestalPopover();
    }
  }

  public setMutedUi(muted: boolean): void {
    this.iconAudioOnEl.classList.toggle('hidden', muted);
    this.iconAudioOffEl.classList.toggle('hidden', !muted);
    this.btnMuteEl.classList.toggle('is-active', muted);
    this.btnPauseMuteEl.textContent = muted ? 'Activar Audio' : 'Silenciar Audio';
  }

  public showEnding(report: EndingReport): void {
    this.hudRootEl.classList.add('hidden');
    this.vignetteEl?.classList.add('hidden');
    this.titleOverlayEl.classList.add('hidden');
    this.battleOverlayEl.classList.add('hidden');
    this.showDialogue(null);
    this.closePedestalPopover();
    this.closeInventory();
    this.togglePauseModal(false);
    this.clearProjectedOverlays();

    this.endingOverlayEl.dataset.ending = report.type;
    const badgeMap: Record<EndingReport['type'], string> = {
      pacifist_dawn: 'FINAL PACIFISTA · AMANECER DE LAS RUINAS',
      neutral_scar: 'FINAL NEUTRAL · CICATRICES DE DETERMINACIÓN',
      genocide_heart: 'FINAL GENOCIDA · CORAZÓN CARMESÍ',
    };
    this.endingBadgeEl.textContent = badgeMap[report.type];
    this.endingTitleEl.textContent = report.title;
    this.endingSubtitleEl.textContent = report.subtitle;

    this.endingParagraphsEl.innerHTML = '';
    for (const para of report.paragraphs) {
      const p = document.createElement('p');
      p.textContent = para;
      this.endingParagraphsEl.appendChild(p);
    }

    this.endingEpilogueEl.innerHTML = '';
    for (const note of report.epilogueNotes) {
      const li = document.createElement('li');
      li.textContent = note;
      this.endingEpilogueEl.appendChild(li);
    }
    this.endingEpilogueEl.classList.toggle('hidden', report.epilogueNotes.length === 0);

    const { stats } = report;
    const statItems: Array<[string, string]> = [
      ['Minutos', `${stats.minutes}`],
      ['Rango Alma', `Alma ${toRoman(stats.soulTier)}`],
      ['LV', `${stats.lv}`],
      ['Purificadas', `${stats.chambersPurified}/${stats.totalChambers}`],
      ['Perdonados', `${stats.spared}`],
      ['Eliminados', `${stats.killed}`],
      ['Supervivientes', `${stats.survivorsAlive}`],
    ];
    this.endingStatsEl.innerHTML = '';
    for (const [label, value] of statItems) {
      const cell = document.createElement('div');
      cell.className = 'ending-stat';
      const valEl = document.createElement('span');
      valEl.className = 'ending-stat-val';
      valEl.textContent = value;
      const lblEl = document.createElement('span');
      lblEl.className = 'ending-stat-lbl';
      lblEl.textContent = label;
      cell.appendChild(valEl);
      cell.appendChild(lblEl);
      this.endingStatsEl.appendChild(cell);
    }

    this.endingOverlayEl.classList.remove('hidden');
  }

  public hideEnding(): void {
    this.endingOverlayEl.classList.add('hidden');
  }

  public isInventoryOpen(): boolean {
    return this.inventoryOpen;
  }

  public isMinimapOpen(): boolean {
    return this.minimapOpen;
  }

  public isControlsOpen(): boolean {
    return this.controlsOpen;
  }

  /** Closes any open sub-panel (controls, inventory, or pedestal popover). Returns true if something closed. */
  public closeTransientPanels(): boolean {
    if (this.controlsOpen) {
      this.setControlsVisible(false);
      return true;
    }
    if (this.isPedestalPopoverOpen()) {
      this.closePedestalPopover();
      return true;
    }
    if (this.inventoryOpen) {
      this.closeInventory();
      return true;
    }
    return false;
  }

  private bindStaticEvents(): void {
    this.btnStartNewEl.addEventListener('click', () => this.callbacks.onStartNew());
    this.btnContinueEl.addEventListener('click', () => this.callbacks.onContinue());
    this.btnControlsEl.addEventListener('click', () => this.setControlsVisible(true));

    this.btnMinimapEl.addEventListener('click', () => this.toggleMinimap());
    this.btnInventoryEl.addEventListener('click', () => {
      this.btnInventoryEl.blur();
      if (this.inventoryOpen) {
        this.closeInventory();
      } else if (this.lastState) {
        this.toggleInventory(this.lastState);
      }
    });
    this.btnMuteEl.addEventListener('click', () => {
      this.btnMuteEl.blur();
      this.callbacks.onToggleMute();
    });
    this.btnPauseEl.addEventListener('click', () => {
      this.btnPauseEl.blur();
      this.callbacks.onTogglePause();
    });

    this.abilityButtons.pulse.addEventListener('click', () => {
      this.abilityButtons.pulse.blur();
      this.dockEngagedTimer = 2.4;
      this.callbacks.onAbilityClick('pulse');
    });
    this.abilityButtons.domain.addEventListener('click', () => {
      this.abilityButtons.domain.blur();
      this.dockEngagedTimer = 2.4;
      this.callbacks.onAbilityClick('domain');
    });
    this.abilityButtons.awakening.addEventListener('click', () => {
      this.abilityButtons.awakening.blur();
      this.dockEngagedTimer = 2.4;
      this.callbacks.onAbilityClick('awakening');
    });

    this.btnOrderRallyEl.addEventListener('click', () => {
      this.btnOrderRallyEl.blur();
      this.dockEngagedTimer = 1.8;
      this.callbacks.onOrderClick('rally');
    });
    this.btnOrderEvacuateEl.addEventListener('click', () => {
      this.btnOrderEvacuateEl.blur();
      this.dockEngagedTimer = 1.8;
      this.callbacks.onOrderClick('evacuate');
    });

    this.dialogueBoxEl.addEventListener('click', () => {
      if (this.isDialogueOpen()) {
        this.callbacks.onDialogueAdvance();
      }
    });

    getEl<HTMLButtonElement>('btn-close-pedestal').addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePedestalPopover();
    });

    getEl<HTMLButtonElement>('btn-close-inventory').addEventListener('click', () =>
      this.closeInventory()
    );
    this.inventoryModalEl.addEventListener('click', (e) => {
      if (e.target === this.inventoryModalEl) {
        this.closeInventory();
      }
    });

    getEl<HTMLButtonElement>('btn-pause-resume').addEventListener('click', () =>
      this.callbacks.onTogglePause()
    );
    getEl<HTMLButtonElement>('btn-pause-controls').addEventListener('click', () =>
      this.setControlsVisible(true)
    );
    this.btnPauseMuteEl.addEventListener('click', () => this.callbacks.onToggleMute());
    getEl<HTMLButtonElement>('btn-pause-restart').addEventListener('click', () => {
      this.togglePauseModal(false);
      this.callbacks.onRestart();
    });

    getEl<HTMLButtonElement>('btn-close-controls').addEventListener('click', () =>
      this.setControlsVisible(false)
    );
    this.controlsModalEl.addEventListener('click', (e) => {
      if (e.target === this.controlsModalEl) {
        this.setControlsVisible(false);
      }
    });

    getEl<HTMLButtonElement>('btn-ending-restart').addEventListener('click', () =>
      this.callbacks.onRestart()
    );
  }

  private setControlsVisible(visible: boolean): void {
    this.controlsOpen = visible;
    this.controlsModalEl.classList.toggle('hidden', !visible);
  }

  private closePedestalPopover(): void {
    this.activePedestalId = null;
    this.pedestalPopoverEl.classList.add('hidden');
  }

  private closeInventory(): void {
    this.inventoryOpen = false;
    this.inventoryModalEl.classList.add('hidden');
    this.btnInventoryEl.classList.remove('is-active');
  }

  private prepareCurrentDialogueLine(): void {
    if (!this.activeScript) return;
    const line = this.activeScript.lines[this.dialogueLineIndex];
    if (!line) return;

    this.dialogueCharProgress = 0;
    this.dialogueCharsShown = 0;
    this.dialogueLineComplete = false;
    this.dialogueBlipCounter = 0;

    this.dialogueSpeakerEl.textContent = line.speaker;
    this.dialogueSpeakerEl.classList.toggle('hidden', !line.speaker);
    this.dialogueTextEl.textContent = line.text.trimStart().startsWith('*') ? '' : '* ';
    this.dialogueChoicesEl.classList.add('hidden');
    this.dialogueChoicesEl.innerHTML = '';
    this.dialogueHintEl.classList.remove('hidden');

    const hasPortrait = line.portrait !== 'none';
    this.dialoguePortraitWrapEl.classList.toggle('hidden', !hasPortrait);
    if (hasPortrait) {
      this.renderDialoguePortrait(line.portrait);
    }
  }

  private finishCurrentDialogueLine(): void {
    if (!this.activeScript) return;
    const line = this.activeScript.lines[this.dialogueLineIndex];
    if (!line) return;
    this.dialogueLineComplete = true;

    if (line.choices && line.choices.length > 0) {
      this.dialogueHintEl.classList.add('hidden');
      this.dialogueChoicesEl.innerHTML = '';
      for (const choice of line.choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dialogue-choice-btn';
        btn.dataset.style = choice.style ?? 'default';
        btn.textContent = choice.label;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const actionId = choice.actionId;
          this.showDialogue(null);
          this.callbacks.onDialogueChoice(actionId);
        });
        this.dialogueChoicesEl.appendChild(btn);
      }
      this.dialogueChoicesEl.classList.remove('hidden');
    } else {
      this.dialogueHintEl.classList.remove('hidden');
    }
  }

  private renderDialoguePortrait(portrait: PortraitId): void {
    if (portrait === 'none' || !this.dialoguePortraitCtx) return;
    const ctx = this.dialoguePortraitCtx;
    const w = this.dialoguePortraitCanvasEl.width;
    const h = this.dialoguePortraitCanvasEl.height;
    ctx.clearRect(0, 0, w, h);

    if (this.drawPortrait) {
      this.drawPortrait(ctx, portrait, this.dialoguePortraitTime);
      return;
    }

    // Minimal crisp fallback if no portrait renderer callback is supplied
    ctx.fillStyle = '#08050c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = portrait === 'frisk_soul' ? '#ff2442' : '#f4efe8';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = portrait === 'frisk_soul' ? '#ff2442' : '#f4efe8';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(portrait === 'frisk_soul' ? '♥' : '★', w / 2, h / 2);
  }

  private stepBanners(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (this.chamberBannerTimer > 0) {
      this.chamberBannerTimer -= safeDt;
      if (this.chamberBannerTimer <= 0.35) {
        this.chamberBannerEl.classList.remove('is-visible');
      }
      if (this.chamberBannerTimer <= 0) {
        this.chamberBannerEl.classList.add('hidden');
      }
    }

    if (this.whisperTimer > 0) {
      this.whisperTimer -= safeDt;
      if (this.whisperTimer <= 0.3) {
        this.whisperToastEl.classList.remove('is-visible');
      }
      if (this.whisperTimer <= 0) {
        this.whisperToastEl.classList.add('hidden');
      }
    }
  }

  private syncProjectedOverlays(overlays: ProjectedOverlay[]): void {
    const seen = new Set<string>();
    for (const item of overlays) {
      seen.add(item.id);
      let el = this.overlayPool.get(item.id);
      if (!el) {
        el = document.createElement('div');
        this.overlayPool.set(item.id, el);
        this.projectedEl.appendChild(el);
      }
      const cls = `proj-item proj-${item.kind}`;
      if (el.className !== cls) el.className = cls;
      if (el.textContent !== item.text) el.textContent = item.text;
      if (item.color) {
        el.style.color = item.color;
      } else {
        el.style.removeProperty('color');
      }
      el.style.transform = `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -100%)`;
    }

    for (const [id, el] of this.overlayPool) {
      if (!seen.has(id)) {
        el.remove();
        this.overlayPool.delete(id);
      }
    }
  }

  private clearProjectedOverlays(): void {
    if (this.overlayPool.size === 0) return;
    for (const el of this.overlayPool.values()) {
      el.remove();
    }
    this.overlayPool.clear();
  }

  private renderInventorySheet(state: WorldState): void {
    const { soul, frisk } = state;
    this.sheetSoulEmblemEl.style.setProperty('--soul-layers', String(soul.layers));
    this.sheetTierTitleEl.textContent = `Alma ${toRoman(soul.tier)} · Capas ${soul.layers}`;

    const routeNames = {
      pacifist: 'Ruta Pacifista · Pureza Carmesí',
      neutral: 'Ruta Neutral · Equilibrio',
      genocide: 'Ruta Genocida · Determinación Absoluta',
    } as const;
    this.sheetRouteLabelEl.textContent = routeNames[soul.route];

    const weapon = WEAPON_STATS[soul.weaponId];
    const armor = ARMOR_STATS[soul.armorId];
    const statsRows: Array<[string, string]> = [
      ['LV', String(soul.lv)],
      ['HP', `${Math.ceil(soul.hp)} / ${Math.ceil(soul.maxHp)}`],
      ['ATK base', `${soul.baseAtk} (+${weapon.atkBonus})`],
      ['DEF base', `${soul.baseDef} (+${armor.defBonus})`],
      ['Poder', `${Math.floor(soul.power)}`],
      ['Oleadas (min)', `${soul.minuteTicks}`],
      ['Esperanza', `✦ ${Math.floor(soul.hope)}`],
      ['Oro', `${Math.floor(soul.gold)} G`],
      ['Purificados', `${soul.purificationsCount}`],
      ['Duelos', `${soul.battlesCompleted}`],
    ];

    this.sheetStatsEl.innerHTML = '';
    for (const [label, value] of statsRows) {
      const row = document.createElement('div');
      const dtEl = document.createElement('dt');
      dtEl.textContent = label;
      const ddEl = document.createElement('dd');
      ddEl.textContent = value;
      row.appendChild(dtEl);
      row.appendChild(ddEl);
      this.sheetStatsEl.appendChild(row);
    }

    this.sheetGearEl.innerHTML = '';
    const weaponLine = document.createElement('div');
    weaponLine.append('ARMA: ');
    const weaponStrong = document.createElement('strong');
    weaponStrong.textContent = weapon.name;
    weaponLine.appendChild(weaponStrong);

    const armorLine = document.createElement('div');
    armorLine.append('ARMADURA: ');
    const armorStrong = document.createElement('strong');
    armorStrong.textContent = armor.name;
    armorLine.appendChild(armorStrong);

    this.sheetGearEl.appendChild(weaponLine);
    this.sheetGearEl.appendChild(armorLine);

    const invSig = frisk.inventory.map((i) => i.id).join(',');
    if (invSig !== this.lastInventorySignature) {
      this.lastInventorySignature = invSig;
      this.sheetItemsListEl.innerHTML = '';
      if (frisk.inventory.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'inv-empty';
        empty.textContent = '* Tu bolsillo está vacío.';
        this.sheetItemsListEl.appendChild(empty);
      } else {
        frisk.inventory.forEach((item, index) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inv-item-btn';

          const head = document.createElement('div');
          head.className = 'inv-item-head';
          const name = document.createElement('span');
          name.textContent = item.name;
          const short = document.createElement('span');
          short.className = 'inv-item-short';
          short.textContent = item.shortDesc;
          head.appendChild(name);
          head.appendChild(short);

          const desc = document.createElement('div');
          desc.className = 'inv-item-desc';
          desc.textContent = item.description;

          btn.appendChild(head);
          btn.appendChild(desc);
          btn.addEventListener('click', () => {
            this.callbacks.onUseItem(index);
            this.lastInventorySignature = '';
            this.renderInventorySheet(state);
          });

          this.sheetItemsListEl.appendChild(btn);
        });
      }
    }
  }

  private renderMinimap(state: WorldState): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;

    const w = this.minimapCanvasEl.width;
    const h = this.minimapCanvasEl.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0c0612';
    ctx.fillRect(0, 0, w, h);

    // Compute world bounds across all 8 chambers
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const id of CHAMBER_ORDER) {
      const b = CHAMBER_SPECS[id].bounds;
      minX = Math.min(minX, b.x - b.w / 2);
      maxX = Math.max(maxX, b.x + b.w / 2);
      minZ = Math.min(minZ, b.z - b.d / 2);
      maxZ = Math.max(maxZ, b.z + b.d / 2);
    }

    const pad = 14;
    const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxZ - minZ));
    const offsetX = (w - (maxX - minX) * scale) * 0.5;
    const offsetY = (h - (maxZ - minZ) * scale) * 0.5;

    const mapX = (wx: number) => offsetX + (wx - minX) * scale;
    const mapZ = (wz: number) => offsetY + (wz - minZ) * scale;

    // Corridors
    for (const cor of state.corridors) {
      const rx = mapX(cor.x - cor.w / 2);
      const rz = mapZ(cor.z - cor.d / 2);
      const rw = Math.max(2, cor.w * scale);
      const rd = Math.max(2, cor.d * scale);
      ctx.fillStyle = '#311d3a';
      ctx.fillRect(rx, rz, rw, rd);

      if (cor.hasSpikeGate && cor.spikesRaised) {
        ctx.strokeStyle = '#ff9c38';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (cor.axis === 'x') {
          const cx = mapX(cor.x);
          ctx.moveTo(cx, rz);
          ctx.lineTo(cx, rz + rd);
        } else {
          const cz = mapZ(cor.z);
          ctx.moveTo(rx, cz);
          ctx.lineTo(rx + rw, cz);
        }
        ctx.stroke();
      }
    }

    // Chambers
    let purifiedCount = 0;
    for (const id of CHAMBER_ORDER) {
      const ch = state.chambers[id];
      const b = ch.bounds;
      if (ch.purified) purifiedCount++;

      const rx = mapX(b.x - b.w / 2);
      const rz = mapZ(b.z - b.d / 2);
      const rw = b.w * scale;
      const rd = b.d * scale;

      if (!ch.discovered) {
        ctx.fillStyle = '#191021';
        ctx.strokeStyle = 'rgba(244, 239, 232, 0.22)';
        ctx.lineWidth = 1;
        ctx.fillRect(rx, rz, rw, rd);
        ctx.strokeRect(rx, rz, rw, rd);
        continue;
      }

      const infRatio = Math.max(0, Math.min(1, ch.infection / 100));
      const r = Math.round(74 + infRatio * 124);
      const g = Math.round(44 - infRatio * 14);
      const bl = Math.round(88 - infRatio * 24);
      ctx.fillStyle = ch.purified ? 'rgba(92, 62, 104, 0.92)' : `rgb(${r}, ${g}, ${bl})`;
      ctx.fillRect(rx, rz, rw, rd);

      ctx.strokeStyle =
        id === state.frisk.currentChamber
          ? '#f4efe8'
          : ch.purified
            ? '#6ef2b8'
            : 'rgba(244, 239, 232, 0.42)';
      ctx.lineWidth = id === state.frisk.currentChamber ? 1.8 : 1.3;
      ctx.strokeRect(rx, rz, rw, rd);

      // Active viral hive diamond (amber-gold to contrast with Frisk's scarlet)
      if (ch.hiveAlive && ch.hivePos) {
        const hx = mapX(ch.hivePos.x);
        const hz = mapZ(ch.hivePos.z);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(hx, hz - 4.2);
        ctx.lineTo(hx + 4.2, hz);
        ctx.lineTo(hx, hz + 4.2);
        ctx.lineTo(hx - 4.2, hz);
        ctx.closePath();
        ctx.fill();
      }
    }

    this.minimapPurifiedEl.textContent = `${purifiedCount}/${CHAMBER_ORDER.length} puras`;

    // Structures
    for (const s of state.structures) {
      if (!s.active) continue;
      const sx = mapX(s.pos.x);
      const sz = mapZ(s.pos.z);
      ctx.fillStyle = s.type === 'crimson_pyre' ? '#ff4d6d' : '#6ef2b8';
      ctx.fillRect(sx - 2, sz - 2, 4, 4);
    }

    // Units
    for (const u of state.units) {
      if (!u.alive) continue;
      const ch = state.chambers[u.chamberId];
      if (ch && !ch.discovered && !u.isBoss) continue;
      const ux = mapX(u.pos.x);
      const uz = mapZ(u.pos.z);

      if (u.isBoss) {
        ctx.fillStyle = '#ffe44d';
        ctx.beginPath();
        ctx.arc(ux, uz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.faction === 'infected') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ux - 1.6, uz - 1.6, 3.2, 3.2);
      } else {
        ctx.fillStyle = '#a8f0b8';
        ctx.fillRect(ux - 1.5, uz - 1.5, 3, 3);
      }
    }

    // Frisk double-crimson Soul dot with crisp white rim
    const fx = mapX(state.frisk.pos.x);
    const fz = mapZ(state.frisk.pos.z);
    const pulseR = 5.5 + Math.sin(this.minimapPulseTime * 5) * 1.4;
    ctx.strokeStyle = 'rgba(255, 36, 66, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(fx, fz, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx, fz, 4.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b5001d';
    ctx.beginPath();
    ctx.arc(fx, fz, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2442';
    ctx.beginPath();
    ctx.arc(fx, fz, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
