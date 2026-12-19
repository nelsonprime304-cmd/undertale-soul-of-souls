import {
  SOUL_KILL_BONUS_POWER,
  SOUL_PURIFY_BONUS_POWER,
  UNIT_ARCHETYPES,
} from '../core/constants.ts';
import type { SeededRng } from '../core/rng.ts';
import type {
  ChamberId,
  ChamberState,
  RouteAlignment,
  SoulState,
  UnitKind,
  UnitState,
  Vec2,
  WorldState,
} from '../core/types.ts';
import {
  CHAMBER_ADJACENCY,
  CHAMBER_ORDER,
  CHAMBER_SPECS,
  getChamberAt,
  getCorridorWaypoint,
  getGroundElevation,
  getNextChamberStep,
  resolveWalkableMove,
} from '../data/chambers.ts';

const MAX_INFECTED_UNITS = 26;

const WORRY_BUBBLES: readonly string[] = [
  'me siento... pegajoso...',
  '¿por qué me derrito?',
  'no puedo mantener mi forma...',
  'demasiada determinación...',
  'mis manos se vuelven blancas...',
  'tengo frío... no, calor...',
];

const CURED_BUBBLES: readonly string[] = [
  '¡Volví a ser yo... gracias!',
  'El calor se fue... ¡estoy a salvo!',
  'Tu alma es tan cálida...',
  'Puedo sentir mis bordes otra vez...',
];

function buildSevereInfectionWhisper(ch: ChamberState): string {
  if (ch.id === 'toriel_home') {
    return '¡El Hogar de Toriel tiembla! La Determinación Viral amenaza el último refugio.';
  }
  if (ch.id === 'balcony') {
    return 'La bruma blanca desborda los pilares del Mirador sobre la Ciudad Antigua.';
  }
  if (ch.id === 'spikes') {
    return 'Los muros de la Sala de Púas gotean Determinación tibia y brillante.';
  }
  if (ch.id === 'spider_sale') {
    return 'Las telarañas de la Venta de Arañas crujen bajo la Determinación Viral.';
  }
  return `Las paredes de ${ch.name} rezuman Determinación blanca y tibia...`;
}

function maybeEmitChamberThresholdWhisper(
  state: WorldState,
  ch: ChamberState,
  prevInfection: number
): void {
  if (prevInfection <= 75 && ch.infection > 75) {
    state.pendingEvents.push({
      type: 'whisper',
      text: buildSevereInfectionWhisper(ch),
      tone: 'warning',
    });
  } else if (prevInfection >= 30 && ch.infection < 30 && ch.infection > 2 && !ch.hiveAlive) {
    state.pendingEvents.push({
      type: 'whisper',
      text: `El aire en ${ch.name} se enfría; el polvo vuelve a aquietarse.`,
      tone: 'pacifist',
    });
  }
}

function deriveRoute(soul: SoulState): RouteAlignment {
  if (
    soul.killsCount === 0 &&
    (soul.purificationsCount >= 2 || soul.sparesCount >= 1 || soul.routeAffinity >= 18)
  ) {
    return 'pacifist';
  }
  if (soul.killsCount >= 3 || soul.routeAffinity <= -28) {
    return 'genocide';
  }
  return 'neutral';
}

function shiftRouteInternal(soul: SoulState, deltaAffinity: number): void {
  soul.routeAffinity = Math.max(-100, Math.min(100, soul.routeAffinity + deltaAffinity));
  soul.route = deriveRoute(soul);
}

function checkChamberPurified(state: WorldState, ch: ChamberState): void {
  if (!ch.purified && ch.infection <= 2 && !ch.hiveAlive) {
    ch.infection = 0;
    ch.purified = true;
    ch.sanctuaryBonus = Math.max(ch.sanctuaryBonus, 1.5);
    state.soul.hope = Math.min(999, state.soul.hope + 24);
    state.soul.gold += 18;
    state.soul.power += SOUL_PURIFY_BONUS_POWER;
    state.soul.purificationsCount += 1;
    shiftRouteInternal(state.soul, 8);
    state.pendingEvents.push({
      type: 'chamber_purified',
      chamberId: ch.id,
      name: ch.name,
    });
    state.pendingEvents.push({
      type: 'purify_burst',
      pos: { x: ch.bounds.x, y: ch.bounds.y + 0.6, z: ch.bounds.z },
      radius: Math.max(ch.bounds.w, ch.bounds.d) * 0.45,
    });
  }
}

function getMutatedKind(kind: UnitKind): 'amalgam_froggit' | 'amalgam_ooze' | 'amalgam_stalker' {
  switch (kind) {
    case 'froggit':
    case 'vegetoid':
      return 'amalgam_froggit';
    case 'moldsmal':
    case 'whimsun':
      return 'amalgam_ooze';
    default:
      return 'amalgam_stalker';
  }
}

function getRestoredKind(kind: UnitKind): 'froggit' | 'whimsun' | 'loox' {
  switch (kind) {
    case 'amalgam_ooze':
      return 'whimsun';
    case 'amalgam_stalker':
      return 'loox';
    default:
      return 'froggit';
  }
}

export function restoreAmalgamUnit(state: WorldState, unit: UnitState, speech?: string): boolean {
  if (!unit.alive || unit.faction !== 'infected' || unit.isBoss || unit.kind === 'flowey_sprout') {
    return false;
  }
  const restoredKind = getRestoredKind(unit.kind);
  const arch = UNIT_ARCHETYPES[restoredKind];
  unit.kind = restoredKind;
  unit.name = arch.name;
  unit.faction = 'ally';
  unit.maxHp = arch.maxHp;
  unit.hp = Math.max(Math.round(arch.maxHp * 0.85), Math.min(arch.maxHp, unit.hp + 20));
  unit.atk = arch.atk;
  unit.speed = arch.speed;
  unit.range = arch.range;
  unit.radius = arch.radius;
  unit.determinationLoad = 0;
  unit.morale = 95;
  unit.spared = true;
  unit.recruited = true;
  unit.encounterId = undefined;
  unit.state = 'purified';
  unit.targetUnitId = null;
  unit.purifyFlash = 1.1;
  unit.speechText = speech ?? CURED_BUBBLES[state.nextEntityId % CURED_BUBBLES.length];
  unit.speechTimer = 3.6;

  state.soul.purificationsCount += 1;
  state.soul.power += SOUL_PURIFY_BONUS_POWER;
  state.soul.hope = Math.min(999, state.soul.hope + 10);
  state.flags.ruinsPopulationRemaining += 1;
  shiftRouteInternal(state.soul, 5);

  state.pendingEvents.push({
    type: 'unit_spare',
    pos: { ...unit.pos },
    unitName: unit.name,
  });
  state.pendingEvents.push({
    type: 'damage_number',
    pos: { x: unit.pos.x, y: unit.pos.y + 1.4, z: unit.pos.z },
    value: 'PURIFICADO',
    color: '#ffd27d',
  });
  return true;
}

function mutateUnitLive(state: WorldState, unit: UnitState): void {
  const prevName = unit.name;
  const mutatedKind = getMutatedKind(unit.kind);
  const arch = UNIT_ARCHETYPES[mutatedKind];

  unit.kind = mutatedKind;
  unit.name = arch.name;
  unit.faction = 'infected';
  unit.maxHp = arch.maxHp;
  unit.hp = arch.maxHp;
  unit.atk = arch.atk;
  unit.speed = arch.speed;
  unit.range = arch.range;
  unit.radius = arch.radius;
  unit.encounterId = arch.encounterId;
  unit.determinationLoad = 100;
  unit.morale = 100;
  unit.recruited = false;
  unit.spared = false;
  unit.state = 'attack';
  unit.orderTarget = null;
  unit.targetUnitId = null;
  unit.hitFlash = 0.7;
  unit.speechText = '...ya no... siento mis bordes...';
  unit.speechTimer = 3.5;

  state.flags.ruinsPopulationRemaining = Math.max(0, state.flags.ruinsPopulationRemaining - 1);

  const ch = state.chambers[unit.chamberId];
  if (ch) {
    ch.infection = Math.min(100, ch.infection + 8);
    if (ch.infection > 15) {
      ch.purified = false;
    }
  }

  state.pendingEvents.push({
    type: 'amalgam_mutate',
    pos: { ...unit.pos },
    unitName: prevName,
  });
}

function hasActiveHearthInChamber(state: WorldState, chamberId: ChamberId): boolean {
  return state.structures.some(
    (s) => s.active && s.hp > 0 && s.chamberId === chamberId && s.type === 'purification_hearth'
  );
}

function isNearActiveHearth(state: WorldState, pos: Vec2): boolean {
  for (const s of state.structures) {
    if (!s.active || s.hp <= 0 || s.type !== 'purification_hearth') continue;
    const dx = pos.x - s.pos.x;
    const dz = pos.z - s.pos.z;
    if (dx * dx + dz * dz <= 11.5 * 11.5) return true;
  }
  return false;
}

function spawnHiveAmalgam(state: WorldState, ch: ChamberState, rng: SeededRng): void {
  if (!ch.hivePos) return;
  const kind = rng.pick(['amalgam_froggit', 'amalgam_ooze', 'amalgam_stalker'] as const);
  const arch = UNIT_ARCHETYPES[kind];
  const angle = rng.range(0, Math.PI * 2);
  const dist = rng.range(1.2, 2.8);
  const rawPos = {
    x: ch.hivePos.x + Math.cos(angle) * dist,
    z: ch.hivePos.z + Math.sin(angle) * dist,
  };
  const safePos = resolveWalkableMove(ch.hivePos, rawPos, state.corridors, 0.9);
  const groundY = getGroundElevation(safePos.x, safePos.z, state.corridors);

  const nextChamber = getNextChamberStep(ch.id, 'toriel_home');
  const marchTarget =
    nextChamber !== ch.id
      ? getCorridorWaypoint(ch.id, nextChamber, state.corridors)
      : { x: CHAMBER_SPECS.toriel_home.bounds.x, z: CHAMBER_SPECS.toriel_home.bounds.z };

  const id = `amalgam_${state.nextEntityId++}`;
  const spawned: UnitState = {
    id,
    kind,
    name: arch.name,
    faction: 'infected',
    chamberId: getChamberAt(safePos.x, safePos.z),
    pos: { x: safePos.x, y: groundY, z: safePos.z },
    vel: { x: 0, z: 0 },
    facing: 0,
    hp: arch.maxHp,
    maxHp: arch.maxHp,
    atk: arch.atk,
    speed: arch.speed,
    range: arch.range,
    radius: arch.radius,
    determinationLoad: 100,
    morale: 100,
    alive: true,
    spared: false,
    recruited: false,
    isBoss: false,
    encounterId: arch.encounterId,
    state: 'move',
    orderTarget: marchTarget,
    targetUnitId: null,
    attackCooldown: 0.5,
    hitFlash: 0,
    purifyFlash: 0,
    speechText: null,
    speechTimer: 0,
    animPhase: rng.range(0, Math.PI * 2),
  };
  state.units.push(spawned);
}

/**
 * Advances Viral Determination spread across chambers, unit determination load,
 * live amalgamation mutation, hive wave spawns, and chamber purification checks.
 */
export function stepInfection(state: WorldState, dt: number, rng: SeededRng): void {
  const clampedDt = Math.max(0, dt);
  if (clampedDt === 0) return;

  // 1. Compute chamber infection deltas (simultaneous update prevents order bias)
  const deltas: Record<ChamberId, number> = {
    flowerbed: 0,
    entrance: 0,
    spikes: 0,
    froggit_hall: 0,
    napstablook: 0,
    spider_sale: 0,
    balcony: 0,
    toriel_home: 0,
  };

  for (const id of CHAMBER_ORDER) {
    const ch = state.chambers[id];
    if (ch.hiveAlive) {
      deltas[id] += 1.45 * clampedDt;
      ch.purified = false;
    } else if (ch.sanctuaryBonus > 0 && ch.infection > 0) {
      deltas[id] -= ch.sanctuaryBonus * 0.45 * clampedDt;
    }

    if (ch.infection > 20 || ch.hiveAlive) {
      const neighbors = CHAMBER_ADJACENCY[id];
      for (const nbId of neighbors) {
        const nb = state.chambers[nbId];
        if (ch.infection <= nb.infection + 3 && !ch.hiveAlive) continue;

        const corridor = state.corridors.find(
          (c) => (c.from === id && c.to === nbId) || (c.to === id && c.from === nbId)
        );
        // Raised spike gates quarantine Viral Determination across the corridor!
        if (corridor?.hasSpikeGate && corridor.spikesRaised) {
          continue;
        }

        // Purification hearth in destination chamber heavily suppresses spread
        const targetHasHearth = hasActiveHearthInChamber(state, nbId);
        const hearthMult = targetHasHearth ? 0.12 : 1.0;

        const gradient = Math.max(0, ch.infection - nb.infection);
        const spreadRate = (gradient * 0.018 + (ch.hiveAlive ? 0.5 : 0)) * hearthMult;
        deltas[nbId] += spreadRate * clampedDt;
      }
    }
  }

  for (const id of CHAMBER_ORDER) {
    const ch = state.chambers[id];
    const prevInfection = ch.infection;
    ch.infection = Math.max(0, Math.min(100, ch.infection + deltas[id]));
    if (ch.infection > 15) {
      ch.purified = false;
    }
    maybeEmitChamberThresholdWhisper(state, ch, prevInfection);
    checkChamberPurified(state, ch);
  }

  // 2. Unit determination load & LIVE mutation
  for (const unit of state.units) {
    if (!unit.alive) continue;
    if (unit.faction === 'infected' || unit.faction === 'player') continue;

    // Napstablook is a ghost and completely immune to Viral Determination!
    if (unit.kind === 'napstablook') {
      unit.determinationLoad = 0;
      continue;
    }

    // Major bosses do not auto-mutate into generic amalgamations
    if (unit.isBoss) {
      unit.determinationLoad = Math.max(0, unit.determinationLoad - 2 * clampedDt);
      continue;
    }

    const ch = state.chambers[unit.chamberId];
    const nearHearth = isNearActiveHearth(state, { x: unit.pos.x, z: unit.pos.z });
    if (nearHearth) {
      unit.determinationLoad = Math.max(0, unit.determinationLoad - 9.0 * clampedDt);
    } else if (ch && ch.infection > 25) {
      const rate = (ch.infection - 25) * 0.095;
      unit.determinationLoad = Math.min(100, unit.determinationLoad + rate * clampedDt);
    } else if (ch && ch.infection < 14 && unit.determinationLoad > 0) {
      unit.determinationLoad = Math.max(0, unit.determinationLoad - 2.4 * clampedDt);
    }

    if (unit.determinationLoad >= 50 && unit.determinationLoad < 100) {
      if (unit.speechTimer <= 0 && rng.next() < 0.25 * clampedDt) {
        unit.speechText = rng.pick(WORRY_BUBBLES);
        unit.speechTimer = 3.2;
      }
    }

    if (unit.determinationLoad >= 100) {
      mutateUnitLive(state, unit);
    }
  }

  // 3. Active hive spawning (capped at MAX_INFECTED_UNITS)
  state.hiveSpawnTimer -= clampedDt;
  if (state.hiveSpawnTimer <= 0) {
    state.hiveSpawnTimer = 11.5;
    let infectedCount = 0;
    for (const u of state.units) {
      if (u.alive && u.faction === 'infected') infectedCount += 1;
    }

    if (infectedCount < MAX_INFECTED_UNITS) {
      const activeHives = CHAMBER_ORDER.map((id) => state.chambers[id]).filter(
        (ch) => ch.hiveAlive && ch.hivePos !== null
      );
      if (activeHives.length > 0) {
        const spawnsAllowed = infectedCount < 12 ? Math.min(2, activeHives.length) : 1;
        for (let i = 0; i < spawnsAllowed && infectedCount < MAX_INFECTED_UNITS; i++) {
          const chosen = rng.pick(activeHives);
          spawnHiveAmalgam(state, chosen, rng);
          infectedCount += 1;
        }
      }
    }
  }
}

/**
 * Deals damage to (or purifies) a Viral Determination hive in the given chamber.
 * Returns true if the hive was destroyed/purified by this hit.
 */
export function damageHive(
  state: WorldState,
  chamberId: ChamberId,
  amount: number,
  purifyMode: boolean
): boolean {
  const ch = state.chambers[chamberId];
  if (!ch || !ch.hiveAlive || amount <= 0) return false;

  ch.hiveHp = Math.max(0, ch.hiveHp - amount);
  const hPos = {
    x: ch.hivePos?.x ?? ch.bounds.x,
    y: ch.bounds.y + 1.1,
    z: ch.hivePos?.z ?? ch.bounds.z,
  };

  state.pendingEvents.push({
    type: 'damage_number',
    pos: hPos,
    value: Math.round(amount),
    color: purifyMode ? '#ffd27d' : '#ff2442',
  });

  if (ch.hiveHp <= 0) {
    ch.hiveAlive = false;
    ch.infection = Math.max(0, ch.infection - (purifyMode ? 48 : 34));
    state.soul.gold += 30;
    state.soul.hope = Math.min(999, state.soul.hope + (purifyMode ? 35 : 22));
    state.soul.power += purifyMode ? SOUL_PURIFY_BONUS_POWER * 2 : SOUL_KILL_BONUS_POWER * 2;

    if (purifyMode) {
      state.soul.purificationsCount += 1;
      shiftRouteInternal(state.soul, 12);
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: hPos,
        radius: 8.5,
      });
      state.pendingEvents.push({
        type: 'whisper',
        text: `El nido viral de ${ch.name} se disuelve en calma dorada.`,
        tone: 'pacifist',
      });
    } else {
      shiftRouteInternal(state.soul, -4);
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: hPos,
        radius: 7.5,
        route: state.soul.route,
        tier: state.soul.tier,
      });
      state.pendingEvents.push({
        type: 'whisper',
        text: `El nido viral de ${ch.name} colapsa bajo tu Determinación.`,
        tone: state.soul.route === 'genocide' ? 'genocide' : 'neutral',
      });
    }

    checkChamberPurified(state, ch);
    return true;
  }

  return false;
}

/**
 * Cools determination load, heals allies, lowers chamber infection, and restores
 * weakened non-boss Amalgamations back into grateful allies on Pacifist/Neutral routes.
 */
export function purifyArea(
  state: WorldState,
  pos: Vec2,
  radius: number,
  strength: number
): { curedUnits: number; chamberReduced: number } {
  const r2 = radius * radius;
  let curedUnits = 0;

  const primaryChamberId = getChamberAt(pos.x, pos.z);
  const primaryChamber = state.chambers[primaryChamberId];
  let chamberReduced = 0;

  if (primaryChamber && primaryChamber.infection > 0) {
    const prevInfection = primaryChamber.infection;
    const drop = Math.min(primaryChamber.infection, strength * 0.45);
    primaryChamber.infection = Math.max(0, primaryChamber.infection - drop);
    chamberReduced = drop;
    maybeEmitChamberThresholdWhisper(state, primaryChamber, prevInfection);
    checkChamberPurified(state, primaryChamber);
  }

  for (const unit of state.units) {
    if (!unit.alive) continue;
    const dx = unit.pos.x - pos.x;
    const dz = unit.pos.z - pos.z;
    if (dx * dx + dz * dz > r2) continue;

    if (unit.faction === 'ally' || unit.faction === 'civilian' || unit.faction === 'boss_neutral') {
      unit.determinationLoad = Math.max(0, unit.determinationLoad - strength * 1.4);
      unit.hp = Math.min(unit.maxHp, unit.hp + strength * 0.45);
      unit.purifyFlash = 0.75;
    } else if (
      unit.faction === 'infected' &&
      !unit.isBoss &&
      unit.kind !== 'flowey_sprout'
    ) {
      unit.hp = Math.max(1, unit.hp - strength * 0.55);
      unit.purifyFlash = 0.85;
      if (state.soul.route !== 'genocide' && (unit.hp <= unit.maxHp * 0.48 || strength >= 60)) {
        if (restoreAmalgamUnit(state, unit)) {
          curedUnits += 1;
        }
      }
    }
  }

  return { curedUnits, chamberReduced };
}
