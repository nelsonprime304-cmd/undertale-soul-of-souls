import {
  ARMOR_STATS,
  FRISK_DASH_COOLDOWN,
  FRISK_DASH_DURATION,
  LV_THRESHOLDS,
  SOUL_ABILITY_BASE_COOLDOWNS,
  SOUL_BATTLE_BONUS_POWER,
  SOUL_KILL_BONUS_POWER,
  SOUL_MINUTE_BONUS_POWER,
  SOUL_MINUTE_INTERVAL,
  SOUL_PASSIVE_POWER_PER_SEC,
  SOUL_PURIFY_BONUS_POWER,
  WEAPON_STATS,
} from '../core/constants.ts';
import type {
  RouteAlignment,
  SoulAbilityId,
  SoulState,
  UnitState,
  Vec2,
  WorldState,
} from '../core/types.ts';
import { getChamberAt, getGroundElevation, resolveWalkableMove } from '../data/chambers.ts';
import { damageHive, purifyArea, restoreAmalgamUnit } from './infection.ts';

export interface SoulAbilityMeta {
  name: string;
  shortDesc: string;
  color: string;
  unlocked: boolean;
}

/**
 * Computes unbounded Soul ascension tier from continuous resonance power.
 * Each tier requires ~110 + tier * 45 additional power.
 */
export function computeTierForPower(power: number): number {
  let tier = 1;
  let remaining = Math.max(0, power);
  while (true) {
    const needed = 110 + tier * 45;
    if (remaining >= needed) {
      remaining -= needed;
      tier += 1;
    } else {
      break;
    }
  }
  return tier;
}

/**
 * Creates Frisk's starting Alma de las Almas state — noticeably OP from second zero
 * and designed to ascend dramatically with time, minutes, and battles.
 */
export function createInitialSoul(): SoulState {
  return {
    tier: 1,
    power: 0,
    minuteTicks: 0,
    minuteProgress: 0,
    battlesCompleted: 0,
    purificationsCount: 0,
    killsCount: 0,
    sparesCount: 0,
    lv: 1,
    exp: 0,
    hp: 36,
    maxHp: 36,
    baseAtk: 12,
    baseDef: 10,
    gold: 25,
    hope: 45,
    weaponId: 'stick',
    armorId: 'bandage',
    route: 'neutral',
    routeAffinity: 0,
    cooldowns: {
      pulse: 0,
      domain: 0,
      awakening: 0,
    },
    maxCooldowns: {
      pulse: SOUL_ABILITY_BASE_COOLDOWNS.pulse,
      domain: SOUL_ABILITY_BASE_COOLDOWNS.domain,
      awakening: SOUL_ABILITY_BASE_COOLDOWNS.awakening,
    },
    dashCooldown: 0,
    activeDomainTimer: 0,
    activeDomainPos: null,
    activeDomainType: 'neutral',
    awakeningTimer: 0,
    recentSurgeTimer: 0,
    layers: 2,
  };
}

/**
 * Unbounded multiplier reflecting the OP nature of the Soul of Souls.
 * Scales smoothly and dramatically with tier, minuteTicks, battlesCompleted, power, and lv.
 */
export function getSoulMultiplier(soul: SoulState): number {
  const tierTerm = Math.max(0, soul.tier - 1) * 0.44;
  const minuteTerm = Math.max(0, soul.minuteTicks) * 0.24;
  const battleTerm = Math.max(0, soul.battlesCompleted) * 0.28;
  const powerTerm = Math.pow(Math.max(0, soul.power) / 140, 0.82) * 0.36;
  const lvTerm = Math.max(0, soul.lv - 1) * 0.18;
  const awakeningBoost = soul.awakeningTimer > 0 ? 1.45 : 1.0;
  const surgeBoost = soul.recentSurgeTimer > 0 ? 1.15 : 1.0;

  return Number(
    (
      (1.35 + tierTerm + minuteTerm + battleTerm + powerTerm + lvTerm) *
      awakeningBoost *
      surgeBoost
    ).toFixed(3)
  );
}

export function getEffectiveAtk(soul: SoulState): number {
  const weaponBonus = WEAPON_STATS[soul.weaponId]?.atkBonus ?? 0;
  const raw = soul.baseAtk + weaponBonus + (soul.lv - 1) * 3.5 + (soul.tier - 1) * 4.5;
  const routeFactor = soul.route === 'genocide' ? 1.2 : soul.route === 'neutral' ? 1.06 : 1.0;
  return Math.round(raw * getSoulMultiplier(soul) * routeFactor);
}

export function getEffectiveDef(soul: SoulState): number {
  const armorBonus = ARMOR_STATS[soul.armorId]?.defBonus ?? 0;
  const raw = soul.baseDef + armorBonus + (soul.lv - 1) * 2.2 + (soul.tier - 1) * 3.5;
  const routeFactor = soul.route === 'pacifist' ? 1.22 : soul.route === 'neutral' ? 1.08 : 0.96;
  return Math.round(raw * (0.75 + getSoulMultiplier(soul) * 0.45) * routeFactor);
}

export function getSoulAbilityMeta(soul: SoulState): Record<SoulAbilityId, SoulAbilityMeta> {
  if (soul.route === 'pacifist') {
    return {
      pulse: {
        name: 'Pulso de Purificación',
        shortDesc: 'Purifica amalgamas, enfría la plaga y sana aliados.',
        color: '#ff6b8b',
        unlocked: true,
      },
      domain: {
        name: 'Cúpula de Empatía',
        shortDesc: 'Crea un santuario tibio que cura y disuelve Determinación.',
        color: '#ffd27d',
        unlocked: true,
      },
      awakening: {
        name: 'Resonancia de Salvación',
        shortDesc: 'Despliega tu Alma: salva amalgamas y limpia toda la sala.',
        color: '#ff9eb5',
        unlocked: true,
      },
    };
  }

  if (soul.route === 'genocide') {
    return {
      pulse: {
        name: 'Tajo Carmesí',
        shortDesc: 'Corta en arco carmesí devastador con daño masivo.',
        color: '#ff0033',
        unlocked: true,
      },
      domain: {
        name: 'Devorar Determinación',
        shortDesc: 'Absorbe la Determinación de la sala para potenciar tu Alma.',
        color: '#a8001c',
        unlocked: true,
      },
      awakening: {
        name: 'Aniquilación Carmesí',
        shortDesc: 'Desata capas infinitas de furia roja sobre las Ruinas.',
        color: '#d90429',
        unlocked: true,
      },
    };
  }

  return {
    pulse: {
      name: 'Pulso Carmesí',
      shortDesc: 'Onda rubí que golpea amalgamas y calma a tus aliados.',
      color: '#ff2442',
      unlocked: true,
    },
    domain: {
      name: 'Barrera de Contención',
      shortDesc: 'Zona carmesí que contiene la plaga y repele amalgamas.',
      color: '#ff5c77',
      unlocked: true,
    },
    awakening: {
      name: 'Juicio de Equilibrio',
      shortDesc: 'Ascensión total: arrasa la plaga mientras protege a los vivos.',
      color: '#e01e37',
      unlocked: true,
    },
  };
}

/**
 * Clamps routeAffinity in [-100, 100] and derives the active route:
 * - Pacifist: 0 kills AND (purifications >= 2 || spares >= 1 || routeAffinity >= 18)
 * - Genocide: kills >= 3 || routeAffinity <= -28
 * - Neutral: otherwise (and never Pacifist if killsCount > 0)
 */
export function applyRouteShift(soul: SoulState, deltaAffinity: number): void {
  soul.routeAffinity = Math.max(-100, Math.min(100, soul.routeAffinity + deltaAffinity));

  let nextRoute: RouteAlignment = 'neutral';
  if (
    soul.killsCount === 0 &&
    (soul.purificationsCount >= 2 || soul.sparesCount >= 1 || soul.routeAffinity >= 18)
  ) {
    nextRoute = 'pacifist';
  } else if (soul.killsCount >= 3 || soul.routeAffinity <= -28) {
    nextRoute = 'genocide';
  }

  soul.route = nextRoute;
}

function updateLvFromExp(soul: SoulState): void {
  let computedLv = 1;
  for (let i = 0; i < LV_THRESHOLDS.length; i++) {
    if (soul.exp >= LV_THRESHOLDS[i]) {
      computedLv = i + 1;
    }
  }
  if (computedLv > soul.lv) {
    const diff = computedLv - soul.lv;
    soul.lv = computedLv;
    soul.maxHp += diff * 6;
    soul.hp = soul.maxHp;
    soul.baseAtk += diff * 2;
    soul.baseDef += diff;
  }
}

function maybeManifestRouteGear(state: WorldState): void {
  const soul = state.soul;
  if (
    soul.route === 'genocide' &&
    (soul.tier >= 3 || soul.lv >= 5) &&
    soul.weaponId !== 'crimson_edge'
  ) {
    soul.weaponId = 'crimson_edge';
    state.pendingEvents.push({
      type: 'whisper',
      text: 'El Alma de las Almas condensa el Filo de Determinación en tu mano.',
      tone: 'genocide',
    });
  } else if (
    soul.route === 'pacifist' &&
    (soul.tier >= 3 || soul.sparesCount >= 3) &&
    soul.armorId !== 'crimson_mantle'
  ) {
    soul.armorId = 'crimson_mantle';
    state.pendingEvents.push({
      type: 'whisper',
      text: 'Un Manto de Resonancia envuelve tus hombros con calor invencible.',
      tone: 'pacifist',
    });
  }
}

export function syncSoulTier(state: WorldState): void {
  const soul = state.soul;
  const computedTier = computeTierForPower(soul.power);
  if (computedTier > soul.tier) {
    const gained = computedTier - soul.tier;
    soul.tier = computedTier;
    soul.layers = Math.min(7, 1 + soul.tier);
    soul.maxHp += gained * 8;
    soul.hp = Math.min(soul.maxHp, soul.hp + gained * 14);
    soul.recentSurgeTimer = Math.max(soul.recentSurgeTimer, 2.6);

    const cdScale = Math.max(0.45, 1 - (soul.tier - 1) * 0.08);
    soul.maxCooldowns = {
      pulse: Number((SOUL_ABILITY_BASE_COOLDOWNS.pulse * cdScale).toFixed(2)),
      domain: Number((SOUL_ABILITY_BASE_COOLDOWNS.domain * cdScale).toFixed(2)),
      awakening: Number((SOUL_ABILITY_BASE_COOLDOWNS.awakening * cdScale).toFixed(2)),
    };

    maybeManifestRouteGear(state);

    state.pendingEvents.push({
      type: 'tier_up',
      tier: soul.tier,
      route: soul.route,
    });
  } else {
    soul.layers = Math.min(7, 1 + soul.tier);
    maybeManifestRouteGear(state);
  }
}

export function applyUnitDeath(state: WorldState, unit: UnitState, byPlayer: boolean): void {
  if (!unit.alive) return;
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
    state.flags.ruinsPopulationRemaining = Math.max(0, state.flags.ruinsPopulationRemaining - 1);
  }

  if (byPlayer) {
    if (unit.kind !== 'flowey_sprout') {
      state.soul.killsCount += 1;
      const expGain = unit.isBoss ? 70 : 18;
      const goldGain = unit.isBoss ? 40 : 12;
      state.soul.exp += expGain;
      state.soul.gold += goldGain;
      state.soul.power += SOUL_KILL_BONUS_POWER;
      updateLvFromExp(state.soul);
      applyRouteShift(state.soul, unit.faction === 'infected' ? -10 : -22);
    } else {
      state.soul.gold += 8;
      state.soul.power += 14;
    }

    if (unit.isBoss && unit.encounterId) {
      if (!state.flags.bossesDefeated.includes(unit.encounterId)) {
        state.flags.bossesDefeated.push(unit.encounterId);
      }
      if (unit.encounterId === 'dummy_amalgam') state.flags.dummyOutcome = 'killed';
      if (unit.encounterId === 'napstablook') state.flags.napstablookOutcome = 'killed';
      if (unit.encounterId === 'spider_envoy') state.flags.spiderOutcome = 'killed';
      if (unit.encounterId === 'toriel') state.flags.torielOutcome = 'killed';
      if (unit.encounterId === 'flowey_root') state.flags.floweyOutcome = 'killed';
    }

    syncSoulTier(state);
  }
}

function stepActiveDomain(state: WorldState, dt: number): void {
  const soul = state.soul;
  if (soul.activeDomainTimer <= 0 || !soul.activeDomainPos) {
    soul.activeDomainTimer = 0;
    soul.activeDomainPos = null;
    return;
  }

  soul.activeDomainTimer = Math.max(0, soul.activeDomainTimer - dt);
  const pos = soul.activeDomainPos;
  const radius = 8.5 + soul.tier * 0.9;
  const r2 = radius * radius;
  const ch = state.chambers[getChamberAt(pos.x, pos.z)];
  const atk = getEffectiveAtk(soul);

  if (soul.activeDomainType === 'pacifist') {
    if (ch && ch.infection > 0) {
      ch.infection = Math.max(0, ch.infection - (6.5 + soul.tier * 1.5) * dt);
    }
    for (const unit of state.units) {
      if (!unit.alive) continue;
      const dx = unit.pos.x - pos.x;
      const dz = unit.pos.z - pos.z;
      if (dx * dx + dz * dz > r2) continue;

      if (unit.faction === 'ally' || unit.faction === 'civilian' || unit.faction === 'boss_neutral') {
        unit.hp = Math.min(unit.maxHp, unit.hp + (10 + soul.tier * 2.5) * dt);
        unit.determinationLoad = Math.max(0, unit.determinationLoad - 36 * dt);
        unit.purifyFlash = Math.max(unit.purifyFlash, 0.25);
      } else if (unit.faction === 'infected' && !unit.isBoss && unit.kind !== 'flowey_sprout') {
        unit.hp = Math.max(1, unit.hp - (10 + atk * 0.28) * dt);
        if (unit.hp <= unit.maxHp * 0.35) {
          restoreAmalgamUnit(state, unit);
        }
      }
    }
  } else if (soul.activeDomainType === 'neutral') {
    if (ch && ch.infection > 0) {
      ch.infection = Math.max(0, ch.infection - (3.8 + soul.tier) * dt);
    }
    for (const unit of state.units) {
      if (!unit.alive) continue;
      const dx = unit.pos.x - pos.x;
      const dz = unit.pos.z - pos.z;
      if (dx * dx + dz * dz > r2) continue;

      if (unit.faction === 'ally' || unit.faction === 'civilian') {
        unit.hp = Math.min(unit.maxHp, unit.hp + (5 + soul.tier) * dt);
        unit.determinationLoad = Math.max(0, unit.determinationLoad - 22 * dt);
      } else if (unit.faction === 'infected') {
        unit.hp -= (12 + atk * 0.32) * dt;
        unit.hitFlash = Math.max(unit.hitFlash, 0.15);
        if (unit.hp <= 0) {
          applyUnitDeath(state, unit, true);
        }
      }
    }
  } else {
    // Genocide: Devorar Determinación
    if (ch && ch.infection > 0) {
      const drained = Math.min(ch.infection, (6 + soul.tier * 1.4) * dt);
      ch.infection -= drained;
      soul.power += drained * 0.9;
    }
    for (const unit of state.units) {
      if (!unit.alive || unit.faction !== 'infected') continue;
      const dx = unit.pos.x - pos.x;
      const dz = unit.pos.z - pos.z;
      if (dx * dx + dz * dz > r2) continue;

      const drainDmg = (20 + atk * 0.6) * dt;
      unit.hp -= drainDmg;
      unit.hitFlash = Math.max(unit.hitFlash, 0.2);
      soul.hp = Math.min(soul.maxHp, soul.hp + 2.5 * dt);
      soul.power += 1.4 * dt;
      if (unit.hp <= 0) {
        applyUnitDeath(state, unit, true);
      }
    }
  }

  if (soul.activeDomainTimer <= 0) {
    soul.activeDomainPos = null;
  }
}

function stepAwakeningAura(state: WorldState, dt: number): void {
  const soul = state.soul;
  if (soul.awakeningTimer <= 0) return;

  soul.awakeningTimer = Math.max(0, soul.awakeningTimer - dt);
  const pos = state.frisk.pos;
  const radius = 8.0 + soul.tier * 1.0;
  const r2 = radius * radius;
  const atk = getEffectiveAtk(soul);
  const ch = state.chambers[state.frisk.currentChamber];

  if (soul.route === 'pacifist') {
    if (ch && ch.infection > 0) {
      ch.infection = Math.max(0, ch.infection - (8 + soul.tier * 2) * dt);
    }
    for (const unit of state.units) {
      if (!unit.alive) continue;
      const dx = unit.pos.x - pos.x;
      const dz = unit.pos.z - pos.z;
      if (dx * dx + dz * dz > r2) continue;

      if (unit.faction === 'ally' || unit.faction === 'civilian' || unit.faction === 'boss_neutral') {
        unit.hp = Math.min(unit.maxHp, unit.hp + (16 + soul.tier * 3) * dt);
        unit.determinationLoad = 0;
        unit.purifyFlash = Math.max(unit.purifyFlash, 0.3);
      } else if (unit.faction === 'infected' && !unit.isBoss && unit.kind !== 'flowey_sprout') {
        unit.hp = Math.max(1, unit.hp - (16 + atk * 0.4) * dt);
        if (unit.hp <= unit.maxHp * 0.5) {
          restoreAmalgamUnit(state, unit);
        }
      }
    }
  } else {
    const mult = soul.route === 'genocide' ? 0.72 : 0.45;
    for (const unit of state.units) {
      if (!unit.alive || unit.faction !== 'infected') continue;
      const dx = unit.pos.x - pos.x;
      const dz = unit.pos.z - pos.z;
      if (dx * dx + dz * dz > r2) continue;

      unit.hp -= (18 + atk * mult) * dt;
      unit.hitFlash = Math.max(unit.hitFlash, 0.2);
      if (unit.hp <= 0) {
        applyUnitDeath(state, unit, true);
      }
    }
    if (ch && ch.hiveAlive && ch.hivePos) {
      const dx = ch.hivePos.x - pos.x;
      const dz = ch.hivePos.z - pos.z;
      if (dx * dx + dz * dz <= (radius + 2.5) * (radius + 2.5)) {
        damageHive(state, ch.id, (16 + atk * 0.35) * dt, false);
      }
    }
  }
}

/**
 * Advances continuous Soul power, 60-second permanent Surges, tier ascension,
 * layer growth (2..7), cooldowns, passive OP HP regen, domain, and awakening aura.
 */
export function stepSoulProgression(state: WorldState, dt: number): void {
  const clampedDt = Math.max(0, dt);
  if (clampedDt === 0) return;

  const soul = state.soul;

  // Passive power growth every second
  soul.power += SOUL_PASSIVE_POWER_PER_SEC * clampedDt;

  // Cooldowns & surge timers
  soul.cooldowns.pulse = Math.max(0, soul.cooldowns.pulse - clampedDt);
  soul.cooldowns.domain = Math.max(0, soul.cooldowns.domain - clampedDt);
  soul.cooldowns.awakening = Math.max(0, soul.cooldowns.awakening - clampedDt);
  soul.dashCooldown = Math.max(0, soul.dashCooldown - clampedDt);
  soul.recentSurgeTimer = Math.max(0, soul.recentSurgeTimer - clampedDt);
  state.frisk.attackAnimTimer = Math.max(0, state.frisk.attackAnimTimer - clampedDt);

  // Passive OP HP & Hope regeneration
  const hpRegenRate = 1.6 + soul.tier * 0.75 + (soul.awakeningTimer > 0 ? 4.5 : 0);
  soul.hp = Math.min(soul.maxHp, soul.hp + hpRegenRate * clampedDt);
  soul.hope = Math.min(999, soul.hope + (0.75 + soul.tier * 0.2) * clampedDt);

  // Minute Surge tracking (every full 60s)
  soul.minuteProgress += clampedDt / SOUL_MINUTE_INTERVAL;
  while (soul.minuteProgress >= 1) {
    soul.minuteProgress -= 1;
    soul.minuteTicks += 1;
    soul.power += SOUL_MINUTE_BONUS_POWER;

    const hpGain = 6 + Math.min(14, soul.minuteTicks * 2);
    soul.maxHp += hpGain;
    soul.hp = Math.min(soul.maxHp, soul.hp + hpGain + Math.round(soul.maxHp * 0.35));
    soul.hope = Math.min(999, soul.hope + 14);
    soul.recentSurgeTimer = 3.2;

    syncSoulTier(state);

    state.pendingEvents.push({
      type: 'minute_surge',
      minute: soul.minuteTicks,
      tier: soul.tier,
    });
  }

  // Tick active domain & awakening aura
  stepActiveDomain(state, clampedDt);
  stepAwakeningAura(state, clampedDt);

  // Ensure tier & layers stay synced with any power gained this tick
  syncSoulTier(state);
}

/**
 * Grants massive permanent Soul ascension rewards after a classic Undertale battle.
 */
export function grantSoulBattleOutcome(
  state: WorldState,
  outcome: 'spare' | 'kill' | 'flee',
  expGain: number,
  goldGain: number,
  isBoss: boolean
): void {
  const soul = state.soul;

  if (outcome === 'flee') {
    soul.power += 18;
    syncSoulTier(state);
    return;
  }

  soul.battlesCompleted += 1;
  soul.gold += Math.max(0, goldGain);
  soul.recentSurgeTimer = Math.max(soul.recentSurgeTimer, 2.4);

  if (outcome === 'spare') {
    soul.sparesCount += 1;
    soul.purificationsCount += isBoss ? 2 : 1;
    soul.power += SOUL_BATTLE_BONUS_POWER + (isBoss ? 85 : 0) + SOUL_PURIFY_BONUS_POWER;
    soul.hope = Math.min(999, soul.hope + (isBoss ? 36 : 16));
    soul.hp = Math.min(soul.maxHp, soul.hp + Math.round(soul.maxHp * 0.4));
    applyRouteShift(soul, isBoss ? 24 : 12);
  } else {
    soul.killsCount += 1;
    soul.exp += Math.max(0, expGain);
    soul.power += SOUL_BATTLE_BONUS_POWER + (isBoss ? 105 : 0) + SOUL_KILL_BONUS_POWER;
    soul.hope = Math.min(999, soul.hope + (isBoss ? 20 : 10));
    updateLvFromExp(soul);
    applyRouteShift(soul, isBoss ? -32 : -15);
  }

  syncSoulTier(state);
}

function clampTargetWithinRange(origin: Vec2, target: Vec2, maxDist: number): Vec2 {
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= maxDist || dist === 0) return target;
  return {
    x: origin.x + (dx / dist) * maxDist,
    z: origin.z + (dz / dist) * maxDist,
  };
}

/**
 * Casts one of Frisk's 3 route-adaptive OP Alma de las Almas abilities in the 3D Ruins.
 */
export function castSoulAbility(
  state: WorldState,
  ability: SoulAbilityId,
  targetPos?: Vec2
): boolean {
  const soul = state.soul;
  if (soul.cooldowns[ability] > 0) return false;

  soul.cooldowns[ability] = soul.maxCooldowns[ability];
  state.frisk.attackAnimTimer = 0.42;

  const origin2D: Vec2 = { x: state.frisk.pos.x, z: state.frisk.pos.z };
  if (targetPos) {
    const dx = targetPos.x - origin2D.x;
    const dz = targetPos.z - origin2D.z;
    if (dx * dx + dz * dz > 0.04) {
      state.frisk.facing = Math.atan2(dx, dz);
    }
  }

  const atk = getEffectiveAtk(soul);
  const route = soul.route;

  if (ability === 'pulse') {
    const radius = 7.6 + soul.tier * 1.1;
    const r2 = radius * radius;

    if (route === 'pacifist') {
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: { ...state.frisk.pos },
        radius,
        route,
        tier: soul.tier,
      });
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: { ...state.frisk.pos },
        radius,
      });
      state.beacons.push({
        pos: { ...origin2D },
        kind: 'purify',
        timer: 1.4,
        maxTimer: 1.4,
      });

      purifyArea(state, origin2D, radius, 44 + soul.tier * 10);

      for (const unit of state.units) {
        if (!unit.alive || unit.faction !== 'infected') continue;
        const dx = unit.pos.x - origin2D.x;
        const dz = unit.pos.z - origin2D.z;
        if (dx * dx + dz * dz > r2) continue;

        const dmg = Math.round(atk * 1.15);
        if (unit.kind === 'flowey_sprout') {
          unit.hp -= dmg;
          unit.hitFlash = 0.4;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.3, z: unit.pos.z },
            value: dmg,
            color: '#ffd27d',
          });
          if (unit.hp <= 0) applyUnitDeath(state, unit, true);
        } else if (!unit.isBoss) {
          unit.hp = Math.max(1, unit.hp - dmg);
          unit.purifyFlash = 0.9;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.3, z: unit.pos.z },
            value: dmg,
            color: '#ff9eb5',
          });
          if (unit.hp <= unit.maxHp * 0.5) {
            restoreAmalgamUnit(state, unit);
          }
        } else {
          unit.hp = Math.max(1, unit.hp - Math.round(dmg * 0.85));
          unit.purifyFlash = 0.8;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.6, z: unit.pos.z },
            value: Math.round(dmg * 0.85),
            color: '#ffd27d',
          });
        }
      }

      // Purify nearby hives
      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= radius + 2.8) {
          damageHive(state, ch.id, Math.round(atk * 1.25), true);
        }
      }

      applyRouteShift(soul, 3);
    } else if (route === 'genocide') {
      const slashRadius = radius + 1.6;
      const sr2 = slashRadius * slashRadius;
      state.pendingEvents.push({
        type: 'crimson_slash',
        pos: { ...state.frisk.pos },
        facing: state.frisk.facing,
        radius: slashRadius,
        tier: soul.tier,
      });
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: { ...state.frisk.pos },
        radius: slashRadius * 0.85,
        route,
        tier: soul.tier,
      });
      state.beacons.push({
        pos: { ...origin2D },
        kind: 'slash',
        timer: 1.0,
        maxTimer: 1.0,
      });

      const dmg = Math.round(atk * 2.25);
      for (const unit of state.units) {
        if (!unit.alive) continue;
        const dx = unit.pos.x - origin2D.x;
        const dz = unit.pos.z - origin2D.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > sr2) continue;

        const isHostile = unit.faction === 'infected';
        const isCloseNonBossMonster =
          !unit.isBoss && (unit.faction === 'ally' || unit.faction === 'civilian') && d2 <= 4.6 * 4.6;

        if (isHostile || isCloseNonBossMonster) {
          unit.hp -= dmg;
          unit.hitFlash = 0.55;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.4, z: unit.pos.z },
            value: dmg,
            color: '#ff1e3c',
          });
          if (unit.hp <= 0) {
            applyUnitDeath(state, unit, true);
          }
        }
      }

      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= slashRadius + 2.8) {
          damageHive(state, ch.id, Math.round(atk * 2.0), false);
        }
      }

      applyRouteShift(soul, -4);
    } else {
      // Neutral: Pulso Carmesí
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: { ...state.frisk.pos },
        radius,
        route,
        tier: soul.tier,
      });
      state.pendingEvents.push({
        type: 'crimson_slash',
        pos: { ...state.frisk.pos },
        facing: state.frisk.facing,
        radius: radius * 0.85,
        tier: soul.tier,
      });

      const ch = state.chambers[state.frisk.currentChamber];
      if (ch && ch.infection > 0) {
        ch.infection = Math.max(0, ch.infection - (11 + soul.tier * 2));
      }

      const dmg = Math.round(atk * 1.5);
      for (const unit of state.units) {
        if (!unit.alive) continue;
        const dx = unit.pos.x - origin2D.x;
        const dz = unit.pos.z - origin2D.z;
        if (dx * dx + dz * dz > r2) continue;

        if (unit.faction === 'ally' || unit.faction === 'civilian') {
          unit.hp = Math.min(unit.maxHp, unit.hp + 10 + soul.tier * 3);
          unit.determinationLoad = Math.max(0, unit.determinationLoad - 35);
          unit.purifyFlash = 0.5;
        } else if (unit.faction === 'infected') {
          unit.hp -= dmg;
          unit.hitFlash = 0.45;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.3, z: unit.pos.z },
            value: dmg,
            color: '#ff3b5c',
          });
          if (unit.hp <= 0) {
            applyUnitDeath(state, unit, true);
          }
        }
      }

      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= radius + 2.8) {
          damageHive(state, ch.id, Math.round(atk * 1.45), false);
        }
      }
    }
  } else if (ability === 'domain') {
    const castPos = targetPos ? clampTargetWithinRange(origin2D, targetPos, 14) : { ...origin2D };
    const radius = 8.5 + soul.tier * 0.9;
    const castY = getGroundElevation(castPos.x, castPos.z, state.corridors);

    soul.activeDomainTimer = 7.0 + Math.min(5, soul.tier * 0.6);
    soul.activeDomainPos = castPos;
    soul.activeDomainType = route;

    state.pendingEvents.push({
      type: 'domain_cast',
      pos: { x: castPos.x, y: castY, z: castPos.z },
      route,
      radius,
    });

    if (route === 'pacifist') {
      purifyArea(state, castPos, radius, 48 + soul.tier * 8);
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: { x: castPos.x, y: castY + 0.4, z: castPos.z },
        radius,
      });
      applyRouteShift(soul, 5);
    } else if (route === 'genocide') {
      const dmg = Math.round(atk * 1.35);
      let drainedCount = 0;
      for (const unit of state.units) {
        if (!unit.alive || unit.faction !== 'infected') continue;
        const dist = Math.hypot(unit.pos.x - castPos.x, unit.pos.z - castPos.z);
        if (dist <= radius) {
          unit.hp -= dmg;
          unit.hitFlash = 0.45;
          drainedCount += 1;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.3, z: unit.pos.z },
            value: dmg,
            color: '#c91839',
          });
          if (unit.hp <= 0) applyUnitDeath(state, unit, true);
        }
      }
      soul.power += 18 + drainedCount * 6;
      soul.hp = Math.min(soul.maxHp, soul.hp + 8 + drainedCount * 4);
      applyRouteShift(soul, -4);
    } else {
      // Neutral containment burst
      const dmg = Math.round(atk * 0.95);
      for (const unit of state.units) {
        if (!unit.alive) continue;
        const dist = Math.hypot(unit.pos.x - castPos.x, unit.pos.z - castPos.z);
        if (dist > radius) continue;
        if (unit.faction === 'ally' || unit.faction === 'civilian') {
          unit.determinationLoad = Math.max(0, unit.determinationLoad - 40);
          unit.hp = Math.min(unit.maxHp, unit.hp + 12);
        } else if (unit.faction === 'infected') {
          unit.hp -= dmg;
          unit.hitFlash = 0.4;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.3, z: unit.pos.z },
            value: dmg,
            color: '#ff5c77',
          });
          if (unit.hp <= 0) applyUnitDeath(state, unit, true);
        }
      }
    }
  } else if (ability === 'awakening') {
    const radius = 12.0 + soul.tier * 1.5;
    soul.awakeningTimer = 8.5 + Math.min(6, soul.tier * 0.7);
    soul.recentSurgeTimer = Math.max(soul.recentSurgeTimer, 3.0);
    soul.power += 26 + soul.tier * 6;
    soul.hp = Math.min(soul.maxHp, soul.hp + Math.round(soul.maxHp * 0.45));

    state.pendingEvents.push({
      type: 'awakening_cast',
      pos: { ...state.frisk.pos },
      route,
      tier: soul.tier,
    });
    state.pendingEvents.push({
      type: 'soul_pulse',
      pos: { ...state.frisk.pos },
      radius,
      route,
      tier: soul.tier,
    });

    if (route === 'pacifist') {
      purifyArea(state, origin2D, radius, 85 + soul.tier * 14);
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: { ...state.frisk.pos },
        radius,
      });
      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= radius + 3.0) {
          damageHive(state, ch.id, Math.round(atk * 2.4), true);
        }
      }
      applyRouteShift(soul, 8);
    } else if (route === 'genocide') {
      const dmg = Math.round(atk * 3.4);
      state.pendingEvents.push({
        type: 'crimson_slash',
        pos: { ...state.frisk.pos },
        facing: state.frisk.facing,
        radius,
        tier: soul.tier,
      });
      for (const unit of state.units) {
        if (!unit.alive || unit.faction !== 'infected') continue;
        const dist = Math.hypot(unit.pos.x - origin2D.x, unit.pos.z - origin2D.z);
        if (dist <= radius) {
          unit.hp -= dmg;
          unit.hitFlash = 0.65;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.5, z: unit.pos.z },
            value: dmg,
            color: '#ff0033',
          });
          if (unit.hp <= 0) applyUnitDeath(state, unit, true);
        }
      }
      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= radius + 3.0) {
          damageHive(state, ch.id, Math.round(atk * 3.0), false);
        }
      }
      const curCh = state.chambers[state.frisk.currentChamber];
      if (curCh && curCh.infection > 0) {
        const harvested = Math.min(curCh.infection, 32);
        curCh.infection -= harvested;
        soul.power += harvested * 1.1;
      }
      applyRouteShift(soul, -8);
    } else {
      // Neutral: Juicio de Equilibrio
      const dmg = Math.round(atk * 2.25);
      purifyArea(state, origin2D, radius * 0.7, 36 + soul.tier * 6);
      for (const unit of state.units) {
        if (!unit.alive || unit.faction !== 'infected') continue;
        const dist = Math.hypot(unit.pos.x - origin2D.x, unit.pos.z - origin2D.z);
        if (dist <= radius) {
          unit.hp -= dmg;
          unit.hitFlash = 0.55;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.5, z: unit.pos.z },
            value: dmg,
            color: '#ff2442',
          });
          if (unit.hp <= 0) applyUnitDeath(state, unit, true);
        }
      }
      for (const ch of Object.values(state.chambers)) {
        if (!ch.hiveAlive || !ch.hivePos) continue;
        const dist = Math.hypot(ch.hivePos.x - origin2D.x, ch.hivePos.z - origin2D.z);
        if (dist <= radius + 3.0) {
          damageHive(state, ch.id, Math.round(atk * 2.1), false);
        }
      }
    }
  }

  syncSoulTier(state);
  return true;
}

/**
 * Triggers Frisk's responsive crimson-soul dash with brief invulnerability frames.
 */
export function triggerFriskDash(state: WorldState, dir: Vec2): boolean {
  if (state.soul.dashCooldown > 0) return false;

  const len = Math.hypot(dir.x, dir.z);
  const normDir: Vec2 =
    len > 0.001
      ? { x: dir.x / len, z: dir.z / len }
      : { x: Math.sin(state.frisk.facing), z: Math.cos(state.frisk.facing) };

  state.frisk.dashDir = normDir;
  state.frisk.dashingTimer = FRISK_DASH_DURATION;
  state.frisk.invulnTimer = Math.max(state.frisk.invulnTimer, FRISK_DASH_DURATION + 0.14);
  state.frisk.facing = Math.atan2(normDir.x, normDir.z);
  state.soul.dashCooldown = Math.max(0.72, FRISK_DASH_COOLDOWN - (state.soul.tier - 1) * 0.08);

  state.pendingEvents.push({
    type: 'soul_pulse',
    pos: { ...state.frisk.pos },
    radius: 2.6,
    route: state.soul.route,
    tier: state.soul.tier,
  });

  return true;
}

/**
 * Fast, visceral close-range Soul swipe directly in front of Frisk (0.45s cooldown).
 * - Pacifist / Neutral: cools Determination Load on allies & knocks back / calms infected
 *   without killing (restoring weakened non-boss Amalgamations on Pacifist).
 * - Genocide: delivers a lethal crimson cleave with damage numbers & dust.
 */
export function triggerFriskBasicStrike(state: WorldState): boolean {
  if (state.frisk.attackAnimTimer > 0) return false;

  const soul = state.soul;
  const frisk = state.frisk;
  frisk.attackAnimTimer = 0.45;

  const fwdX = Math.sin(frisk.facing);
  const fwdZ = Math.cos(frisk.facing);
  const range = 4.5 + Math.min(1.8, (soul.tier - 1) * 0.25);
  const r2 = range * range;
  const atk = getEffectiveAtk(soul);
  const route = soul.route;

  const isInFrontArc = (tx: number, tz: number): { inArc: boolean; dist: number; nx: number; nz: number } => {
    const dx = tx - frisk.pos.x;
    const dz = tz - frisk.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > r2) return { inArc: false, dist: Math.sqrt(d2), nx: fwdX, nz: fwdZ };
    const dist = Math.sqrt(d2);
    if (dist < 1.45) {
      const nx = dist > 0.001 ? dx / dist : fwdX;
      const nz = dist > 0.001 ? dz / dist : fwdZ;
      return { inArc: true, dist, nx, nz };
    }
    const nx = dx / dist;
    const nz = dz / dist;
    const dot = nx * fwdX + nz * fwdZ;
    return { inArc: dot >= 0.15, dist, nx, nz };
  };

  const applySafeKnockback = (unit: UnitState, nx: number, nz: number, pushDist: number): void => {
    if (unit.speed <= 0) return;
    const desired = { x: unit.pos.x + nx * pushDist, z: unit.pos.z + nz * pushDist };
    const safe = resolveWalkableMove(
      { x: unit.pos.x, z: unit.pos.z },
      desired,
      state.corridors,
      Math.max(0.65, unit.radius * 0.85)
    );
    unit.pos.x = safe.x;
    unit.pos.z = safe.z;
    unit.pos.y = getGroundElevation(safe.x, safe.z, state.corridors);
    unit.chamberId = getChamberAt(safe.x, safe.z);
  };

  if (route === 'genocide') {
    state.pendingEvents.push({
      type: 'crimson_slash',
      pos: { ...frisk.pos },
      facing: frisk.facing,
      radius: range * 1.05,
      tier: soul.tier,
    });

    const cleaveDmg = Math.round(atk * 1.35);
    for (const unit of state.units) {
      if (!unit.alive) continue;
      const hit = isInFrontArc(unit.pos.x, unit.pos.z);
      if (!hit.inArc) continue;

      const isValidTarget =
        unit.faction === 'infected' ||
        (!unit.isBoss && (unit.faction === 'ally' || unit.faction === 'civilian'));
      if (!isValidTarget) continue;

      unit.hp -= cleaveDmg;
      unit.hitFlash = 0.5;
      applySafeKnockback(unit, hit.nx, hit.nz, 1.15);
      state.pendingEvents.push({
        type: 'damage_number',
        pos: { x: unit.pos.x, y: unit.pos.y + 1.35, z: unit.pos.z },
        value: cleaveDmg,
        color: '#ff0033',
      });
      if (unit.hp <= 0) {
        applyUnitDeath(state, unit, true);
      }
    }

    for (const ch of Object.values(state.chambers)) {
      if (!ch.hiveAlive || !ch.hivePos) continue;
      const hit = isInFrontArc(ch.hivePos.x, ch.hivePos.z);
      if (hit.inArc || hit.dist <= range + 1.4) {
        damageHive(state, ch.id, Math.round(atk * 1.2), false);
      }
    }
  } else {
    // Pacifist / Neutral: protective calming arc — cools Determination Load & knocks back/calms infected without killing
    if (route === 'pacifist') {
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: {
          x: frisk.pos.x + fwdX * 1.4,
          y: frisk.pos.y + 0.6,
          z: frisk.pos.z + fwdZ * 1.4,
        },
        radius: range * 0.72,
      });
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: { ...frisk.pos },
        radius: range * 0.68,
        route,
        tier: soul.tier,
      });
    } else {
      state.pendingEvents.push({
        type: 'crimson_slash',
        pos: { ...frisk.pos },
        facing: frisk.facing,
        radius: range * 0.88,
        tier: soul.tier,
      });
    }

    const calmDmg = Math.max(8, Math.round(atk * (route === 'pacifist' ? 0.55 : 0.7)));
    let struckAny = false;

    for (const unit of state.units) {
      if (!unit.alive) continue;
      const hit = isInFrontArc(unit.pos.x, unit.pos.z);
      if (!hit.inArc) continue;

      if (unit.faction === 'ally' || unit.faction === 'civilian' || unit.faction === 'boss_neutral') {
        unit.determinationLoad = Math.max(0, unit.determinationLoad - (route === 'pacifist' ? 30 : 20));
        unit.hp = Math.min(unit.maxHp, unit.hp + (route === 'pacifist' ? 6 : 3));
        unit.purifyFlash = 0.55;
        struckAny = true;
      } else if (unit.faction === 'infected') {
        struckAny = true;
        applySafeKnockback(unit, hit.nx, hit.nz, 1.65);
        unit.hp = Math.max(1, unit.hp - calmDmg);
        unit.purifyFlash = 0.7;
        unit.hitFlash = 0.22;
        unit.attackCooldown = Math.max(unit.attackCooldown, 0.75);

        if (
          route === 'pacifist' &&
          !unit.isBoss &&
          unit.kind !== 'flowey_sprout' &&
          unit.hp <= Math.max(2, Math.round(unit.maxHp * 0.3))
        ) {
          restoreAmalgamUnit(state, unit);
        } else {
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: unit.pos.x, y: unit.pos.y + 1.35, z: unit.pos.z },
            value: route === 'pacifist' ? 'CALMA' : calmDmg,
            color: route === 'pacifist' ? '#ffd27d' : '#ff7b93',
          });
        }
      }
    }

    const curCh = state.chambers[frisk.currentChamber];
    if (curCh && curCh.infection > 0) {
      curCh.infection = Math.max(0, curCh.infection - (route === 'pacifist' ? 3.5 : 1.5));
    }

    for (const ch of Object.values(state.chambers)) {
      if (!ch.hiveAlive || !ch.hivePos) continue;
      const hit = isInFrontArc(ch.hivePos.x, ch.hivePos.z);
      if (hit.inArc || hit.dist <= range + 1.4) {
        damageHive(state, ch.id, Math.round(atk * 0.65), route === 'pacifist');
        struckAny = true;
      }
    }

    if (struckAny && route === 'pacifist') {
      soul.power += 3;
    }
  }

  syncSoulTier(state);
  return true;
}
