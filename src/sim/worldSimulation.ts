import {
  FRISK_BASE_SPEED,
  FRISK_DASH_SPEED,
  ITEMS_CATALOG,
  SAVE_STORAGE_KEY,
} from '../core/constants.ts';
import { SeededRng } from '../core/rng.ts';
import type {
  ChamberId,
  ChamberState,
  EndingReport,
  EndingType,
  SaveSnapshot,
  Vec2,
  WorldState,
} from '../core/types.ts';
import {
  CHAMBER_ORDER,
  CHAMBER_SPECS,
  INITIAL_CORRIDORS,
  createInitialInteractables,
  getChamberAt,
  getCorridorWaypoint,
  getGroundElevation,
  getNextChamberStep,
  resolveWalkableMove,
} from '../data/chambers.ts';
import { stepInfection } from './infection.ts';
import { createInitialUnits, stepRtsUnitsAndStructures } from './rtsEngine.ts';
import {
  applyRouteShift,
  createInitialSoul,
  grantSoulBattleOutcome,
  stepSoulProgression,
  syncSoulTier,
} from './soulEngine.ts';

const BOSS_ENCOUNTER_IDS = new Set([
  'dummy_amalgam',
  'napstablook',
  'spider_envoy',
  'toriel',
  'flowey_root',
]);

function createInitialChambers(): Record<ChamberId, ChamberState> {
  const result = {} as Record<ChamberId, ChamberState>;
  for (const id of CHAMBER_ORDER) {
    const spec = CHAMBER_SPECS[id];
    result[id] = {
      id,
      name: spec.name,
      subtitle: spec.subtitle,
      bounds: { ...spec.bounds },
      infection: spec.initialInfection,
      purified: spec.initialInfection <= 2 && !spec.hasHive,
      discovered: id === 'flowerbed',
      hiveAlive: spec.hasHive,
      hiveHp: spec.hiveMaxHp ?? 0,
      hiveMaxHp: spec.hiveMaxHp ?? 0,
      hivePos: spec.hivePos ? { ...spec.hivePos } : null,
      sanctuaryBonus: id === 'toriel_home' ? 1.2 : 0,
    };
  }
  return result;
}

/**
 * Creates a fresh, deterministic initial WorldState for UNDERTALE: SOUL OF SOULS.
 */
export function createWorldState(seed = 20150915): WorldState {
  const units = createInitialUnits();
  const initialPopulation = units.filter(
    (u) => u.faction === 'ally' || u.faction === 'civilian' || u.faction === 'boss_neutral'
  ).length;

  const startX = CHAMBER_SPECS.flowerbed.bounds.x;
  const startZ = CHAMBER_SPECS.flowerbed.bounds.z;
  const startY = CHAMBER_SPECS.flowerbed.bounds.y;

  return {
    seed,
    elapsedSeconds: 0,
    paused: false,
    tacticalSlowMo: false,
    gameMode: 'playing',
    ending: null,
    frisk: {
      pos: { x: startX, y: startY, z: startZ },
      vel: { x: 0, z: 0 },
      facing: Math.PI / 2,
      moveTarget: null,
      dashingTimer: 0,
      dashDir: { x: 1, z: 0 },
      invulnTimer: 0,
      walkCycle: 0,
      attackAnimTimer: 0,
      currentChamber: 'flowerbed',
      inventory: [{ ...ITEMS_CATALOG.monster_candy }, { ...ITEMS_CATALOG.calm_flask }],
    },
    soul: createInitialSoul(),
    chambers: createInitialChambers(),
    corridors: INITIAL_CORRIDORS.map((c) => ({ ...c })),
    interactables: createInitialInteractables(),
    units,
    structures: [],
    beacons: [],
    flags: {
      metFlowey: false,
      metToriel: false,
      metFroggit: false,
      metNapstablook: false,
      metSpiders: false,
      dummyOutcome: 'pending',
      napstablookOutcome: 'pending',
      spiderOutcome: 'pending',
      torielOutcome: 'pending',
      floweyOutcome: 'pending',
      candyTaken: 0,
      spikesSolved: false,
      pieCollected: false,
      ribbonCollected: false,
      toyKnifeCollected: false,
      bossesDefeated: [],
      triggeredScripts: [],
      ruinsPopulationRemaining: initialPopulation,
    },
    orderMode: 'rally',
    selectedPedestalId: null,
    pendingEvents: [],
    nextEntityId: 100,
    hiveSpawnTimer: 10.5,
    chamberIntroCooldown: 0,
  };
}

function triggerScriptOnce(state: WorldState, scriptId: string): boolean {
  if (state.flags.triggeredScripts.includes(scriptId)) return false;
  state.flags.triggeredScripts.push(scriptId);
  state.pendingEvents.push({ type: 'dialogue_trigger', scriptId });
  return true;
}

function stepFriskMovement(state: WorldState, dt: number, moveInput: Vec2): void {
  const frisk = state.frisk;
  frisk.invulnTimer = Math.max(0, frisk.invulnTimer - dt);

  const inputLen = Math.hypot(moveInput.x, moveInput.z);
  if (inputLen > 0.05) {
    frisk.moveTarget = null;
  }

  let vx = 0;
  let vz = 0;

  if (frisk.dashingTimer > 0) {
    frisk.dashingTimer = Math.max(0, frisk.dashingTimer - dt);
    vx = frisk.dashDir.x * FRISK_DASH_SPEED;
    vz = frisk.dashDir.z * FRISK_DASH_SPEED;
  } else if (inputLen > 0.05) {
    const scale = inputLen > 1 ? 1 / inputLen : 1;
    const speed =
      FRISK_BASE_SPEED *
      (1 +
        Math.min(0.35, (state.soul.tier - 1) * 0.05) +
        (state.soul.awakeningTimer > 0 ? 0.18 : 0));
    vx = moveInput.x * scale * speed;
    vz = moveInput.z * scale * speed;
  } else if (frisk.moveTarget) {
    const targetChamber = getChamberAt(frisk.moveTarget.x, frisk.moveTarget.z);
    let waypoint: Vec2 = frisk.moveTarget;

    if (targetChamber !== frisk.currentChamber) {
      const nextStep = getNextChamberStep(frisk.currentChamber, targetChamber);
      const corWp = getCorridorWaypoint(frisk.currentChamber, nextStep, state.corridors);
      const distToCor = Math.hypot(corWp.x - frisk.pos.x, corWp.z - frisk.pos.z);
      waypoint =
        distToCor < 2.0
          ? { x: CHAMBER_SPECS[nextStep].bounds.x, z: CHAMBER_SPECS[nextStep].bounds.z }
          : corWp;
    }

    const dx = waypoint.x - frisk.pos.x;
    const dz = waypoint.z - frisk.pos.z;
    const dist = Math.hypot(dx, dz);
    const totalDist = Math.hypot(frisk.moveTarget.x - frisk.pos.x, frisk.moveTarget.z - frisk.pos.z);

    if (totalDist < 0.45) {
      frisk.moveTarget = null;
    } else if (dist > 0.05) {
      const speed = FRISK_BASE_SPEED * (1 + Math.min(0.35, (state.soul.tier - 1) * 0.05));
      const moveStep = Math.min(dist, speed * dt);
      vx = (dx / dist) * (moveStep / Math.max(dt, 0.001));
      vz = (dz / dist) * (moveStep / Math.max(dt, 0.001));
    }
  }

  const desired: Vec2 = {
    x: frisk.pos.x + vx * dt,
    z: frisk.pos.z + vz * dt,
  };
  const resolved = resolveWalkableMove(
    { x: frisk.pos.x, z: frisk.pos.z },
    desired,
    state.corridors,
    0.72
  );

  const dx = resolved.x - frisk.pos.x;
  const dz = resolved.z - frisk.pos.z;
  const movedDist = Math.hypot(dx, dz);

  frisk.pos.x = resolved.x;
  frisk.pos.z = resolved.z;
  frisk.pos.y = getGroundElevation(resolved.x, resolved.z, state.corridors);
  frisk.vel.x = dx / Math.max(dt, 0.001);
  frisk.vel.z = dz / Math.max(dt, 0.001);

  if (movedDist > 0.005) {
    frisk.facing = Math.atan2(dx, dz);
    frisk.walkCycle += movedDist * 1.4;
  }

  // Chamber discovery & iconic Ruins arrival triggers
  const newChamber = getChamberAt(frisk.pos.x, frisk.pos.z);
  if (newChamber !== frisk.currentChamber) {
    frisk.currentChamber = newChamber;
    const ch = state.chambers[newChamber];
    ch.discovered = true;

    if (state.chamberIntroCooldown <= 0) {
      state.chamberIntroCooldown = 1.2;
      state.pendingEvents.push({
        type: 'chamber_enter',
        chamberId: newChamber,
        name: ch.name,
        subtitle: ch.subtitle,
      });
    }

    if (newChamber === 'entrance') {
      state.flags.metToriel = true;
      triggerScriptOnce(state, 'enter_entrance');
    } else if (newChamber === 'spikes') {
      triggerScriptOnce(state, 'spikes_intro');
    } else if (newChamber === 'balcony') {
      triggerScriptOnce(state, 'balcony_intro');
    } else if (newChamber === 'toriel_home') {
      state.flags.metToriel = true;
      triggerScriptOnce(state, 'toriel_home_arrive');
    }
  }

  // Opening Flowey scene on the golden flowerbed
  if (
    frisk.currentChamber === 'flowerbed' &&
    state.elapsedSeconds >= 0.45 &&
    !state.flags.triggeredScripts.includes('intro_flowerbed')
  ) {
    state.flags.metFlowey = true;
    triggerScriptOnce(state, 'intro_flowerbed');
  }
}

/**
 * Advances the entire 3D Ruins simulation (Frisk movement, Soul progression,
 * Viral Determination infection, RTS units/structures, and story triggers).
 */
export function stepWorldSimulation(state: WorldState, dt: number, moveInput: Vec2): void {
  if (state.paused || state.gameMode !== 'playing') return;

  const rawDt = Math.max(0, dt);
  if (rawDt === 0) return;

  const scaledDt = rawDt * (state.tacticalSlowMo ? 0.35 : 1.0);
  const maxStep = 0.25;
  const steps = Math.min(600, Math.max(1, Math.ceil(scaledDt / maxStep)));
  const subDt = scaledDt / steps;

  for (let i = 0; i < steps; i++) {
    state.elapsedSeconds += subDt;
    state.chamberIntroCooldown = Math.max(0, state.chamberIntroCooldown - subDt);

    const stepSeed =
      (state.seed ^ Math.imul(Math.floor(state.elapsedSeconds * 1000) + i + 1, 0x9e3779b1)) >>> 0;
    const rng = new SeededRng(stepSeed);

    stepFriskMovement(state, subDt, moveInput);
    stepSoulProgression(state, subDt);
    stepInfection(state, subDt, rng);
    stepRtsUnitsAndStructures(state, subDt, rng);
  }
}

/**
 * Integrates the outcome of a classic Undertale duel back into the 3D Ruins world,
 * updating Soul scaling, boss flags, unit allegiance/survival, and post-battle scripts.
 */
export function applyBattleResult(
  state: WorldState,
  encounterId: string,
  sourceUnitId: string | undefined,
  outcome: 'spare' | 'kill' | 'flee',
  expGain: number,
  goldGain: number
): void {
  const unit =
    (sourceUnitId ? state.units.find((u) => u.id === sourceUnitId) : undefined) ??
    state.units.find((u) => u.alive && u.encounterId === encounterId);

  const isBoss = BOSS_ENCOUNTER_IDS.has(encounterId) || Boolean(unit?.isBoss);

  grantSoulBattleOutcome(state, outcome, expGain, goldGain, isBoss);

  if (outcome === 'spare') {
    if (unit && unit.alive) {
      unit.spared = true;
      unit.determinationLoad = 0;
      unit.purifyFlash = 1.2;

      if (unit.faction === 'infected') {
        unit.faction = 'ally';
        unit.recruited = true;
        unit.state = 'purified';
        unit.hp = unit.maxHp;
        unit.encounterId = undefined;
        unit.speechText = '...gracias por calmar mi alma...';
        unit.speechTimer = 4.0;
      } else {
        unit.recruited = true;
        unit.state = 'guard';
      }

      state.pendingEvents.push({
        type: 'unit_spare',
        pos: { ...unit.pos },
        unitName: unit.name,
      });
    }

    // Calming a duel cools local Viral Determination
    const ch = state.chambers[state.frisk.currentChamber];
    if (ch && ch.infection > 0) {
      ch.infection = Math.max(0, ch.infection - (isBoss ? 22 : 12));
    }

    if (encounterId === 'spider_envoy') {
      for (const u of state.units) {
        if (u.alive && u.kind === 'spider') {
          u.recruited = true;
          u.faction = 'ally';
        }
      }
    }
  } else if (outcome === 'kill') {
    if (unit && unit.alive) {
      unit.alive = false;
      unit.hp = 0;
      state.pendingEvents.push({
        type: 'unit_death',
        pos: { ...unit.pos },
        faction: unit.faction,
        isBoss: unit.isBoss,
      });
      if (
        unit.faction === 'ally' ||
        unit.faction === 'civilian' ||
        unit.faction === 'boss_neutral'
      ) {
        state.flags.ruinsPopulationRemaining = Math.max(
          0,
          state.flags.ruinsPopulationRemaining - 1
        );
      }
    }
  }

  if (outcome === 'spare' || outcome === 'kill') {
    const resolvedState = outcome === 'spare' ? 'spared' : 'killed';
    if (isBoss && !state.flags.bossesDefeated.includes(encounterId)) {
      state.flags.bossesDefeated.push(encounterId);
    }

    if (encounterId === 'dummy_amalgam') {
      state.flags.dummyOutcome = resolvedState;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'after_dummy' });
    } else if (encounterId === 'napstablook') {
      state.flags.napstablookOutcome = resolvedState;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'after_napstablook' });
    } else if (encounterId === 'spider_envoy') {
      state.flags.spiderOutcome = resolvedState;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'after_spider' });
    } else if (encounterId === 'toriel') {
      state.flags.torielOutcome = resolvedState;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'after_toriel' });
    } else if (encounterId === 'flowey_root') {
      state.flags.floweyOutcome = resolvedState;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'after_flowey' });
    }
  }

  state.gameMode = 'playing';
  syncSoulTier(state);
}

/**
 * Executes semantic actions emitted by dialogue choices or script completions.
 */
export function handleDialogueAction(state: WorldState, actionId: string): void {
  if (!actionId || actionId === 'noop') return;

  if (actionId === 'take_candy') {
    const bowl = state.interactables.find((i) => i.id === 'candy_bowl');
    state.flags.candyTaken += 1;
    if (bowl) bowl.uses += 1;

    if (state.flags.candyTaken <= 3) {
      state.frisk.inventory.push({ ...ITEMS_CATALOG.monster_candy });
      if (state.flags.candyTaken === 1) {
        applyRouteShift(state.soul, 4);
        state.pendingEvents.push({
          type: 'whisper',
          text: 'Tomaste un Caramelo Monstruo. Qué educado.',
          tone: 'pacifist',
        });
      } else if (state.flags.candyTaken === 2) {
        state.pendingEvents.push({
          type: 'whisper',
          text: 'Tomaste otro Caramelo Monstruo. Te sientes ligeramente egoísta.',
          tone: 'neutral',
        });
      } else {
        applyRouteShift(state.soul, -6);
        if (bowl) bowl.activated = true;
        state.pendingEvents.push({
          type: 'whisper',
          text: 'Tomaste demasiados... ¡el cuenco se volcó sobre la piedra!',
          tone: 'warning',
        });
      }
    } else {
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Solo quedan migajas de caramelo en el piso.',
        tone: 'neutral',
      });
    }
    return;
  }

  if (actionId === 'buy_donut') {
    if (state.soul.gold >= 15) {
      state.soul.gold -= 15;
      state.frisk.inventory.push({ ...ITEMS_CATALOG.spider_donut });
      applyRouteShift(state.soul, 4);
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Compraste una Dona de Araña (15G). Las arañitas te saludan.',
        tone: 'pacifist',
      });
    } else {
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Necesitas 15G para comprar una Dona de Araña.',
        tone: 'warning',
      });
    }
    return;
  }

  if (actionId === 'buy_cider') {
    if (state.soul.gold >= 28) {
      state.soul.gold -= 28;
      state.frisk.inventory.push({ ...ITEMS_CATALOG.spider_cider });
      applyRouteShift(state.soul, 6);
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Compraste una Sidra de Araña (28G). ¡La Venta de Arañas celebra!',
        tone: 'pacifist',
      });
    } else {
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Necesitas 28G para comprar una Sidra de Araña.',
        tone: 'warning',
      });
    }
    return;
  }

  if (actionId === 'rest_home') {
    state.soul.hp = state.soul.maxHp;
    state.pendingEvents.push({
      type: 'whisper',
      text: 'El aroma de la tarta de caramelo y canela restaura tu HP al máximo.',
      tone: 'pacifist',
    });
    return;
  }

  if (actionId.startsWith('start_battle:')) {
    const encounterId = actionId.slice('start_battle:'.length);
    const matchingUnit = state.units.find((u) => u.alive && u.encounterId === encounterId);
    state.pendingEvents.push({
      type: 'battle_request',
      encounterId,
      unitId: matchingUnit?.id,
    });
    return;
  }

  if (actionId === 'trigger_ending') {
    const report = evaluateEnding(state);
    state.ending = report.type;
    state.gameMode = 'ending';
    state.pendingEvents.push({
      type: 'ending_trigger',
      ending: report.type,
    });
  }
}

/**
 * Evaluates the player's choices, route, purification record, and survivors
 * to produce a complete, dynamic Spanish EndingReport across Pacifist, Neutral, and Genocide.
 */
export function evaluateEnding(state: WorldState): EndingReport {
  const soul = state.soul;
  const flags = state.flags;

  let chambersPurified = 0;
  for (const id of CHAMBER_ORDER) {
    const ch = state.chambers[id];
    if (ch.purified || (ch.infection <= 5 && !ch.hiveAlive)) {
      chambersPurified += 1;
    }
  }

  const survivorsAlive = state.units.filter(
    (u) => u.alive && (u.faction === 'ally' || u.faction === 'civilian' || u.faction === 'boss_neutral')
  ).length;

  const minutes = Math.max(soul.minuteTicks, Math.floor(state.elapsedSeconds / 60));

  let type: EndingType;
  if (
    soul.killsCount === 0 &&
    flags.torielOutcome !== 'killed' &&
    (soul.route === 'pacifist' || chambersPurified >= 4 || flags.torielOutcome === 'spared')
  ) {
    type = 'pacifist_dawn';
  } else if (
    soul.route === 'genocide' ||
    soul.killsCount >= 6 ||
    (flags.torielOutcome === 'killed' && soul.killsCount >= 3)
  ) {
    type = 'genocide_heart';
  } else {
    type = 'neutral_scar';
  }

  const stats = {
    minutes,
    soulTier: soul.tier,
    lv: soul.lv,
    chambersPurified,
    totalChambers: CHAMBER_ORDER.length,
    spared: soul.sparesCount,
    killed: soul.killsCount,
    survivorsAlive,
  };

  if (type === 'pacifist_dawn') {
    const epilogueNotes: string[] = [
      `Alma de las Almas ascendió a Nivel ${soul.tier} (${soul.layers} capas carmesí en armonía).`,
      `${chambersPurified} de ${CHAMBER_ORDER.length} salas de las Ruinas quedaron limpias de Determinación Viral.`,
      `${survivorsAlive} monstruos sobreviven y reconstruyen el santuario con esperanza.`,
    ];
    if (flags.torielOutcome === 'spared') {
      epilogueNotes.push('Toriel sostiene tu mano frente a la Puerta Pesada y promete cuidar a todos los sobrevivientes.');
    }
    if (flags.napstablookOutcome === 'spared') {
      epilogueNotes.push('Napstablook graba una melodía tibia que mantiene el polvo unido por siempre.');
    }
    if (flags.spiderOutcome === 'spared') {
      epilogueNotes.push('La Venta de Arañas reparte sidra tibia para celebrar el fin de la plaga.');
    }
    if (flags.floweyOutcome === 'spared') {
      epilogueNotes.push('En un rincón de flores doradas, una semilla guarda en silencio el eco de una promesa.');
    }

    return {
      type,
      title: 'AMANECER DEL ALMA PURA',
      subtitle: 'Final Pacifista Verdadero · Las Ruinas respiran de nuevo',
      paragraphs: [
        'Al cruzar la Puerta Pesada, las capas carmesí de tu Alma de las Almas no queman ni desgarran: se abren como un faro tibio que recorre cada arco morado de las Ruinas.',
        'La Determinación Viral se enfría y retrocede. Los monstruos que temían derretirse vuelven a sentir el contorno firme de sus manos, sus voces y sus recuerdos.',
        'Nadie tuvo que convertirse en polvo para que sobrevivieras. Con un poder capaz de doblar el Subsuelo entero, elegiste sostener cada vida con ternura.',
      ],
      epilogueNotes,
      stats,
    };
  }

  if (type === 'genocide_heart') {
    const epilogueNotes: string[] = [
      `Alma de las Almas alcanzó Nivel ${soul.tier} (LV ${soul.lv}) — un rojo sobre rojo que devora el archivo SAVE.`,
      `${soul.killsCount} almas fueron reducidas a silencio definitivo en las Ruinas.`,
      survivorsAlive > 0
        ? `Solo ${survivorsAlive} ecos asustados permanecen escondidos detrás de los pilares.`
        : 'No queda nadie para escuchar el viento en los pasillos morados.',
    ];
    if (flags.torielOutcome === 'killed') {
      epilogueNotes.push('La tarta en el hogar de Toriel se enfría para siempre frente a la chimenea apagada.');
    }
    if (flags.floweyOutcome === 'killed') {
      epilogueNotes.push('Incluso Flowey comprendió demasiado tarde que tu Determinación ya no le pertenecía al Subsuelo.');
    }

    return {
      type,
      title: 'CORAZÓN CARMESÍ ABSOLUTO',
      subtitle: 'Final Genocida · Solo queda tu Determinación',
      paragraphs: [
        'La Puerta Pesada cede sin resistencia ante las capas incandescentes de tu Alma de las Almas. Ni la plaga ni los guardianes pudieron detener tu avance.',
        'La Determinación Viral no fue curada: fue absorbida. Cada tajo carmesí convirtió el caos de las Ruinas en combustible silencioso para tu ascenso imparable.',
        'Detrás de ti solo quedan hojas rojas quietas y un silencio demasiado grande. Snowdin aguarda al otro lado... sin saber qué camina hacia él.',
      ],
      epilogueNotes,
      stats,
    };
  }

  // Neutral Scar — rich dynamic permutations
  const paragraphs: string[] = [
    'La Puerta Pesada se cierra lentamente a tus espaldas mientras el brillo rubí de tu Alma de las Almas ilumina el umbral helado de Snowdin.',
  ];

  if (flags.torielOutcome === 'killed') {
    paragraphs.push(
      'Las Ruinas sobrevivieron parcialmente a la plaga, pero la ausencia de Toriel deja una cicatriz imborrable en el Hogar. Los sobrevivientes avanzan con gratitud mezclada con tristeza.'
    );
  } else if (flags.torielOutcome === 'spared') {
    paragraphs.push(
      'Toriel permanece junto a los arcos antiguos guiando a quienes resistieron la Determinación Viral. A pesar de las pérdidas en el camino, tu intervención evitó que el polvo borrara las Ruinas.'
    );
  } else {
    paragraphs.push(
      'Entre acuerdos difíciles y heridas aún abiertas, lograste contener la marea de Amalgamas lo suficiente para abrir un paso más allá de las Ruinas.'
    );
  }

  paragraphs.push(
    `Tu Alma alcanzó Nivel ${soul.tier}, demasiado vasta para ser ignorada, pero todavía dividida entre la compasión y la fuerza. Tal vez, en otra línea temporal, exista una forma de salvarlos a todos.`
  );

  const epilogueNotes: string[] = [
    `Progreso del Alma: Nivel ${soul.tier} · LV ${soul.lv} · ${minutes} min en las Ruinas.`,
    `Salas purificadas: ${chambersPurified}/${CHAMBER_ORDER.length} · Perdonados: ${soul.sparesCount} · Derrotados: ${soul.killsCount}.`,
    `Sobrevivientes en pie: ${survivorsAlive} monstruos.`,
  ];
  if (flags.napstablookOutcome === 'spared') {
    epilogueNotes.push('Napstablook sigue flotando en su claro, recordando tu visita con una sonrisa tímida.');
  }
  if (flags.spiderOutcome === 'spared') {
    epilogueNotes.push('Las arañas tejen nuevas redes de seda para reforzar los pasillos contra futuros brotes.');
  }

  return {
    type,
    title: 'CICATRIZ DE LAS RUINAS',
    subtitle: 'Final Neutral · Un equilibrio frágil entre el polvo y la esperanza',
    paragraphs,
    epilogueNotes,
    stats,
  };
}

/**
 * Serializes WorldState into a portable JSON-safe SaveSnapshot.
 */
export function serializeSave(state: WorldState): SaveSnapshot {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    chamberId: state.frisk.currentChamber,
    elapsedSeconds: state.elapsedSeconds,
    frisk: structuredClone(state.frisk),
    soul: structuredClone(state.soul),
    chambers: structuredClone(state.chambers),
    corridors: structuredClone(state.corridors),
    interactables: structuredClone(state.interactables),
    units: structuredClone(state.units),
    structures: structuredClone(state.structures),
    flags: structuredClone(state.flags),
    nextEntityId: state.nextEntityId,
  };
}

/**
 * Reconstructs a live playable WorldState from a SaveSnapshot.
 */
export function deserializeSave(snapshot: SaveSnapshot): WorldState {
  const base = createWorldState();
  return {
    ...base,
    elapsedSeconds: snapshot.elapsedSeconds ?? 0,
    paused: false,
    tacticalSlowMo: false,
    gameMode: 'playing',
    ending: null,
    frisk: structuredClone(snapshot.frisk),
    soul: structuredClone(snapshot.soul),
    chambers: structuredClone(snapshot.chambers),
    corridors: structuredClone(snapshot.corridors),
    interactables: structuredClone(snapshot.interactables),
    units: structuredClone(snapshot.units),
    structures: structuredClone(snapshot.structures),
    beacons: [],
    flags: structuredClone(snapshot.flags),
    selectedPedestalId: null,
    pendingEvents: [],
    nextEntityId: snapshot.nextEntityId ?? base.nextEntityId,
  };
}

export function saveToStorage(state: WorldState): boolean {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis) || !globalThis.localStorage) {
      return false;
    }
    const snap = serializeSave(state);
    globalThis.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snap));
    return true;
  } catch {
    return false;
  }
}

export function loadFromStorage(): WorldState | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis) || !globalThis.localStorage) {
      return null;
    }
    const raw = globalThis.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.frisk || !parsed.soul || !parsed.chambers) {
      return null;
    }
    return deserializeSave(parsed);
  } catch {
    return null;
  }
}

export function hasSavedGame(): boolean {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis) || !globalThis.localStorage) {
      return false;
    }
    return Boolean(globalThis.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return false;
  }
}
