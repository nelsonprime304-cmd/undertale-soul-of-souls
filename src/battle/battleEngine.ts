import { ARMOR_STATS, WEAPON_STATS } from '../core/constants.ts';
import type {
  BattleBullet,
  BattleMenuVerb,
  BattleState,
  EncounterDefinition,
  SoulState,
  WorldState,
} from '../core/types.ts';
import { getEncounter } from '../data/encounters.ts';

export const BATTLE_MENU_BOX = { x: 42, y: 252, w: 556, h: 140 } as const;
export const BATTLE_ARENA_BOX = { x: 200, y: 232, w: 240, h: 160 } as const;

const SOUL_HIT_RADIUS = 6;
const SOUL_GRAZE_RADIUS = 22;
const SOUL_MOVE_SPEED = 168;

export type BattleStepEvent =
  | 'hit'
  | 'graze'
  | 'resonance'
  | 'slash'
  | 'spare'
  | 'heal'
  | 'select'
  | 'move';

export type BattleConfirmEvent =
  | 'hit'
  | 'slash'
  | 'spare'
  | 'heal'
  | 'select'
  | 'flee'
  | 'talk';

export function computeBattleSoulMultiplier(soul: SoulState): number {
  return (
    1 +
    (soul.tier - 1) * 0.45 +
    soul.minuteTicks * 0.2 +
    soul.battlesCompleted * 0.25 +
    (soul.lv - 1) * 0.3
  );
}

export function computeFightBarDamage(
  battle: BattleState,
  soul: SoulState
): number {
  const accuracy = Math.max(0.2, 1 - Math.abs(battle.fightBarPos - 0.5) * 2);
  const weaponAtk = WEAPON_STATS[soul.weaponId]?.atkBonus ?? 4;
  const soulMult = computeBattleSoulMultiplier(soul);
  const layerFactor = 1 + Math.max(1, soul.layers) * 0.45;
  const routeFactor = soul.route === 'genocide' ? 2.1 : soul.route === 'neutral' ? 1.15 : 1.0;
  const raw =
    (soul.baseAtk + weaponAtk) *
    soulMult *
    (0.35 + accuracy * 2.4) *
    layerFactor *
    routeFactor;
  const mitigated = raw - battle.encounter.def * 0.35;
  return Math.max(8, Math.round(mitigated));
}

export function createBattleState(
  encounterId: string,
  soul: SoulState,
  sourceUnitId?: string
): BattleState {
  const encounter = getEncounter(encounterId);
  return {
    active: true,
    encounter,
    sourceUnitId,
    phase: 'player_menu',
    selectedVerb: 'FIGHT',
    subMenuIndex: 0,
    enemyHp: encounter.maxHp,
    enemyMaxHp: encounter.maxHp,
    enemyPacify: 0,
    enemyWeakened: 0,
    spareable: false,
    turnCount: 0,
    flavorText: encounter.introText,
    enemyBubbleText: null,
    phaseTimer: 0,
    fightBarPos: 0.08,
    fightBarSpeed: 1.2,
    fightBarStopped: false,
    lastDamageDealt: 0,
    slashAnimTimer: 0,
    enemyShakeTimer: 0,
    box: { ...BATTLE_MENU_BOX },
    soulX: BATTLE_ARENA_BOX.x + BATTLE_ARENA_BOX.w / 2,
    soulY: BATTLE_ARENA_BOX.y + BATTLE_ARENA_BOX.h / 2,
    soulInvuln: 0,
    resonanceCharge: Math.min(100, 20 + soul.tier * 6),
    resonancePulseTimer: 0,
    bullets: [],
    nextBulletId: 1,
    enemyTurnTimer: 0,
    enemyTurnDuration: encounter.isBoss ? 5.2 : 4.4,
    patternTick: 0,
    bulletsConverted: 0,
    bulletsShattered: 0,
    usedGenocideAct: false,
  };
}

function pickEnemyTaunt(encounter: EncounterDefinition, state: WorldState, turn: number): string {
  if (state.soul.route === 'genocide' && encounter.genocideTaunts.length > 0) {
    return encounter.genocideTaunts[turn % encounter.genocideTaunts.length];
  }
  return encounter.enemyTaunts[turn % encounter.enemyTaunts.length] ?? '...';
}

function pickNextFlavor(battle: BattleState): string {
  const { encounter } = battle;
  if (battle.spareable) return encounter.spareReadyFlavor;
  if (battle.enemyHp <= battle.enemyMaxHp * 0.35 && encounter.lowHpFlavors.length > 0) {
    return encounter.lowHpFlavors[battle.turnCount % encounter.lowHpFlavors.length];
  }
  return encounter.idleFlavors[battle.turnCount % encounter.idleFlavors.length] ?? encounter.introText;
}

function enterEnemyTurn(battle: BattleState): void {
  battle.phase = 'enemy_turn';
  battle.turnCount += 1;
  battle.box = { ...BATTLE_ARENA_BOX };
  battle.soulX = battle.box.x + battle.box.w / 2;
  battle.soulY = battle.box.y + battle.box.h / 2;
  battle.bullets = [];
  battle.enemyTurnTimer = 0;
  battle.patternTick = 0;
  battle.enemyTurnDuration = battle.encounter.isBoss ? 5.2 : 4.4;
}

export function battleSelectVerb(battle: BattleState, verb: BattleMenuVerb): void {
  if (!battle.active) return;
  if (battle.phase === 'player_menu' || battle.phase === 'intro') {
    battle.phase = 'player_menu';
    battle.selectedVerb = verb;
  }
}

export function battleMoveSubMenu(
  battle: BattleState,
  delta: number,
  inventoryCount: number
): void {
  if (!battle.active) return;

  if (battle.phase === 'player_menu') {
    const verbs: BattleMenuVerb[] = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];
    const idx = verbs.indexOf(battle.selectedVerb);
    const next = (idx + delta + verbs.length) % verbs.length;
    battle.selectedVerb = verbs[next];
    return;
  }

  let count = 0;
  if (battle.phase === 'act_select') {
    count = battle.encounter.acts.length + 1; // +1 for Inspeccionar
  } else if (battle.phase === 'item_select') {
    count = Math.max(0, inventoryCount);
  } else if (battle.phase === 'mercy_select') {
    count = battle.encounter.canFlee ? 2 : 1;
  }

  if (count > 0) {
    battle.subMenuIndex = (battle.subMenuIndex + delta + count) % count;
  }
}

export function battleCancel(battle: BattleState): void {
  if (!battle.active) return;
  if (
    battle.phase === 'act_select' ||
    battle.phase === 'item_select' ||
    battle.phase === 'mercy_select'
  ) {
    battle.phase = 'player_menu';
    battle.subMenuIndex = 0;
    battle.flavorText = pickNextFlavor(battle);
  }
}

export function battleConfirm(
  battle: BattleState,
  state: WorldState
): BattleConfirmEvent[] {
  if (!battle.active) return [];

  if (battle.phase === 'intro') {
    battle.phase = 'player_menu';
    return ['select'];
  }

  if (
    battle.phase === 'victory_spare' ||
    battle.phase === 'victory_kill' ||
    battle.phase === 'fled' ||
    battle.phase === 'defeat'
  ) {
    battle.phaseTimer = 0;
    return ['select'];
  }

  if (battle.phase === 'dialogue') {
    enterEnemyTurn(battle);
    return ['select'];
  }

  if (battle.phase === 'player_menu') {
    switch (battle.selectedVerb) {
      case 'FIGHT':
        battle.phase = 'fight_bar';
        battle.fightBarPos = 0.06;
        battle.fightBarSpeed = 1.25;
        battle.fightBarStopped = false;
        battle.flavorText = '* ¡Pulsa Z o Enter cerca del centro!';
        return ['select'];
      case 'ACT':
        battle.phase = 'act_select';
        battle.subMenuIndex = 0;
        return ['select'];
      case 'ITEM':
        if (state.frisk.inventory.length === 0) {
          battle.flavorText = '* No llevas objetos en tu bolsa.';
          return ['select'];
        }
        battle.phase = 'item_select';
        battle.subMenuIndex = 0;
        return ['select'];
      case 'MERCY':
        battle.phase = 'mercy_select';
        battle.subMenuIndex = 0;
        return ['select'];
    }
  }

  if (battle.phase === 'fight_bar') {
    battle.fightBarStopped = true;
    const dmg = computeFightBarDamage(battle, state.soul);
    battle.lastDamageDealt = dmg;
    battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
    battle.slashAnimTimer = 0.72;
    battle.enemyShakeTimer = 0.55;

    if (battle.enemyHp > 0 && battle.enemyHp <= battle.enemyMaxHp * 0.22) {
      battle.spareable = true;
    }

    if (battle.enemyHp <= 0) {
      battle.phase = 'victory_kill';
      battle.flavorText = `* ¡${battle.encounter.name} cayó ante un tajo de ${dmg}!\n* ${battle.encounter.killDialog}`;
      battle.enemyBubbleText = battle.encounter.killDialog;
      battle.phaseTimer = 1.5;
    } else {
      battle.phase = 'dialogue';
      battle.flavorText = `* ¡Tu Alma de las Almas trazó un corte múltiple por ${dmg} de daño!`;
      battle.enemyBubbleText = pickEnemyTaunt(battle.encounter, state, battle.turnCount);
      battle.phaseTimer = 1.25;
    }
    return ['slash', 'hit'];
  }

  if (battle.phase === 'act_select') {
    const events: BattleConfirmEvent[] = ['select', 'talk'];
    if (battle.subMenuIndex === 0) {
      battle.flavorText = battle.encounter.checkText;
      battle.enemyBubbleText = pickEnemyTaunt(battle.encounter, state, battle.turnCount);
      battle.phase = 'dialogue';
      battle.phaseTimer = 1.45;
      return events;
    }

    const act = battle.encounter.acts[battle.subMenuIndex - 1];
    if (!act) {
      battle.phase = 'player_menu';
      return ['select'];
    }

    battle.enemyPacify = Math.max(0, battle.enemyPacify + act.pacifyDelta);

    if (act.effect === 'heal_self') {
      const heal = 10 + Math.min(14, state.soul.tier * 2);
      state.soul.hp = Math.min(state.soul.maxHp, state.soul.hp + heal);
      events.push('heal');
    } else if (act.effect === 'weaken_enemy') {
      battle.enemyWeakened = Math.min(0.45, battle.enemyWeakened + 0.18);
    } else if (act.effect === 'cheer_blook') {
      battle.enemyPacify += 6;
      battle.enemyWeakened = Math.min(0.4, battle.enemyWeakened + 0.12);
    } else if (act.effect === 'calm_toriel') {
      battle.enemyWeakened = Math.min(0.45, battle.enemyWeakened + 0.14);
    } else if (act.effect === 'absorb_dt') {
      battle.usedGenocideAct = true;
      battle.resonanceCharge = Math.min(100, battle.resonanceCharge + 30);
      if (act.corruptDelta) {
        state.soul.routeAffinity = Math.max(-100, state.soul.routeAffinity + act.corruptDelta);
      }
      const siphonDmg = Math.max(8, Math.round(battle.encounter.maxHp * 0.08));
      battle.enemyHp = Math.max(1, battle.enemyHp - siphonDmg);
      battle.enemyShakeTimer = 0.35;
      events.push('hit');
    }

    if (battle.enemyPacify >= battle.encounter.spareThreshold) {
      battle.spareable = true;
    }

    battle.flavorText = act.flavorText.join('\n');
    battle.enemyBubbleText = act.enemyReply;
    battle.phase = 'dialogue';
    battle.phaseTimer = 1.45;
    return events;
  }

  if (battle.phase === 'item_select') {
    const idx = Math.max(0, Math.min(state.frisk.inventory.length - 1, battle.subMenuIndex));
    const item = state.frisk.inventory[idx];
    if (!item) {
      battle.phase = 'player_menu';
      return ['select'];
    }
    state.frisk.inventory.splice(idx, 1);
    const before = state.soul.hp;
    state.soul.hp = Math.min(state.soul.maxHp, state.soul.hp + item.healHp);
    const gained = state.soul.hp - before;

    if (item.purifyAmount > 0) {
      const pacifyGain = Math.round(item.purifyAmount * 0.22);
      battle.enemyPacify += pacifyGain;
      if (item.id === 'butterscotch_pie' && battle.encounter.id === 'toriel') {
        battle.enemyPacify += 35;
        battle.enemyWeakened = Math.min(0.45, battle.enemyWeakened + 0.2);
      }
      if (battle.enemyPacify >= battle.encounter.spareThreshold) {
        battle.spareable = true;
      }
    }

    battle.flavorText =
      gained > 0
        ? `* Usaste ${item.name}. Recuperaste ${gained} HP.`
        : `* Usaste ${item.name}. Tu HP ya estaba al máximo.`;
    battle.enemyBubbleText = pickEnemyTaunt(battle.encounter, state, battle.turnCount);
    battle.phase = 'dialogue';
    battle.phaseTimer = 1.25;
    return ['select', 'heal'];
  }

  if (battle.phase === 'mercy_select') {
    if (battle.subMenuIndex === 0) {
      if (battle.spareable) {
        battle.phase = 'victory_spare';
        battle.flavorText = `* ¡PERDONASTE a ${battle.encounter.name}! La Determinación Viral se disipa.\n* ${battle.encounter.spareDialog}`;
        battle.enemyBubbleText = battle.encounter.spareDialog;
        battle.phaseTimer = 1.5;
        return ['spare'];
      }
      const mercyBump = battle.encounter.id === 'toriel' ? 16 : 8;
      battle.enemyPacify += mercyBump;
      if (battle.enemyPacify >= battle.encounter.spareThreshold) {
        battle.spareable = true;
      }
      battle.flavorText = battle.spareable
        ? battle.encounter.spareReadyFlavor
        : `* Ofreciste PIEDAD a ${battle.encounter.name}. Aún no baja la guardia.`;
      battle.enemyBubbleText = pickEnemyTaunt(battle.encounter, state, battle.turnCount);
      battle.phase = 'dialogue';
      battle.phaseTimer = 1.15;
      return ['select'];
    }

    if (battle.subMenuIndex === 1 && battle.encounter.canFlee) {
      battle.phase = 'fled';
      battle.flavorText = '* Retrocediste del duelo hacia los arcos de las Ruinas...';
      battle.phaseTimer = 0.75;
      return ['flee'];
    }
  }

  return [];
}

function pushBullet(
  battle: BattleState,
  spec: Omit<BattleBullet, 'id' | 'age'>
): void {
  battle.bullets.push({
    ...spec,
    id: battle.nextBulletId++,
    age: 0,
  });
}

function spawnPatternBullets(battle: BattleState, tick: number): void {
  const { box, encounter, soulX, soulY } = battle;
  const baseDmg = Math.max(3, Math.round(encounter.atk * (1 - battle.enemyWeakened)));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;

  switch (encounter.pattern) {
    case 'dummy_cotton': {
      const fromLeft = tick % 2 === 0;
      const y = box.y + 18 + ((tick * 37) % Math.max(20, box.h - 36));
      pushBullet(battle, {
        kind: 'cotton',
        x: fromLeft ? box.x + 4 : box.x + box.w - 4,
        y,
        vx: (fromLeft ? 1 : -1) * (82 + (tick % 3) * 14),
        vy: Math.sin(tick * 1.1) * 24,
        radius: 7,
        damage: baseDmg,
        maxAge: 3.6,
        color: '#f5efe6',
      });
      break;
    }

    case 'froggit_flies': {
      const x = box.x + 20 + ((tick * 53) % (box.w - 40));
      const y = box.y + 6;
      const dx = soulX - x;
      const dy = soulY - y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = 92;
      pushBullet(battle, {
        kind: 'pellet',
        x,
        y,
        vx: (dx / dist) * spd,
        vy: (dy / dist) * spd,
        radius: 5,
        damage: baseDmg,
        maxAge: 3.4,
        color: '#ffffff',
      });
      break;
    }

    case 'amalgam_melt': {
      const cols = 2;
      for (let i = 0; i < cols; i++) {
        const x = box.x + 22 + (((tick * 47 + i * 97) % (box.w - 44)));
        pushBullet(battle, {
          kind: 'goo_drop',
          x,
          y: box.y + 4,
          vx: Math.sin(tick + i * 2) * 28,
          vy: 78 + (i * 22),
          radius: 7,
          damage: baseDmg,
          maxAge: 3.2,
          color: '#f4eee6',
        });
      }
      break;
    }

    case 'blook_tears': {
      for (let i = 0; i < 2; i++) {
        const x = box.x + 18 + (((tick * 61 + i * 113) % (box.w - 36)));
        pushBullet(battle, {
          kind: 'tear',
          x,
          y: box.y + 4,
          vx: (i === 0 ? -1 : 1) * 16,
          vy: 86 + (tick % 3) * 12,
          radius: 6,
          damage: baseDmg,
          maxAge: 3.0,
          color: '#d8e8ff',
        });
      }
      break;
    }

    case 'spider_web': {
      const lanes = [box.y + 34, box.y + 80, box.y + 126];
      const laneY = lanes[tick % lanes.length];
      const left = tick % 2 === 0;
      pushBullet(battle, {
        kind: 'web_orb',
        x: left ? box.x + 6 : box.x + box.w - 6,
        y: laneY,
        vx: (left ? 1 : -1) * 118,
        vy: 0,
        radius: 7,
        damage: baseDmg,
        maxAge: 2.8,
        color: '#e08cff',
      });
      if (tick % 3 === 0) {
        const otherY = lanes[(tick + 1) % lanes.length];
        pushBullet(battle, {
          kind: 'web_orb',
          x: left ? box.x + box.w - 6 : box.x + 6,
          y: otherY,
          vx: (left ? -1 : 1) * 95,
          vy: 0,
          radius: 6,
          damage: baseDmg,
          maxAge: 3.0,
          color: '#f5c2ff',
        });
      }
      break;
    }

    case 'toriel_flames': {
      const waveAngle = tick * 0.65;
      for (let side = -1; side <= 1; side += 2) {
        const startX = cx + side * (box.w * 0.44);
        const startY = box.y + 14 + ((tick * 29) % 52);
        const targetX = cx - side * 24 + Math.sin(waveAngle) * 32;
        const targetY = box.y + box.h - 14;
        const dx = targetX - startX;
        const dy = targetY - startY;
        const d = Math.hypot(dx, dy) || 1;
        const spd = 92;
        pushBullet(battle, {
          kind: 'fireball',
          x: startX,
          y: startY,
          vx: (dx / d) * spd,
          vy: (dy / d) * spd,
          radius: 7,
          damage: baseDmg,
          maxAge: 3.2,
          color: '#ffb454',
        });
      }
      break;
    }

    case 'flowey_roots': {
      const count = 4;
      const baseAngle = tick * 0.55;
      for (let i = 0; i < count; i++) {
        const angle = baseAngle + (i * Math.PI * 2) / count;
        const spawnR = Math.max(box.w, box.h) * 0.52;
        const x = Math.max(box.x + 4, Math.min(box.x + box.w - 4, cx + Math.cos(angle) * spawnR));
        const y = Math.max(box.y + 4, Math.min(box.y + box.h - 4, cy + Math.sin(angle) * spawnR));
        const dx = soulX - x;
        const dy = soulY - y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = 88 + (tick % 3) * 10;
        pushBullet(battle, {
          kind: i % 2 === 0 ? 'thorn' : 'pellet',
          x,
          y,
          vx: (dx / d) * spd,
          vy: (dy / d) * spd,
          radius: 6,
          damage: baseDmg,
          maxAge: 3.2,
          color: i % 2 === 0 ? '#ffcf56' : '#f4eee6',
        });
      }
      break;
    }
  }
}

function triggerInBoxResonance(
  battle: BattleState,
  state: WorldState,
  events: BattleStepEvent[]
): boolean {
  battle.resonanceCharge = Math.max(0, battle.resonanceCharge - 45);
  battle.resonancePulseTimer = 0.65;
  events.push('resonance');

  const radius = 84 + Math.min(76, state.soul.tier * 10);
  const route = state.soul.route;

  if (route === 'pacifist') {
    for (const b of battle.bullets) {
      if (b.convertedGreen || b.shattered) continue;
      const dist = Math.hypot(b.x - battle.soulX, b.y - battle.soulY);
      if (dist <= radius) {
        b.convertedGreen = true;
        b.kind = 'green_spark';
        b.color = '#4dff88';
        b.damage = 0;
        b.vx *= 0.35;
        b.vy *= 0.35;
        battle.bulletsConverted += 1;
      }
    }
    state.soul.hp = Math.min(state.soul.maxHp, state.soul.hp + 4);
    battle.enemyPacify += 18;
    if (battle.enemyPacify >= battle.encounter.spareThreshold) {
      battle.spareable = true;
    }
    events.push('heal');
    return false;
  }

  if (route === 'genocide') {
    let shatteredNow = 0;
    for (const b of battle.bullets) {
      if (b.shattered || b.convertedGreen) continue;
      const dist = Math.hypot(b.x - battle.soulX, b.y - battle.soulY);
      if (dist <= radius) {
        b.shattered = true;
        b.kind = 'crimson_shard';
        b.color = '#ff2442';
        b.damage = 0;
        const dx = b.x - battle.soulX;
        const dy = b.y - battle.soulY;
        const d = Math.hypot(dx, dy) || 1;
        b.vx = (dx / d) * 180;
        b.vy = (dy / d) * 180;
        b.maxAge = b.age + 0.35;
        battle.bulletsShattered += 1;
        shatteredNow += 1;
      }
    }
    const mult = computeBattleSoulMultiplier(state.soul);
    const counterDmg = Math.max(
      14,
      Math.round((16 + state.soul.tier * 10 + shatteredNow * 4) * mult * 0.65)
    );
    battle.enemyHp = Math.max(0, battle.enemyHp - counterDmg);
    battle.lastDamageDealt = counterDmg;
    battle.enemyShakeTimer = 0.4;
    battle.slashAnimTimer = 0.4;
    events.push('slash');
    if (battle.enemyHp <= 0) {
      battle.phase = 'victory_kill';
      battle.bullets = [];
      battle.box = { ...BATTLE_MENU_BOX };
      battle.flavorText = `* ¡La Resonancia Carmesí pulverizó a ${battle.encounter.name} por ${counterDmg} de daño!\n* ${battle.encounter.killDialog}`;
      battle.enemyBubbleText = battle.encounter.killDialog;
      battle.phaseTimer = 1.4;
      return true;
    }
    return false;
  }

  // Neutral: slow nearby bullets by 65% and grant crimson ward invulnerability
  for (const b of battle.bullets) {
    if (b.convertedGreen || b.shattered) continue;
    const dist = Math.hypot(b.x - battle.soulX, b.y - battle.soulY);
    if (dist <= radius) {
      b.vx *= 0.35;
      b.vy *= 0.35;
    }
  }
  battle.soulInvuln = Math.max(battle.soulInvuln, 1.1);
  return false;
}

export function stepBattle(
  battle: BattleState,
  state: WorldState,
  dt: number,
  input: { moveX: number; moveY: number; resonancePressed: boolean }
): {
  finished: boolean;
  outcome?: 'spare' | 'kill' | 'flee' | 'defeat';
  events: BattleStepEvent[];
} {
  const events: BattleStepEvent[] = [];
  if (!battle.active) {
    return { finished: true, events };
  }

  const clampedDt = Math.max(0, Math.min(0.1, dt));
  battle.slashAnimTimer = Math.max(0, battle.slashAnimTimer - clampedDt);
  battle.enemyShakeTimer = Math.max(0, battle.enemyShakeTimer - clampedDt);
  battle.soulInvuln = Math.max(0, battle.soulInvuln - clampedDt);
  battle.resonancePulseTimer = Math.max(0, battle.resonancePulseTimer - clampedDt);

  if (
    battle.phase === 'victory_spare' ||
    battle.phase === 'victory_kill' ||
    battle.phase === 'fled' ||
    battle.phase === 'defeat'
  ) {
    battle.phaseTimer -= clampedDt;
    if (battle.phaseTimer <= 0) {
      battle.active = false;
      const outcome =
        battle.phase === 'victory_spare'
          ? 'spare'
          : battle.phase === 'victory_kill'
          ? 'kill'
          : battle.phase === 'fled'
          ? 'flee'
          : 'defeat';
      return { finished: true, outcome, events };
    }
    return { finished: false, events };
  }

  if (battle.phase === 'fight_bar' && !battle.fightBarStopped) {
    battle.fightBarPos += battle.fightBarSpeed * clampedDt;
    if (battle.fightBarPos >= 1) {
      battle.fightBarPos = 1;
      battle.fightBarSpeed = -Math.abs(battle.fightBarSpeed);
    } else if (battle.fightBarPos <= 0) {
      battle.fightBarPos = 0;
      battle.fightBarSpeed = Math.abs(battle.fightBarSpeed);
    }
    return { finished: false, events };
  }

  if (battle.phase === 'dialogue') {
    battle.phaseTimer -= clampedDt;
    if (battle.phaseTimer <= 0) {
      enterEnemyTurn(battle);
    }
    return { finished: false, events };
  }

  if (battle.phase !== 'enemy_turn') {
    return { finished: false, events };
  }

  // --- Enemy Turn (Live Bullet-Hell Box) ---
  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }

  const speedBonus = 1 + Math.min(0.35, (state.soul.tier - 1) * 0.05);
  battle.soulX += mx * SOUL_MOVE_SPEED * speedBonus * clampedDt;
  battle.soulY += my * SOUL_MOVE_SPEED * speedBonus * clampedDt;

  const pad = 12;
  battle.soulX = Math.max(
    battle.box.x + pad,
    Math.min(battle.box.x + battle.box.w - pad, battle.soulX)
  );
  battle.soulY = Math.max(
    battle.box.y + pad,
    Math.min(battle.box.y + battle.box.h - pad, battle.soulY)
  );

  // Passive Alma de las Almas Resonance charge (faster at higher tiers)
  battle.resonanceCharge = Math.min(
    100,
    battle.resonanceCharge + (6.5 + state.soul.tier * 2.2) * clampedDt
  );

  if (input.resonancePressed && battle.resonanceCharge >= 45) {
    const killed = triggerInBoxResonance(battle, state, events);
    if (killed) {
      return { finished: false, events };
    }
  }

  battle.enemyTurnTimer += clampedDt;
  const spawnInterval =
    battle.encounter.pattern === 'flowey_roots'
      ? 0.42
      : battle.encounter.pattern === 'toriel_flames'
      ? 0.36
      : 0.44;
  const expectedTick = Math.floor(battle.enemyTurnTimer / spawnInterval);
  while (battle.patternTick < expectedTick && battle.enemyTurnTimer < battle.enemyTurnDuration - 0.45) {
    battle.patternTick += 1;
    spawnPatternBullets(battle, battle.patternTick);
  }

  const lowHpMercy =
    Boolean(battle.encounter.mercyCurveOnLowHp) &&
    state.soul.route !== 'genocide' &&
    state.soul.hp <= state.soul.maxHp * 0.25;

  let grazedThisStep = false;
  const survivors: BattleBullet[] = [];

  for (const b of battle.bullets) {
    b.age += clampedDt;
    if (b.age >= b.maxAge) continue;

    // Toriel-style low-HP mercy curve: flames steer cleanly away from Frisk
    if (lowHpMercy && !b.convertedGreen && !b.shattered) {
      const dx = b.x - battle.soulX;
      const dy = b.y - battle.soulY;
      const dist = Math.hypot(dx, dy);
      if (dist < 62 && dist > 0.001) {
        b.curveAway = true;
        const push = 240 * clampedDt;
        b.vx += (dx / dist) * push;
        b.vy += (dy / dist) * push;
      }
    }

    b.x += b.vx * clampedDt;
    b.y += b.vy * clampedDt;

    // Cull bullets well outside the arena box
    if (
      b.x < battle.box.x - 24 ||
      b.x > battle.box.x + battle.box.w + 24 ||
      b.y < battle.box.y - 24 ||
      b.y > battle.box.y + battle.box.h + 24
    ) {
      continue;
    }

    if (b.shattered) {
      survivors.push(b);
      continue;
    }

    const dist = Math.hypot(b.x - battle.soulX, b.y - battle.soulY);

    if (b.convertedGreen) {
      if (dist < b.radius + SOUL_HIT_RADIUS + 4) {
        state.soul.hp = Math.min(state.soul.maxHp, state.soul.hp + 2);
        events.push('heal');
        continue;
      }
      survivors.push(b);
      continue;
    }

    if (dist < b.radius + SOUL_HIT_RADIUS) {
      if (battle.soulInvuln <= 0) {
        const armorDef = ARMOR_STATS[state.soul.armorId]?.defBonus ?? 3;
        const reduction = (state.soul.baseDef + armorDef) * 0.22 + (state.soul.tier - 1) * 0.7;
        let dmg = Math.max(1, Math.round(b.damage - reduction));
        if (lowHpMercy && state.soul.hp - dmg < 1) {
          dmg = Math.max(0, state.soul.hp - 1);
        }
        if (dmg > 0) {
          state.soul.hp = Math.max(0, state.soul.hp - dmg);
          battle.soulInvuln = 0.85;
          events.push('hit');
        }
        if (state.soul.hp <= 0) {
          battle.phase = 'defeat';
          battle.bullets = [];
          battle.box = { ...BATTLE_MENU_BOX };
          battle.flavorText = '* Tu Alma se quebró... pero la Determinación aún late en las cenizas.';
          battle.phaseTimer = 1.4;
          return { finished: false, events };
        }
        continue;
      }
    } else if (dist < b.radius + SOUL_GRAZE_RADIUS) {
      battle.resonanceCharge = Math.min(
        100,
        battle.resonanceCharge + (20 + state.soul.tier * 3.5) * clampedDt
      );
      grazedThisStep = true;
    }

    survivors.push(b);
  }

  battle.bullets = survivors;
  if (grazedThisStep) {
    events.push('graze');
  }

  if (battle.enemyTurnTimer >= battle.enemyTurnDuration) {
    battle.bullets = [];
    battle.box = { ...BATTLE_MENU_BOX };
    battle.phase = 'player_menu';
    battle.enemyBubbleText = null;
    battle.flavorText = pickNextFlavor(battle);
  }

  return { finished: false, events };
}
