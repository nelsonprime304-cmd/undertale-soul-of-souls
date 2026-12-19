import { describe, expect, it } from 'vitest';
import { SeededRng } from '../src/core/rng.ts';
import { damageHive, purifyArea, stepInfection } from '../src/sim/infection.ts';
import { buildStructureOnPedestal, stepRtsUnitsAndStructures } from '../src/sim/rtsEngine.ts';
import { createWorldState } from '../src/sim/worldSimulation.ts';

describe('infection — Viral Determination & Live Amalgamation', () => {
  it('spreads Viral Determination to adjacent chambers unless blocked by raised spike gates', () => {
    const setupIsolated = (raised: boolean) => {
      const s = createWorldState(501);
      for (const ch of Object.values(s.chambers)) {
        ch.infection = 0;
        ch.hiveAlive = false;
      }
      s.chambers.spikes.infection = 90;
      s.chambers.spikes.hiveAlive = true;
      s.chambers.entrance.infection = 10;
      if (raised) {
        for (const cor of s.corridors) {
          if (cor.hasSpikeGate) cor.spikesRaised = true;
        }
      }
      return s;
    };

    // Run 1: spikes lowered -> infection spreads from spikes to entrance
    const openState = setupIsolated(false);
    const rngOpen = new SeededRng(1);
    for (let i = 0; i < 20; i++) {
      stepInfection(openState, 0.5, rngOpen);
    }
    const openEntranceInf = openState.chambers.entrance.infection;
    expect(openEntranceInf).toBeGreaterThan(15);

    // Run 2: spikes RAISED -> corridor c_entrance_spikes blocks spread from spikes to entrance
    const gatedState = setupIsolated(true);
    const rngGated = new SeededRng(1);
    for (let i = 0; i < 20; i++) {
      stepInfection(gatedState, 0.5, rngGated);
    }
    expect(gatedState.chambers.entrance.infection).toBeLessThan(openEntranceInf);
    expect(gatedState.chambers.entrance.infection).toBeCloseTo(10, 4);
  });

  it('physically blocks and damages infected units attempting to cross raised spike gates', () => {
    const state = createWorldState(502);
    for (const cor of state.corridors) {
      if (cor.hasSpikeGate) cor.spikesRaised = true;
    }

    const amalgam = state.units.find((u) => u.id === 'unit_spikes_amalgam_1')!;
    // Position amalgam just inside the spikes-side entrance to c_entrance_spikes (x=-32, z=2, d=13 => z in [-4.5, 8.5])
    amalgam.pos = { x: -32, y: 1.0, z: -4.6 };
    amalgam.chamberId = 'spikes';
    amalgam.orderTarget = { x: -32, z: 16 }; // Trying to march south into entrance
    const startHp = amalgam.hp;
    const rng = new SeededRng(2);

    for (let i = 0; i < 15; i++) {
      stepRtsUnitsAndStructures(state, 0.2, rng);
    }

    // Amalgam must NOT have crossed into entrance and must have taken spike damage
    expect(amalgam.chamberId).toBe('spikes');
    expect(amalgam.hp).toBeLessThan(startHp);
  });

  it('mutates healthy non-boss monsters LIVE into Amalgamations at determinationLoad >= 100, while Napstablook stays immune', () => {
    const state = createWorldState(503);
    state.chambers.spikes.infection = 95;
    state.chambers.napstablook.infection = 100;

    const moldsmal = state.units.find((u) => u.id === 'unit_spikes_moldsmal')!;
    const blook = state.units.find((u) => u.id === 'unit_napstablook')!;
    expect(moldsmal.faction).toBe('civilian');
    expect(blook.determinationLoad).toBe(0);

    const rng = new SeededRng(3);
    for (let i = 0; i < 40; i++) {
      stepInfection(state, 0.5, rng);
    }

    expect(moldsmal.faction).toBe('infected');
    expect(moldsmal.kind).toBe('amalgam_ooze');
    expect(state.pendingEvents.some((e) => e.type === 'amalgam_mutate')).toBe(true);

    // Napstablook is a ghost and completely immune to Viral Determination!
    expect(blook.determinationLoad).toBe(0);
    expect(blook.faction).toBe('boss_neutral');
    expect(blook.kind).toBe('napstablook');
  });

  it('purifies chambers, destroys hives, and restores weakened Amalgamations back into allies', () => {
    const state = createWorldState(504);
    // Destroy spikes hive in purifyMode
    const ch = state.chambers.spikes;
    expect(ch.hiveAlive).toBe(true);
    const destroyed = damageHive(state, 'spikes', ch.hiveMaxHp + 50, true);
    expect(destroyed).toBe(true);
    expect(ch.hiveAlive).toBe(false);
    expect(ch.infection).toBeLessThan(54);

    // Weaken an amalgam in spikes and run purifyArea -> cures amalgam & completes chamber purification
    const amalgam = state.units.find((u) => u.id === 'unit_spikes_amalgam_1')!;
    amalgam.hp = Math.round(amalgam.maxHp * 0.3);
    const res = purifyArea(state, { x: amalgam.pos.x, z: amalgam.pos.z }, 12, 65);
    expect(res.curedUnits).toBeGreaterThanOrEqual(1);
    expect(res.chamberReduced).toBeGreaterThan(0);
    expect(amalgam.faction).toBe('ally');
    expect(amalgam.spared).toBe(true);
    expect(ch.purified).toBe(true);
    expect(ch.infection).toBe(0);
    expect(state.pendingEvents.some((e) => e.type === 'chamber_purified' && e.chamberId === 'spikes')).toBe(true);

    // Also verify stepInfection marks an unpurified low-infection chamber purified once
    const flowerbed = state.chambers.flowerbed;
    flowerbed.purified = false;
    flowerbed.infection = 1.4;
    stepInfection(state, 0.1, new SeededRng(4));
    expect(flowerbed.purified).toBe(true);
    expect(flowerbed.infection).toBe(0);
    expect(
      state.pendingEvents.some((e) => e.type === 'chamber_purified' && e.chamberId === 'flowerbed')
    ).toBe(true);
  });

  it('caps hive spawning cleanly so infected unit count never exceeds 26', () => {
    const state = createWorldState(505);
    const rng = new SeededRng(5);
    for (let i = 0; i < 40; i++) {
      state.hiveSpawnTimer = 0;
      stepInfection(state, 0.2, rng);
    }
    const infectedAlive = state.units.filter((u) => u.alive && u.faction === 'infected').length;
    expect(infectedAlive).toBeLessThanOrEqual(26);
    expect(infectedAlive).toBeGreaterThan(10);
  });

  it('uses Purification Hearth to cool allies and suppress viral spread', () => {
    const state = createWorldState(506);
    state.soul.hope = 100;
    state.soul.gold = 100;
    const built = buildStructureOnPedestal(state, 'ped_entrance', 'purification_hearth');
    expect(built.ok).toBe(true);

    const froggit = state.units.find((u) => u.id === 'unit_entrance_froggit')!;
    froggit.pos = { x: -27, y: 0.6, z: 20 }; // Right next to ped_entrance
    froggit.determinationLoad = 45;
    state.chambers.entrance.infection = 40;

    stepInfection(state, 2.0, new SeededRng(6));
    expect(froggit.determinationLoad).toBeLessThan(45);
  });

  it('emits environmental storytelling whispers when chambers cross >75% severe infection or stabilize <30%', () => {
    const state = createWorldState(507);
    const rng = new SeededRng(7);

    // Push spikes across 75% via active hive
    state.chambers.spikes.infection = 74.5;
    state.chambers.spikes.hiveAlive = true;
    stepInfection(state, 1.0, rng);
    expect(state.chambers.spikes.infection).toBeGreaterThan(75);
    expect(
      state.pendingEvents.some((e) => e.type === 'whisper' && e.tone === 'warning')
    ).toBe(true);

    // Clear hive and stabilize below 30% via purifyArea
    state.pendingEvents = [];
    state.chambers.spikes.hiveAlive = false;
    state.chambers.spikes.infection = 34;
    purifyArea(state, { x: -32, z: -12 }, 8, 20); // drops by 9 -> 25%
    expect(state.chambers.spikes.infection).toBeLessThan(30);
    expect(
      state.pendingEvents.some((e) => e.type === 'whisper' && e.tone === 'pacifist')
    ).toBe(true);
  });
});
