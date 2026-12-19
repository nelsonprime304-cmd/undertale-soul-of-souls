import { describe, expect, it } from 'vitest';
import {
  battleCancel,
  battleConfirm,
  battleMoveSubMenu,
  battleSelectVerb,
  computeBattleSoulMultiplier,
  computeFightBarDamage,
  createBattleState,
  stepBattle,
} from '../src/battle/battleEngine.ts';
import { ITEMS_CATALOG } from '../src/core/constants.ts';
import type { ChamberId, ChamberState, RouteAlignment, SoulState, WorldState } from '../src/core/types.ts';
import { CHAMBER_ORDER, CHAMBER_SPECS } from '../src/data/chambers.ts';
import {
  buildEndingNarrative,
  getDialogueScript,
  getSavePointMessage,
} from '../src/data/dialogues.es.ts';
import { ENCOUNTERS, getEncounter } from '../src/data/encounters.ts';

function makeMockSoul(overrides: Partial<SoulState> = {}): SoulState {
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
    gold: 40,
    hope: 50,
    weaponId: 'stick',
    armorId: 'bandage',
    route: 'neutral',
    routeAffinity: 0,
    cooldowns: { pulse: 0, domain: 0, awakening: 0 },
    maxCooldowns: { pulse: 3.5, domain: 11, awakening: 22 },
    dashCooldown: 0,
    activeDomainTimer: 0,
    activeDomainPos: null,
    activeDomainType: 'neutral',
    awakeningTimer: 0,
    recentSurgeTimer: 0,
    layers: 2,
    ...overrides,
  };
}

function makeMockWorldState(soulOverrides: Partial<SoulState> = {}): WorldState {
  const chambers = {} as Record<ChamberId, ChamberState>;
  for (const id of CHAMBER_ORDER) {
    const spec = CHAMBER_SPECS[id];
    chambers[id] = {
      id,
      name: spec.name,
      subtitle: spec.subtitle,
      bounds: spec.bounds,
      infection: spec.initialInfection,
      purified: false,
      discovered: true,
      hiveAlive: spec.hasHive,
      hiveHp: spec.hiveMaxHp ?? 0,
      hiveMaxHp: spec.hiveMaxHp ?? 0,
      hivePos: spec.hivePos ?? null,
      sanctuaryBonus: 0,
    };
  }

  return {
    seed: 42,
    elapsedSeconds: 0,
    paused: false,
    tacticalSlowMo: false,
    gameMode: 'battle',
    ending: null,
    frisk: {
      pos: { x: -32, y: 0.6, z: 16 },
      vel: { x: 0, z: 0 },
      facing: 0,
      moveTarget: null,
      dashingTimer: 0,
      dashDir: { x: 0, z: 0 },
      invulnTimer: 0,
      walkCycle: 0,
      attackAnimTimer: 0,
      currentChamber: 'entrance',
      inventory: [
        { ...ITEMS_CATALOG.monster_candy },
        { ...ITEMS_CATALOG.butterscotch_pie },
      ],
    },
    soul: makeMockSoul(soulOverrides),
    chambers,
    corridors: [],
    interactables: [],
    units: [],
    structures: [],
    beacons: [],
    flags: {
      metFlowey: true,
      metToriel: true,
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
      ruinsPopulationRemaining: 12,
    },
    orderMode: 'rally',
    selectedPedestalId: null,
    pendingEvents: [],
    nextEntityId: 100,
    hiveSpawnTimer: 0,
    chamberIntroCooldown: 0,
  };
}

describe('battleEngine — FIGHT bar & OP Alma de las Almas scaling', () => {
  it('deals higher damage near center 0.5 and scales massively with Soul tier, minutes, battles, and Genocide', () => {
    const baseState = makeMockWorldState();
    const b1 = createBattleState('toriel', baseState.soul);
    b1.fightBarPos = 0.05;
    const edgeDmg = computeFightBarDamage(b1, baseState.soul);
    b1.fightBarPos = 0.5;
    const centerDmg = computeFightBarDamage(b1, baseState.soul);

    expect(centerDmg).toBeGreaterThan(edgeDmg * 2);
    expect(centerDmg).toBeGreaterThanOrEqual(70);

    const ascSoul = makeMockSoul({
      tier: 6,
      minuteTicks: 5,
      battlesCompleted: 4,
      lv: 8,
      baseAtk: 24,
      weaponId: 'crimson_edge',
      layers: 6,
      route: 'genocide',
    });
    expect(computeBattleSoulMultiplier(ascSoul)).toBeGreaterThan(6);
    const b2 = createBattleState('toriel', ascSoul);
    b2.fightBarPos = 0.5;
    const genocideDmg = computeFightBarDamage(b2, ascSoul);
    expect(genocideDmg).toBeGreaterThan(centerDmg * 10);
    expect(genocideDmg).toBeGreaterThan(1500);
  });

  it('completes a full FIGHT slash cycle and wins with victory_kill when enemy HP hits 0', () => {
    const state = makeMockWorldState({
      tier: 5,
      lv: 7,
      baseAtk: 22,
      weaponId: 'crimson_edge',
      layers: 5,
      route: 'genocide',
    });
    const battle = createBattleState('dummy_amalgam', state.soul);
    battleSelectVerb(battle, 'FIGHT');
    battleConfirm(battle, state);
    expect(battle.phase).toBe('fight_bar');

    battle.fightBarPos = 0.5;
    const confirmEvents = battleConfirm(battle, state);
    expect(confirmEvents).toContain('slash');
    expect(battle.enemyHp).toBe(0);
    expect(battle.phase).toBe('victory_kill');

    // Confirm victory banner and step to finish
    battleConfirm(battle, state);
    const res = stepBattle(battle, state, 0.05, {
      moveX: 0,
      moveY: 0,
      resonancePressed: false,
    });
    expect(res.finished).toBe(true);
    expect(res.outcome).toBe('kill');
  });
});

describe('battleEngine — ACT -> Spareable -> MERCY victory & ITEM healing', () => {
  it('builds pacify through ACT options until spareable, then wins via MERCY -> PERDONAR', () => {
    const state = makeMockWorldState({ route: 'pacifist' });
    const battle = createBattleState('dummy_amalgam', state.soul);

    // ACT #2 ('Estabilizar', subMenuIndex = 2 -> +36 pacify)
    battleSelectVerb(battle, 'ACT');
    battleConfirm(battle, state);
    expect(battle.phase).toBe('act_select');

    battleMoveSubMenu(battle, 2, state.frisk.inventory.length);
    const ev1 = battleConfirm(battle, state);
    expect(ev1).toContain('talk');
    expect(battle.enemyPacify).toBe(36);
    expect(battle.enemyWeakened).toBeGreaterThan(0);

    // Cancel check after returning to menu
    battle.phase = 'act_select';
    battleCancel(battle);
    expect(battle.phase).toBe('player_menu');

    // Second ACT ('Abrazar', subMenuIndex = 3 -> +32 pacify => 68 >= 60 threshold!)
    battleSelectVerb(battle, 'ACT');
    battleConfirm(battle, state);
    battleMoveSubMenu(battle, 3, state.frisk.inventory.length);
    battleConfirm(battle, state);
    expect(battle.spareable).toBe(true);

    // Now spare via MERCY -> PERDONAR
    battle.phase = 'player_menu';
    battleSelectVerb(battle, 'MERCY');
    battleConfirm(battle, state);
    expect(battle.phase).toBe('mercy_select');

    const spareEv = battleConfirm(battle, state);
    expect(spareEv).toContain('spare');
    expect(battle.phase).toBe('victory_spare');

    battle.phaseTimer = 0.05;
    const end = stepBattle(battle, state, 0.1, {
      moveX: 0,
      moveY: 0,
      resonancePressed: false,
    });
    expect(end.finished).toBe(true);
    expect(end.outcome).toBe('spare');
  });

  it('consumes items from Frisk inventory to heal HP and boost pacify', () => {
    const state = makeMockWorldState({ hp: 10, maxHp: 36 });
    const battle = createBattleState('toriel', state.soul);
    const initialCount = state.frisk.inventory.length;

    battleSelectVerb(battle, 'ITEM');
    battleConfirm(battle, state);
    expect(battle.phase).toBe('item_select');

    // Select Monster Candy (index 0, +22 HP)
    const ev = battleConfirm(battle, state);
    expect(ev).toContain('heal');
    expect(state.soul.hp).toBe(32);
    expect(state.frisk.inventory.length).toBe(initialCount - 1);
    expect(battle.enemyPacify).toBeGreaterThan(0);
  });
});

describe('battleEngine — Toriel low-HP mercy flame curve', () => {
  it('curves flames away from Frisk when HP <= 25% on non-genocide routes and refuses to kill', () => {
    const state = makeMockWorldState({ hp: 5, maxHp: 40, route: 'pacifist' });
    const battle = createBattleState('toriel', state.soul);
    battle.phase = 'enemy_turn';
    battle.soulX = battle.box.x + battle.box.w / 2;
    battle.soulY = battle.box.y + battle.box.h / 2;

    // Place a flame heading straight toward Frisk from 30px away
    battle.bullets = [
      {
        id: 1,
        kind: 'fireball',
        x: battle.soulX - 30,
        y: battle.soulY,
        vx: 80,
        vy: 0,
        radius: 7,
        damage: 14,
        age: 0,
        maxAge: 3,
        color: '#ffb454',
      },
    ];

    stepBattle(battle, state, 0.05, { moveX: 0, moveY: 0, resonancePressed: false });
    expect(battle.bullets[0]?.curveAway).toBe(true);
    // Acceleration pushes bullet to the left (away from soulX)
    expect(battle.bullets[0]!.vx).toBeLessThan(80);

    // Even if forced on top of Frisk at 1 HP, Toriel's mercy keeps HP >= 1
    state.soul.hp = 1;
    battle.soulInvuln = 0;
    battle.bullets = [
      {
        id: 2,
        kind: 'fireball',
        x: battle.soulX,
        y: battle.soulY,
        vx: 0,
        vy: 0,
        radius: 7,
        damage: 14,
        age: 0,
        maxAge: 3,
        color: '#ffb454',
      },
    ];
    stepBattle(battle, state, 0.05, { moveX: 0, moveY: 0, resonancePressed: false });
    expect(state.soul.hp).toBe(1);
    expect(battle.phase).not.toBe('defeat');
  });

  it('does NOT curve flames away on Genocide route', () => {
    const state = makeMockWorldState({ hp: 5, maxHp: 40, route: 'genocide' });
    const battle = createBattleState('toriel', state.soul);
    battle.phase = 'enemy_turn';
    battle.soulX = battle.box.x + battle.box.w / 2;
    battle.soulY = battle.box.y + battle.box.h / 2;
    battle.bullets = [
      {
        id: 1,
        kind: 'fireball',
        x: battle.soulX - 30,
        y: battle.soulY,
        vx: 80,
        vy: 0,
        radius: 7,
        damage: 14,
        age: 0,
        maxAge: 3,
        color: '#ffb454',
      },
    ];

    stepBattle(battle, state, 0.05, { moveX: 0, moveY: 0, resonancePressed: false });
    expect(battle.bullets[0]?.curveAway).toBeFalsy();
    expect(battle.bullets[0]!.vx).toBe(80);
  });
});

describe('battleEngine — In-box OP Alma de las Almas Resonance across routes', () => {
  function setupArenaWithBullet(route: RouteAlignment) {
    const state = makeMockWorldState({ hp: 20, maxHp: 40, tier: 3, route });
    const battle = createBattleState('flowey_root', state.soul);
    battle.phase = 'enemy_turn';
    battle.resonanceCharge = 70;
    battle.soulX = battle.box.x + battle.box.w / 2;
    battle.soulY = battle.box.y + battle.box.h / 2;
    battle.bullets = [
      {
        id: 1,
        kind: 'thorn',
        x: battle.soulX + 35,
        y: battle.soulY,
        vx: 0,
        vy: 100,
        radius: 6,
        damage: 16,
        age: 0,
        maxAge: 4,
        color: '#ffcf56',
      },
    ];
    return { state, battle };
  }

  it('Pacifist Resonance converts nearby bullets to green sparks, heals +4 HP, and adds +18 pacify', () => {
    const { state, battle } = setupArenaWithBullet('pacifist');
    const res = stepBattle(battle, state, 0.05, {
      moveX: 0,
      moveY: 0,
      resonancePressed: true,
    });
    expect(res.events).toContain('resonance');
    expect(res.events).toContain('heal');
    expect(state.soul.hp).toBe(24);
    expect(battle.enemyPacify).toBe(18);
    expect(battle.bulletsConverted).toBe(1);
    expect(battle.bullets[0]?.convertedGreen).toBe(true);
    expect(battle.bullets[0]?.kind).toBe('green_spark');
  });

  it('Genocide Resonance shatters nearby bullets into crimson shards and deals bonus enemy counter-damage', () => {
    const { state, battle } = setupArenaWithBullet('genocide');
    const hpBefore = battle.enemyHp;
    const res = stepBattle(battle, state, 0.05, {
      moveX: 0,
      moveY: 0,
      resonancePressed: true,
    });
    expect(res.events).toContain('resonance');
    expect(res.events).toContain('slash');
    expect(battle.bulletsShattered).toBe(1);
    expect(battle.bullets[0]?.shattered).toBe(true);
    expect(battle.bullets[0]?.kind).toBe('crimson_shard');
    expect(battle.enemyHp).toBeLessThan(hpBefore);
  });

  it('Neutral Resonance slows nearby bullets by 65% and grants crimson ward invulnerability', () => {
    const { state, battle } = setupArenaWithBullet('neutral');
    const res = stepBattle(battle, state, 0.05, {
      moveX: 0,
      moveY: 0,
      resonancePressed: true,
    });
    expect(res.events).toContain('resonance');
    expect(battle.bullets[0]?.vy).toBeCloseTo(35, 1);
    expect(battle.soulInvuln).toBeGreaterThan(0.9);
  });
});

describe('encounters & dialogues.es contracts', () => {
  it('exposes all 6 iconic Ruins encounters', () => {
    const expectedIds = [
      'dummy_amalgam',
      'amalgam_scout',
      'napstablook',
      'spider_envoy',
      'toriel',
      'flowey_root',
    ];
    for (const id of expectedIds) {
      expect(ENCOUNTERS[id]).toBeDefined();
      expect(getEncounter(id).id).toBe(id);
      expect(getEncounter(id).acts.length).toBe(4);
    }
    expect(ENCOUNTERS.toriel.mercyCurveOnLowHp).toBe(true);
  });

  it('serves all required Spanish dialogue scripts, SAVE messages, and route endings', () => {
    const state = makeMockWorldState({ route: 'pacifist', tier: 3 });
    const scriptIds = [
      'intro_flowerbed',
      'enter_entrance',
      'plaque_entrance',
      'froggit_elder',
      'candy_bowl',
      'spikes_intro',
      'napstablook_meet',
      'spider_sale_meet',
      'balcony_intro',
      'toriel_home_arrive',
      'heavy_door_approach',
      'after_dummy',
      'after_napstablook',
      'after_spider',
      'after_toriel',
      'after_flowey',
    ];
    for (const id of scriptIds) {
      const script = getDialogueScript(id, state);
      expect(script).not.toBeNull();
      expect(script!.lines.length).toBeGreaterThan(0);
      for (const line of script!.lines) {
        expect(line.text).not.toContain('**');
        expect(line.text).not.toMatch(/^\*\s*\*/);
      }
    }

    // Froggit Elder stays purely in-character without robotic UI bracket keycodes
    const froggitScript = getDialogueScript('froggit_elder', state)!;
    for (const line of froggitScript.lines) {
      expect(line.text).not.toMatch(/\[[1-9RTBE]\]/);
    }

    // Heavy door progression: pending Toriel -> pending Flowey -> ending choice
    expect(getDialogueScript('heavy_door_approach', state)?.onCompleteAction).toBe(
      'start_battle:toriel'
    );
    state.flags.torielOutcome = 'spared';
    expect(getDialogueScript('heavy_door_approach', state)?.onCompleteAction).toBe(
      'start_battle:flowey_root'
    );
    state.flags.floweyOutcome = 'spared';
    const doorEnd = getDialogueScript('heavy_door_approach', state);
    expect(doorEnd?.lines[0].choices?.some((c) => c.actionId === 'trigger_ending')).toBe(true);

    // Genocide SAVE counter and "Pero nadie vino"
    state.soul.route = 'genocide';
    state.flags.ruinsPopulationRemaining = 5;
    expect(getSavePointMessage('entrance', state)).toContain('Quedan 5 almas');
    state.flags.ruinsPopulationRemaining = 0;
    expect(getSavePointMessage('entrance', state)).toContain('Pero nadie vino');

    // Endings
    for (const ending of ['pacifist_dawn', 'neutral_scar', 'genocide_heart'] as const) {
      const narr = buildEndingNarrative(ending, state);
      expect(narr.title.length).toBeGreaterThan(5);
      expect(narr.paragraphs.length).toBeGreaterThanOrEqual(3);
      expect(narr.epilogueNotes.length).toBeGreaterThanOrEqual(2);
    }
  });
});
