import { describe, expect, it } from 'vitest';
import { CHAMBER_ORDER, isWalkablePoint } from '../src/data/chambers.ts';
import {
  buildStructureOnPedestal,
  interactNearest,
  issueRtsOrder,
  useInventoryItemInWorld,
} from '../src/sim/rtsEngine.ts';
import { applyRouteShift } from '../src/sim/soulEngine.ts';
import {
  applyBattleResult,
  createWorldState,
  deserializeSave,
  evaluateEnding,
  handleDialogueAction,
  hasSavedGame,
  loadFromStorage,
  saveToStorage,
  serializeSave,
  stepWorldSimulation,
} from '../src/sim/worldSimulation.ts';

describe('worldFlow — World Simulation, RTS, Interactions, SAVE/LOAD & Endings', () => {
  it('populates all 8 Ruins chambers with valid walkable spawn positions', () => {
    const state = createWorldState(701);
    expect(Object.keys(state.chambers)).toHaveLength(8);
    expect(state.frisk.currentChamber).toBe('flowerbed');
    expect(isWalkablePoint(state.frisk.pos.x, state.frisk.pos.z, state.corridors, 0.5)).toBe(true);

    const occupiedChambers = new Set(state.units.map((u) => u.chamberId));
    for (const id of CHAMBER_ORDER) {
      expect(occupiedChambers.has(id)).toBe(true);
    }

    for (const u of state.units) {
      expect(isWalkablePoint(u.pos.x, u.pos.z, state.corridors, 0.5)).toBe(true);
    }
  });

  it('moves Frisk cleanly between chambers through corridors and triggers story scripts', () => {
    const state = createWorldState(702);
    // Trigger opening flowerbed script after 0.5s
    stepWorldSimulation(state, 0.6, { x: 0, z: 0 });
    expect(state.flags.metFlowey).toBe(true);
    expect(
      state.pendingEvents.some((e) => e.type === 'dialogue_trigger' && e.scriptId === 'intro_flowerbed')
    ).toBe(true);

    // Walk east along corridor c_flower_entrance into entrance
    stepWorldSimulation(state, 3.2, { x: 1, z: 0 });
    expect(state.frisk.currentChamber).toBe('entrance');
    expect(state.chambers.entrance.discovered).toBe(true);
    expect(
      state.pendingEvents.some((e) => e.type === 'chamber_enter' && e.chamberId === 'entrance')
    ).toBe(true);
    expect(
      state.pendingEvents.some((e) => e.type === 'dialogue_trigger' && e.scriptId === 'enter_entrance')
    ).toBe(true);
  });

  it('executes RTS orders, pedestal construction/upgrades, and world item use', () => {
    const state = createWorldState(703);
    state.frisk.pos = { x: -4, y: 1.0, z: 16 };
    state.frisk.currentChamber = 'froggit_hall';

    const rallied = issueRtsOrder(state, 'rally', { x: 2, z: 16 });
    expect(rallied).toBeGreaterThan(0);
    expect(state.beacons.length).toBeGreaterThan(0);

    const evacuated = issueRtsOrder(state, 'evacuate', { x: 50, z: 2 });
    expect(evacuated).toBeGreaterThan(0);

    // Build & upgrade a structure
    state.soul.hope = 120;
    state.soul.gold = 120;
    expect(buildStructureOnPedestal(state, 'ped_froggit', 'spike_ward').ok).toBe(true);
    expect(state.structures).toHaveLength(1);
    expect(state.structures[0].level).toBe(1);

    expect(buildStructureOnPedestal(state, 'ped_froggit', 'spike_ward').ok).toBe(true);
    expect(state.structures[0].level).toBe(2);

    // Use inventory item to heal & purify
    state.soul.hp = 10;
    const invCountBefore = state.frisk.inventory.length;
    const useRes = useInventoryItemInWorld(state, 0);
    expect(useRes.ok).toBe(true);
    expect(state.soul.hp).toBeGreaterThan(10);
    expect(state.frisk.inventory.length).toBe(invCountBefore - 1);
  });

  it('handles proximity interactions (SAVE point, spike switch, pickups, heavy door) and dialogue actions', () => {
    const state = createWorldState(704);

    // SAVE point heals to max & emits save_chime
    state.soul.hp = 5;
    state.frisk.pos = { x: -52, y: 0, z: 13.5 };
    const saveRes = interactNearest(state);
    expect(saveRes.interacted).toBe(true);
    expect(saveRes.kind).toBe('save_point');
    expect(state.soul.hp).toBe(state.soul.maxHp);
    expect(state.pendingEvents.some((e) => e.type === 'save_chime')).toBe(true);

    // Puzzle switch toggles spike gates
    state.frisk.pos = { x: -25.5, y: 1.0, z: -5.8 };
    state.frisk.currentChamber = 'spikes';
    const swRes = interactNearest(state);
    expect(swRes.interacted).toBe(true);
    expect(swRes.kind).toBe('puzzle_switch');
    expect(state.corridors.filter((c) => c.hasSpikeGate).every((c) => c.spikesRaised)).toBe(true);
    expect(state.pendingEvents.some((e) => e.type === 'spike_toggle' && e.raised)).toBe(true);

    // Pick up Faded Ribbon
    state.frisk.pos = { x: -10.5, y: 1.2, z: -16.2 };
    state.frisk.currentChamber = 'napstablook';
    const ribRes = interactNearest(state);
    expect(ribRes.interacted).toBe(true);
    expect(state.flags.ribbonCollected).toBe(true);
    expect(state.soul.armorId).toBe('faded_ribbon');

    // Dialogue actions: candy & spider shop & battle start
    const invBefore = state.frisk.inventory.length;
    handleDialogueAction(state, 'take_candy');
    expect(state.flags.candyTaken).toBe(1);
    expect(state.frisk.inventory.length).toBe(invBefore + 1);

    state.soul.gold = 50;
    handleDialogueAction(state, 'buy_donut');
    expect(state.soul.gold).toBe(35);

    handleDialogueAction(state, 'start_battle:toriel');
    expect(
      state.pendingEvents.some((e) => e.type === 'battle_request' && e.encounterId === 'toriel')
    ).toBe(true);
  });

  it('applies battle results accurately and supports SAVE/LOAD round-trip persistence', () => {
    const state = createWorldState(705);
    applyBattleResult(state, 'dummy_amalgam', 'unit_dummy_amalgam', 'spare', 0, 20);
    expect(state.flags.dummyOutcome).toBe('spared');
    expect(state.soul.sparesCount).toBe(1);
    expect(state.soul.route).toBe('pacifist');
    const dummy = state.units.find((u) => u.id === 'unit_dummy_amalgam')!;
    expect(dummy.faction).toBe('ally');
    expect(dummy.spared).toBe(true);

    // Serialize -> JSON -> Deserialize round-trip
    state.elapsedSeconds = 128.5;
    const snap = serializeSave(state);
    const jsonRoundTrip = JSON.parse(JSON.stringify(snap));
    const restored = deserializeSave(jsonRoundTrip);

    expect(restored.elapsedSeconds).toBeCloseTo(128.5, 2);
    expect(restored.flags.dummyOutcome).toBe('spared');
    expect(restored.soul.route).toBe('pacifist');
    expect(restored.soul.sparesCount).toBe(1);
    expect(restored.units.find((u) => u.id === 'unit_dummy_amalgam')?.spared).toBe(true);

    // Verify localStorage helpers with a clean in-memory Storage mock
    const store = new Map<string, string>();
    const prevStorage = (globalThis as Record<string, unknown>).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    try {
      expect(hasSavedGame()).toBe(false);
      expect(saveToStorage(state)).toBe(true);
      expect(hasSavedGame()).toBe(true);
      const loaded = loadFromStorage();
      expect(loaded).not.toBeNull();
      expect(loaded!.flags.dummyOutcome).toBe('spared');
      expect(loaded!.elapsedSeconds).toBeCloseTo(128.5, 2);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('evaluates distinct Pacifist, Neutral, and Genocide Spanish endings accurately', () => {
    // Pacifist Dawn
    const pac = createWorldState(801);
    applyBattleResult(pac, 'dummy_amalgam', 'unit_dummy_amalgam', 'spare', 0, 20);
    applyBattleResult(pac, 'toriel', 'unit_toriel', 'spare', 0, 0);
    applyBattleResult(pac, 'flowey_root', undefined, 'spare', 0, 0);
    const pacReport = evaluateEnding(pac);
    expect(pacReport.type).toBe('pacifist_dawn');
    expect(pacReport.paragraphs.length).toBeGreaterThanOrEqual(3);
    expect(pacReport.stats.killed).toBe(0);

    // Neutral Scar (e.g. 1 kill, spared Toriel)
    const neu = createWorldState(802);
    applyBattleResult(neu, 'dummy_amalgam', 'unit_dummy_amalgam', 'kill', 20, 10);
    applyBattleResult(neu, 'toriel', 'unit_toriel', 'spare', 0, 0);
    const neuReport = evaluateEnding(neu);
    expect(neuReport.type).toBe('neutral_scar');
    expect(neuReport.stats.killed).toBe(1);

    // Genocide Heart
    const gen = createWorldState(803);
    applyBattleResult(gen, 'dummy_amalgam', 'unit_dummy_amalgam', 'kill', 40, 20);
    applyBattleResult(gen, 'napstablook', 'unit_napstablook', 'kill', 60, 20);
    applyBattleResult(gen, 'toriel', 'unit_toriel', 'kill', 150, 50);
    applyRouteShift(gen.soul, -40);
    const genReport = evaluateEnding(gen);
    expect(genReport.type).toBe('genocide_heart');
    expect(genReport.stats.killed).toBeGreaterThanOrEqual(3);

    // Also verify handleDialogueAction('trigger_ending') transitions world to ending mode
    handleDialogueAction(gen, 'trigger_ending');
    expect(gen.gameMode).toBe('ending');
    expect(gen.ending).toBe('genocide_heart');
    expect(gen.pendingEvents.some((e) => e.type === 'ending_trigger' && e.ending === 'genocide_heart')).toBe(
      true
    );
  });

  it('animates living Ruins denizens with route-aware Spanish ambient chatter without spamming or leaving chambers', () => {
    const state = createWorldState(804);
    state.frisk.pos = { x: -4, y: 1.0, z: 16 };
    state.frisk.currentChamber = 'froggit_hall';
    state.soul.route = 'pacifist';
    state.chambers.froggit_hall.infection = 0;
    state.chambers.froggit_hall.purified = true;

    const observedLines = new Set<string>();
    for (let i = 0; i < 60; i++) {
      stepWorldSimulation(state, 0.25, { x: 0, z: 0 });
      let nearbySpeaking = 0;
      for (const u of state.units) {
        if (!u.alive) continue;
        expect(isWalkablePoint(u.pos.x, u.pos.z, state.corridors, 0.45)).toBe(true);
        if (u.speechText && Math.hypot(u.pos.x - state.frisk.pos.x, u.pos.z - state.frisk.pos.z) <= 21) {
          nearbySpeaking += 1;
          observedLines.add(u.speechText);
        }
      }
      expect(nearbySpeaking).toBeLessThanOrEqual(3);
    }

    expect(observedLines.size).toBeGreaterThanOrEqual(1);
    const elder = state.units.find((u) => u.id === 'unit_froggit_elder')!;
    expect(elder.chamberId).toBe('froggit_hall');
  });
});
