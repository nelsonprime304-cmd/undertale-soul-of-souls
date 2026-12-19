import { describe, expect, it } from 'vitest';
import {
  SOUL_BATTLE_BONUS_POWER,
  SOUL_MINUTE_BONUS_POWER,
  SOUL_MINUTE_INTERVAL,
  SOUL_PASSIVE_POWER_PER_SEC,
} from '../src/core/constants.ts';
import {
  applyRouteShift,
  castSoulAbility,
  createInitialSoul,
  getEffectiveAtk,
  getEffectiveDef,
  getSoulAbilityMeta,
  getSoulMultiplier,
  grantSoulBattleOutcome,
  stepSoulProgression,
  triggerFriskBasicStrike,
  triggerFriskDash,
} from '../src/sim/soulEngine.ts';
import { createWorldState } from '../src/sim/worldSimulation.ts';

describe('soulEngine — Alma de las Almas', () => {
  it('initializes Frisk noticeably OP with layered crimson Soul state', () => {
    const soul = createInitialSoul();
    expect(soul.tier).toBe(1);
    expect(soul.lv).toBe(1);
    expect(soul.hp).toBe(36);
    expect(soul.maxHp).toBe(36);
    expect(soul.gold).toBe(25);
    expect(soul.hope).toBe(45);
    expect(soul.layers).toBe(2);
    expect(soul.route).toBe('neutral');
    expect(soul.routeAffinity).toBe(0);
    expect(soul.baseAtk).toBe(12);
    expect(soul.baseDef).toBe(10);
    expect(getSoulMultiplier(soul)).toBeGreaterThan(1.2);
    expect(getEffectiveAtk(soul)).toBeGreaterThan(20);
    expect(getEffectiveDef(soul)).toBeGreaterThan(15);
  });

  it('triggers permanent minute surges every 60s, scales tier & layers (2..7), and emits events', () => {
    const state = createWorldState(101);
    state.soul.hp = 15;
    const initialMaxHp = state.soul.maxHp;
    const initialMult = getSoulMultiplier(state.soul);

    // Advance 60 seconds in 1s increments
    for (let i = 0; i < SOUL_MINUTE_INTERVAL; i++) {
      stepSoulProgression(state, 1);
    }

    expect(state.soul.minuteTicks).toBe(1);
    expect(state.soul.power).toBeGreaterThanOrEqual(
      SOUL_MINUTE_INTERVAL * SOUL_PASSIVE_POWER_PER_SEC + SOUL_MINUTE_BONUS_POWER - 0.1
    );
    expect(state.soul.tier).toBeGreaterThanOrEqual(2);
    expect(state.soul.layers).toBeGreaterThanOrEqual(3);
    expect(state.soul.maxHp).toBeGreaterThan(initialMaxHp);
    expect(state.soul.hp).toBeGreaterThan(15);
    expect(state.soul.recentSurgeTimer).toBeGreaterThan(0);
    expect(getSoulMultiplier(state.soul)).toBeGreaterThan(initialMult);

    const hasMinuteSurge = state.pendingEvents.some((e) => e.type === 'minute_surge' && e.minute === 1);
    const hasTierUp = state.pendingEvents.some((e) => e.type === 'tier_up' && e.tier >= 2);
    expect(hasMinuteSurge).toBe(true);
    expect(hasTierUp).toBe(true);

    // Push through many minutes to verify layers cap cleanly at 7 while tier keeps growing
    for (let m = 0; m < 15; m++) {
      stepSoulProgression(state, 60);
    }
    expect(state.soul.tier).toBeGreaterThanOrEqual(7);
    expect(state.soul.layers).toBe(7);
  });

  it('enforces exact route transition rules (Pacifist / Neutral / Genocide)', () => {
    const soul = createInitialSoul();
    expect(soul.route).toBe('neutral');

    // Pacifist via affinity >= 18 with 0 kills
    applyRouteShift(soul, 20);
    expect(soul.route).toBe('pacifist');

    // Even a single kill immediately locks out Pacifist!
    soul.killsCount = 1;
    applyRouteShift(soul, 50);
    expect(soul.routeAffinity).toBe(70);
    expect(soul.route).toBe('neutral');

    // Reaching 3 kills triggers Genocide regardless of positive affinity
    soul.killsCount = 3;
    applyRouteShift(soul, 0);
    expect(soul.route).toBe('genocide');

    // Clamping affinity to [-100, 100]
    applyRouteShift(soul, -500);
    expect(soul.routeAffinity).toBe(-100);
    applyRouteShift(soul, 500);
    expect(soul.routeAffinity).toBe(100);

    // Pure pacifist via sparesCount >= 1
    const soul2 = createInitialSoul();
    soul2.sparesCount = 1;
    applyRouteShift(soul2, 0);
    expect(soul2.route).toBe('pacifist');

    // Genocide via affinity <= -28 even with 0 kills
    const soul3 = createInitialSoul();
    applyRouteShift(soul3, -30);
    expect(soul3.route).toBe('genocide');
  });

  it('returns route-adaptive Spanish ability names and colors', () => {
    const soul = createInitialSoul();
    const neutralMeta = getSoulAbilityMeta(soul);
    expect(neutralMeta.pulse.name).toBe('Pulso Carmesí');
    expect(neutralMeta.domain.name).toBe('Barrera de Contención');
    expect(neutralMeta.awakening.name).toBe('Juicio de Equilibrio');

    soul.route = 'pacifist';
    const pacMeta = getSoulAbilityMeta(soul);
    expect(pacMeta.pulse.name).toBe('Pulso de Purificación');
    expect(pacMeta.domain.name).toBe('Cúpula de Empatía');
    expect(pacMeta.awakening.name).toBe('Resonancia de Salvación');

    soul.route = 'genocide';
    const genMeta = getSoulAbilityMeta(soul);
    expect(genMeta.pulse.name).toBe('Tajo Carmesí');
    expect(genMeta.domain.name).toBe('Devorar Determinación');
    expect(genMeta.awakening.name).toBe('Aniquilación Carmesí');
  });

  it('scales power/LV after battles and manifests route-aligned legendary gear', () => {
    // Pacifist path -> crimson_mantle
    const pacState = createWorldState(202);
    grantSoulBattleOutcome(pacState, 'spare', 0, 20, true);
    grantSoulBattleOutcome(pacState, 'spare', 0, 20, true);
    grantSoulBattleOutcome(pacState, 'spare', 0, 20, true);
    expect(pacState.soul.battlesCompleted).toBe(3);
    expect(pacState.soul.power).toBeGreaterThanOrEqual(SOUL_BATTLE_BONUS_POWER * 3);
    expect(pacState.soul.route).toBe('pacifist');
    expect(pacState.soul.tier).toBeGreaterThanOrEqual(3);
    expect(pacState.soul.armorId).toBe('crimson_mantle');

    // Genocide path -> LV growth + crimson_edge
    const genState = createWorldState(203);
    const atkBefore = getEffectiveAtk(genState.soul);
    grantSoulBattleOutcome(genState, 'kill', 60, 25, true);
    grantSoulBattleOutcome(genState, 'kill', 120, 35, true);
    grantSoulBattleOutcome(genState, 'kill', 180, 50, true);
    expect(genState.soul.route).toBe('genocide');
    expect(genState.soul.lv).toBeGreaterThan(1);
    expect(genState.soul.weaponId).toBe('crimson_edge');
    expect(getEffectiveAtk(genState.soul)).toBeGreaterThan(atkBefore * 3);
  });

  it('casts all 3 abilities with genuine combat/hive impact and enforces cooldowns', () => {
    const state = createWorldState(303);
    // Move Frisk right next to the spikes hive & infected enemies
    state.frisk.pos = { x: -34, y: 1.0, z: -12 };
    state.frisk.currentChamber = 'spikes';
    const initialHiveHp = state.chambers.spikes.hiveHp;
    const initialInf = state.chambers.spikes.infection;

    expect(castSoulAbility(state, 'pulse')).toBe(true);
    // Cooldown prevents immediate recast
    expect(castSoulAbility(state, 'pulse')).toBe(false);
    expect(state.chambers.spikes.hiveHp).toBeLessThan(initialHiveHp);
    expect(state.chambers.spikes.infection).toBeLessThan(initialInf);
    expect(state.pendingEvents.some((e) => e.type === 'soul_pulse')).toBe(true);
    expect(state.pendingEvents.some((e) => e.type === 'damage_number')).toBe(true);

    // Domain cast
    expect(castSoulAbility(state, 'domain', { x: -33, z: -11 })).toBe(true);
    expect(state.soul.activeDomainTimer).toBeGreaterThan(0);
    expect(state.soul.activeDomainPos).not.toBeNull();
    expect(state.pendingEvents.some((e) => e.type === 'domain_cast')).toBe(true);

    // Awakening cast
    expect(castSoulAbility(state, 'awakening')).toBe(true);
    expect(state.soul.awakeningTimer).toBeGreaterThan(0);
    expect(state.pendingEvents.some((e) => e.type === 'awakening_cast')).toBe(true);
  });

  it('triggers Frisk dash with invulnerability frames and cooldown', () => {
    const state = createWorldState(404);
    expect(triggerFriskDash(state, { x: 1, z: 0 })).toBe(true);
    expect(state.frisk.dashingTimer).toBeGreaterThan(0);
    expect(state.frisk.invulnTimer).toBeGreaterThan(0);
    expect(state.soul.dashCooldown).toBeGreaterThan(0);
    expect(triggerFriskDash(state, { x: 1, z: 0 })).toBe(false);
  });

  it('executes triggerFriskBasicStrike with 0.45s cooldown, non-lethal calming on Pacifist/Neutral, and lethal cleave on Genocide', () => {
    // Pacifist/Neutral calming swipe: cools ally determinationLoad & knocks back infected without killing
    const pacState = createWorldState(405);
    pacState.soul.route = 'pacifist';
    pacState.frisk.pos = { x: -34, y: 1.0, z: -11 };
    pacState.frisk.currentChamber = 'spikes';
    pacState.frisk.facing = Math.PI / 2; // Facing +X toward (-31.5, -11)

    const amalgam = pacState.units.find((u) => u.id === 'unit_spikes_amalgam_1')!;
    amalgam.pos = { x: -31.8, y: 1.0, z: -11 };
    amalgam.hp = 35;
    const prevX = amalgam.pos.x;

    const ally = pacState.units.find((u) => u.id === 'unit_spikes_moldsmal')!;
    ally.pos = { x: -32.2, y: 1.0, z: -10.4 };
    ally.determinationLoad = 60;

    expect(triggerFriskBasicStrike(pacState)).toBe(true);
    // 0.45s cooldown enforces no immediate double-strike
    expect(triggerFriskBasicStrike(pacState)).toBe(false);
    expect(pacState.frisk.attackAnimTimer).toBeCloseTo(0.45, 2);

    // Ally determination cooled, infected knocked back & never killed on Pacifist
    expect(ally.determinationLoad).toBeLessThan(60);
    expect(amalgam.pos.x).toBeGreaterThan(prevX);
    expect(amalgam.alive).toBe(true);
    expect(pacState.soul.killsCount).toBe(0);

    // Advancing 0.5s clears the 0.45s cooldown
    stepSoulProgression(pacState, 0.5);
    expect(triggerFriskBasicStrike(pacState)).toBe(true);

    // Genocide crimson cleave: lethal with damage numbers & dust (unit_death)
    const genState = createWorldState(406);
    genState.soul.route = 'genocide';
    genState.soul.tier = 4;
    genState.frisk.pos = { x: -34, y: 1.0, z: -11 };
    genState.frisk.currentChamber = 'spikes';
    genState.frisk.facing = Math.PI / 2;

    const target = genState.units.find((u) => u.id === 'unit_spikes_amalgam_1')!;
    target.pos = { x: -32.0, y: 1.0, z: -11 };
    target.hp = 40;

    expect(triggerFriskBasicStrike(genState)).toBe(true);
    expect(target.alive).toBe(false);
    expect(genState.soul.killsCount).toBeGreaterThanOrEqual(1);
    expect(genState.pendingEvents.some((e) => e.type === 'crimson_slash')).toBe(true);
    expect(genState.pendingEvents.some((e) => e.type === 'damage_number')).toBe(true);
    expect(genState.pendingEvents.some((e) => e.type === 'unit_death')).toBe(true);
  });
});
