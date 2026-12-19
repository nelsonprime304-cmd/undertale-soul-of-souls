export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type RouteAlignment = 'pacifist' | 'neutral' | 'genocide';
export type SoulAbilityId = 'pulse' | 'domain' | 'awakening';

export type WeaponId = 'stick' | 'toy_knife' | 'crimson_edge';
export type ArmorId = 'bandage' | 'faded_ribbon' | 'crimson_mantle';

export type ItemId =
  | 'monster_candy'
  | 'spider_donut'
  | 'spider_cider'
  | 'butterscotch_pie'
  | 'calm_flask'
  | 'bandage_item';

export interface InventoryItem {
  id: ItemId;
  name: string;
  healHp: number;
  purifyAmount: number;
  description: string;
  shortDesc: string;
}

export interface SoulState {
  /** Discrete ascension tier (starts at 1, scales infinitely) */
  tier: number;
  /** Continuous unbounded resonance power score */
  power: number;
  /** Number of full minutes elapsed in play (each grants a permanent surge) */
  minuteTicks: number;
  /** 0..1 progress toward next 60s Soul Surge */
  minuteProgress: number;
  /** Number of battles/encounters completed */
  battlesCompleted: number;
  /** Total monsters/chambers purified */
  purificationsCount: number;
  /** Total kills across map and classic battles */
  killsCount: number;
  /** Total spared enemies in classic battles */
  sparesCount: number;
  /** Classic Undertale Level of Violence */
  lv: number;
  exp: number;
  hp: number;
  maxHp: number;
  baseAtk: number;
  baseDef: number;
  gold: number;
  /** Secondary Ruins resource (Esperanza / Determinación) used for structures */
  hope: number;
  weaponId: WeaponId;
  armorId: ArmorId;
  route: RouteAlignment;
  /** -100 (deep genocide) .. 0 (neutral) .. +100 (deep pacifist) */
  routeAffinity: number;
  cooldowns: Record<SoulAbilityId, number>;
  maxCooldowns: Record<SoulAbilityId, number>;
  dashCooldown: number;
  activeDomainTimer: number;
  activeDomainPos: Vec2 | null;
  activeDomainType: RouteAlignment;
  awakeningTimer: number;
  recentSurgeTimer: number;
  /** Number of visual crimson layers/orbiting rings (2..7) */
  layers: number;
}

export type ChamberId =
  | 'flowerbed'
  | 'entrance'
  | 'spikes'
  | 'froggit_hall'
  | 'napstablook'
  | 'spider_sale'
  | 'balcony'
  | 'toriel_home';

export interface ChamberRect {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
}

export interface CorridorSpec {
  id: string;
  from: ChamberId;
  to: ChamberId;
  axis: 'x' | 'z';
  x: number;
  z: number;
  w: number;
  d: number;
  yFrom: number;
  yTo: number;
  hasSpikeGate?: boolean;
  /** True means spikes are RAISED (blocking/damaging infected) */
  spikesRaised?: boolean;
}

export interface PedestalSpec {
  id: string;
  chamberId: ChamberId;
  x: number;
  z: number;
  y: number;
  label: string;
}

export type InteractableType =
  | 'save_point'
  | 'puzzle_switch'
  | 'candy_bowl'
  | 'spider_shop'
  | 'pickup_ribbon'
  | 'pickup_knife'
  | 'pie_table'
  | 'heavy_door'
  | 'plaque'
  | 'pedestal'
  | 'hive';

export interface InteractableState {
  id: string;
  type: InteractableType;
  chamberId: ChamberId;
  pos: Vec3;
  label: string;
  activated: boolean;
  uses: number;
  radius: number;
  data?: Record<string, string | number | boolean>;
}

export interface ChamberSpec {
  id: ChamberId;
  name: string;
  subtitle: string;
  bounds: ChamberRect;
  initialInfection: number;
  hasHive: boolean;
  hivePos?: Vec2;
  hiveMaxHp?: number;
  hasChasm?: boolean;
  lightColor: number;
  ambientTint: number;
  pedestals: PedestalSpec[];
}

export interface ChamberState {
  id: ChamberId;
  name: string;
  subtitle: string;
  bounds: ChamberRect;
  /** 0..100 Viral Determination density */
  infection: number;
  purified: boolean;
  discovered: boolean;
  hiveAlive: boolean;
  hiveHp: number;
  hiveMaxHp: number;
  hivePos: Vec2 | null;
  sanctuaryBonus: number;
}

export type Faction = 'player' | 'ally' | 'civilian' | 'infected' | 'boss_neutral';

export type UnitKind =
  | 'froggit'
  | 'whimsun'
  | 'moldsmal'
  | 'vegetoid'
  | 'loox'
  | 'spider'
  | 'toriel_guard'
  | 'dummy_amalgam'
  | 'amalgam_froggit'
  | 'amalgam_ooze'
  | 'amalgam_stalker'
  | 'amalgam_colossus'
  | 'flowey_sprout'
  | 'napstablook'
  | 'spider_envoy'
  | 'toriel'
  | 'flowey_root';

export type UnitAIState =
  | 'idle'
  | 'move'
  | 'attack'
  | 'flee'
  | 'follow'
  | 'guard'
  | 'heal'
  | 'mutating'
  | 'purified';

export interface UnitState {
  id: string;
  kind: UnitKind;
  name: string;
  faction: Faction;
  chamberId: ChamberId;
  pos: Vec3;
  vel: Vec2;
  facing: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  range: number;
  radius: number;
  /** 0..100 Viral Determination load; at 100 healthy units amalgamate LIVE */
  determinationLoad: number;
  morale: number;
  alive: boolean;
  spared: boolean;
  recruited: boolean;
  isBoss: boolean;
  encounterId?: string;
  state: UnitAIState;
  orderTarget: Vec2 | null;
  targetUnitId: string | null;
  attackCooldown: number;
  hitFlash: number;
  purifyFlash: number;
  speechText: string | null;
  speechTimer: number;
  animPhase: number;
}

export type StructureType =
  | 'purification_hearth'
  | 'spike_ward'
  | 'web_beacon'
  | 'crimson_pyre';

export interface StructureState {
  id: string;
  pedestalId: string;
  chamberId: ChamberId;
  type: StructureType;
  pos: Vec3;
  hp: number;
  maxHp: number;
  level: number;
  pulseTimer: number;
  active: boolean;
}

export interface FriskState {
  pos: Vec3;
  vel: Vec2;
  facing: number;
  moveTarget: Vec2 | null;
  dashingTimer: number;
  dashDir: Vec2;
  invulnTimer: number;
  walkCycle: number;
  attackAnimTimer: number;
  currentChamber: ChamberId;
  inventory: InventoryItem[];
}

export type RtsOrderMode = 'rally' | 'evacuate' | 'hold';

export interface BeaconMarker {
  pos: Vec2;
  kind: 'rally' | 'evacuate' | 'purify' | 'slash';
  timer: number;
  maxTimer: number;
}

export type EndingType = 'pacifist_dawn' | 'neutral_scar' | 'genocide_heart';

export interface NarrativeFlags {
  metFlowey: boolean;
  metToriel: boolean;
  metFroggit: boolean;
  metNapstablook: boolean;
  metSpiders: boolean;
  dummyOutcome: 'pending' | 'spared' | 'killed';
  napstablookOutcome: 'pending' | 'spared' | 'killed';
  spiderOutcome: 'pending' | 'spared' | 'killed';
  torielOutcome: 'pending' | 'spared' | 'killed';
  floweyOutcome: 'pending' | 'spared' | 'killed';
  candyTaken: number;
  spikesSolved: boolean;
  pieCollected: boolean;
  ribbonCollected: boolean;
  toyKnifeCollected: boolean;
  bossesDefeated: string[];
  triggeredScripts: string[];
  /** Number of initial Ruins souls remaining (for Genocide SAVE counters) */
  ruinsPopulationRemaining: number;
}

export type WorldEvent =
  | { type: 'soul_pulse'; pos: Vec3; radius: number; route: RouteAlignment; tier: number }
  | { type: 'crimson_slash'; pos: Vec3; facing: number; radius: number; tier: number }
  | { type: 'purify_burst'; pos: Vec3; radius: number }
  | { type: 'domain_cast'; pos: Vec3; route: RouteAlignment; radius: number }
  | { type: 'awakening_cast'; pos: Vec3; route: RouteAlignment; tier: number }
  | { type: 'amalgam_mutate'; pos: Vec3; unitName: string }
  | { type: 'unit_death'; pos: Vec3; faction: Faction; isBoss: boolean }
  | { type: 'unit_spare'; pos: Vec3; unitName: string }
  | { type: 'damage_number'; pos: Vec3; value: number | string; color: string }
  | { type: 'minute_surge'; minute: number; tier: number }
  | { type: 'tier_up'; tier: number; route: RouteAlignment }
  | { type: 'save_chime'; chamberId: ChamberId; message: string }
  | { type: 'spike_toggle'; raised: boolean; pos: Vec3 }
  | { type: 'dialogue_trigger'; scriptId: string }
  | { type: 'battle_request'; encounterId: string; unitId?: string }
  | { type: 'chamber_enter'; chamberId: ChamberId; name: string; subtitle: string }
  | { type: 'chamber_purified'; chamberId: ChamberId; name: string }
  | { type: 'ending_trigger'; ending: EndingType }
  | { type: 'whisper'; text: string; tone?: 'neutral' | 'pacifist' | 'genocide' | 'warning' };

export type PortraitId =
  | 'none'
  | 'toriel'
  | 'toriel_worried'
  | 'toriel_sad'
  | 'flowey'
  | 'flowey_evil'
  | 'flowey_scared'
  | 'napstablook'
  | 'froggit'
  | 'spider'
  | 'dummy'
  | 'frisk_soul';

export type VoiceId =
  | 'narrator'
  | 'toriel'
  | 'flowey'
  | 'napstablook'
  | 'froggit'
  | 'spider'
  | 'amalgam';

export interface DialogueChoice {
  label: string;
  actionId: string;
  style?: 'default' | 'pacifist' | 'genocide';
}

export interface DialogueLine {
  speaker: string;
  portrait: PortraitId;
  voice: VoiceId;
  text: string;
  choices?: DialogueChoice[];
}

export interface DialogueScript {
  id: string;
  lines: DialogueLine[];
  onCompleteAction?: string;
}

// --- Classic Undertale Battle Box Types ---

export type BattlePhase =
  | 'intro'
  | 'player_menu'
  | 'fight_bar'
  | 'act_select'
  | 'item_select'
  | 'mercy_select'
  | 'dialogue'
  | 'enemy_turn'
  | 'victory_spare'
  | 'victory_kill'
  | 'fled'
  | 'defeat';

export type BattleMenuVerb = 'FIGHT' | 'ACT' | 'ITEM' | 'MERCY';

export interface ActOption {
  id: string;
  label: string;
  description: string;
  flavorText: string[];
  enemyReply: string;
  pacifyDelta: number;
  corruptDelta?: number;
  effect?: 'heal_self' | 'weaken_enemy' | 'cheer_blook' | 'calm_toriel' | 'absorb_dt';
}

export type BulletKind =
  | 'pellet'
  | 'tear'
  | 'fireball'
  | 'web_orb'
  | 'goo_drop'
  | 'thorn'
  | 'cotton'
  | 'green_spark'
  | 'crimson_shard';

export interface BattleBullet {
  id: number;
  kind: BulletKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  age: number;
  maxAge: number;
  color: string;
  convertedGreen?: boolean;
  shattered?: boolean;
  curveAway?: boolean;
}

export type EnemyPatternId =
  | 'dummy_cotton'
  | 'froggit_flies'
  | 'amalgam_melt'
  | 'blook_tears'
  | 'spider_web'
  | 'toriel_flames'
  | 'flowey_roots';

export interface EncounterDefinition {
  id: string;
  name: string;
  subtitle: string;
  portrait: PortraitId;
  voice: VoiceId;
  maxHp: number;
  atk: number;
  def: number;
  expReward: number;
  goldReward: number;
  spareThreshold: number;
  canFlee: boolean;
  isBoss: boolean;
  pattern: EnemyPatternId;
  introText: string;
  checkText: string;
  idleFlavors: string[];
  lowHpFlavors: string[];
  spareReadyFlavor: string;
  enemyTaunts: string[];
  genocideTaunts: string[];
  spareDialog: string;
  killDialog: string;
  acts: ActOption[];
  /** Toriel-style mercy: flames curve away if player HP is critical on non-genocide */
  mercyCurveOnLowHp?: boolean;
}

export interface BattleState {
  active: boolean;
  encounter: EncounterDefinition;
  sourceUnitId?: string;
  phase: BattlePhase;
  selectedVerb: BattleMenuVerb;
  subMenuIndex: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyPacify: number;
  enemyWeakened: number;
  spareable: boolean;
  turnCount: number;
  /** Dialogue/flavor box state */
  flavorText: string;
  enemyBubbleText: string | null;
  phaseTimer: number;
  /** FIGHT bar state (0..1 cursor sliding across target) */
  fightBarPos: number;
  fightBarSpeed: number;
  fightBarStopped: boolean;
  lastDamageDealt: number;
  slashAnimTimer: number;
  enemyShakeTimer: number;
  /** Bullet box geometry (in logical 640x480 battle canvas coordinates) */
  box: { x: number; y: number; w: number; h: number };
  /** Player Soul inside the battle box */
  soulX: number;
  soulY: number;
  soulInvuln: number;
  /** OP Alma de las Almas in-box Resonance charge (0..100) */
  resonanceCharge: number;
  resonancePulseTimer: number;
  bullets: BattleBullet[];
  nextBulletId: number;
  enemyTurnTimer: number;
  enemyTurnDuration: number;
  patternTick: number;
  /** Running damage/effects counters */
  bulletsConverted: number;
  bulletsShattered: number;
  usedGenocideAct: boolean;
}

export interface WorldState {
  seed: number;
  elapsedSeconds: number;
  paused: boolean;
  tacticalSlowMo: boolean;
  gameMode: 'title' | 'playing' | 'dialogue' | 'battle' | 'ending';
  ending: EndingType | null;
  frisk: FriskState;
  soul: SoulState;
  chambers: Record<ChamberId, ChamberState>;
  corridors: CorridorSpec[];
  interactables: InteractableState[];
  units: UnitState[];
  structures: StructureState[];
  beacons: BeaconMarker[];
  flags: NarrativeFlags;
  orderMode: RtsOrderMode;
  selectedPedestalId: string | null;
  pendingEvents: WorldEvent[];
  nextEntityId: number;
  hiveSpawnTimer: number;
  chamberIntroCooldown: number;
}

export interface SaveSnapshot {
  version: number;
  savedAt: string;
  chamberId: ChamberId;
  elapsedSeconds: number;
  frisk: FriskState;
  soul: SoulState;
  chambers: Record<ChamberId, ChamberState>;
  corridors: CorridorSpec[];
  interactables: InteractableState[];
  units: UnitState[];
  structures: StructureState[];
  flags: NarrativeFlags;
  nextEntityId: number;
}

export interface EndingReport {
  type: EndingType;
  title: string;
  subtitle: string;
  paragraphs: string[];
  epilogueNotes: string[];
  stats: {
    minutes: number;
    soulTier: number;
    lv: number;
    chambersPurified: number;
    totalChambers: number;
    spared: number;
    killed: number;
    survivorsAlive: number;
  };
}
