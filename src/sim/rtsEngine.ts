import {
  ITEMS_CATALOG,
  SAVE_STORAGE_KEY,
  STRUCTURE_CATALOG,
  UNIT_ARCHETYPES,
} from '../core/constants.ts';
import type { SeededRng } from '../core/rng.ts';
import type {
  ChamberId,
  CorridorSpec,
  Faction,
  InteractableState,
  RtsOrderMode,
  SaveSnapshot,
  StructureState,
  StructureType,
  UnitKind,
  UnitState,
  Vec2,
  WorldState,
} from '../core/types.ts';
import {
  CHAMBER_SPECS,
  getChamberAt,
  getCorridorWaypoint,
  getGroundElevation,
  getNextChamberStep,
  resolveWalkableMove,
} from '../data/chambers.ts';
import { damageHive, purifyArea } from './infection.ts';
import {
  applyRouteShift,
  applyUnitDeath,
  getEffectiveAtk,
  getEffectiveDef,
  syncSoulTier,
} from './soulEngine.ts';

function makeUnit(
  id: string,
  kind: UnitKind,
  faction: Faction,
  chamberId: ChamberId,
  x: number,
  z: number,
  overrides?: Partial<UnitState>
): UnitState {
  const arch = UNIT_ARCHETYPES[kind];
  const y = CHAMBER_SPECS[chamberId].bounds.y;
  return {
    id,
    kind,
    name: overrides?.name ?? arch.name,
    faction,
    chamberId,
    pos: { x, y, z },
    vel: { x: 0, z: 0 },
    facing: 0,
    hp: arch.maxHp,
    maxHp: arch.maxHp,
    atk: arch.atk,
    speed: arch.speed,
    range: arch.range,
    radius: arch.radius,
    determinationLoad: faction === 'infected' ? 100 : 0,
    morale: 85,
    alive: true,
    spared: false,
    recruited: false,
    isBoss: Boolean(arch.isBoss),
    encounterId: arch.encounterId,
    state: 'idle',
    orderTarget: null,
    targetUnitId: null,
    attackCooldown: 0.4,
    hitFlash: 0,
    purifyFlash: 0,
    speechText: null,
    speechTimer: 0,
    animPhase: (x * 0.37 + z * 0.23) % (Math.PI * 2),
    ...overrides,
  };
}

/**
 * Richly populates all 8 Ruins chambers with iconic NPCs, defenders, civilians,
 * bosses, and Viral Determination Amalgamations.
 */
export function createInitialUnits(): UnitState[] {
  return [
    // 1. Flowerbed — initial Flowey sprout near flowers (non-blocking)
    makeUnit('unit_flowey_sprout_0', 'flowey_sprout', 'infected', 'flowerbed', -51.0, 20.5, {
      attackCooldown: 2.8,
    }),

    // 2. Entrance — Dummy Amalgam (boss), 1 Froggit, 1 Whimsun
    makeUnit('unit_dummy_amalgam', 'dummy_amalgam', 'infected', 'entrance', -31.0, 13.5, {
      isBoss: true,
      encounterId: 'dummy_amalgam',
      state: 'guard',
    }),
    makeUnit('unit_entrance_froggit', 'froggit', 'ally', 'entrance', -35.5, 18.5, {
      state: 'guard',
    }),
    makeUnit('unit_entrance_whimsun', 'whimsun', 'civilian', 'entrance', -28.0, 18.5, {
      state: 'idle',
    }),

    // 3. Spikes — 2 infected, 1 trapped Moldsmal
    makeUnit('unit_spikes_amalgam_1', 'amalgam_froggit', 'infected', 'spikes', -33.0, -11.0, {
      state: 'guard',
    }),
    makeUnit('unit_spikes_amalgam_2', 'amalgam_ooze', 'infected', 'spikes', -36.0, -9.0, {
      state: 'guard',
    }),
    makeUnit('unit_spikes_moldsmal', 'moldsmal', 'civilian', 'spikes', -27.5, -14.5, {
      determinationLoad: 24,
      state: 'idle',
    }),

    // 4. Froggit Hall — Froggit Anciano, 2 Froggits, 2 Whimsuns, 1 Vegetoid, 1 Loox
    makeUnit('unit_froggit_elder', 'froggit', 'ally', 'froggit_hall', -6.5, 15.5, {
      name: 'Froggit Anciano',
      maxHp: 90,
      hp: 90,
      state: 'guard',
    }),
    makeUnit('unit_hall_froggit_1', 'froggit', 'ally', 'froggit_hall', -1.5, 14.0, {
      state: 'guard',
    }),
    makeUnit('unit_hall_froggit_2', 'froggit', 'ally', 'froggit_hall', -2.5, 19.0, {
      state: 'guard',
    }),
    makeUnit('unit_hall_whimsun_1', 'whimsun', 'civilian', 'froggit_hall', -8.0, 19.5),
    makeUnit('unit_hall_whimsun_2', 'whimsun', 'civilian', 'froggit_hall', 2.0, 18.0),
    makeUnit('unit_hall_vegetoid', 'vegetoid', 'ally', 'froggit_hall', -4.0, 12.5, {
      state: 'heal',
    }),
    makeUnit('unit_hall_loox', 'loox', 'ally', 'froggit_hall', 2.5, 14.5, {
      state: 'guard',
    }),

    // 5. Napstablook — Napstablook (boss_neutral) + 1 amalgam_stalker
    makeUnit('unit_napstablook', 'napstablook', 'boss_neutral', 'napstablook', -4.0, -12.5, {
      isBoss: true,
      encounterId: 'napstablook',
      determinationLoad: 0,
      state: 'idle',
    }),
    makeUnit('unit_blook_stalker', 'amalgam_stalker', 'infected', 'napstablook', -10.0, -9.5, {
      state: 'guard',
    }),

    // 6. Spider Sale — Spider Envoy (boss_neutral), 2 Spiders, 2 infected attacking the corner
    makeUnit('unit_spider_envoy', 'spider_envoy', 'boss_neutral', 'spider_sale', -1.5, 41.5, {
      isBoss: true,
      encounterId: 'spider_envoy',
      state: 'guard',
    }),
    makeUnit('unit_spider_1', 'spider', 'ally', 'spider_sale', 1.5, 40.0, { state: 'guard' }),
    makeUnit('unit_spider_2', 'spider', 'ally', 'spider_sale', -3.5, 37.5, { state: 'guard' }),
    makeUnit('unit_spider_amalgam_1', 'amalgam_froggit', 'infected', 'spider_sale', -8.5, 40.5, {
      state: 'attack',
    }),
    makeUnit('unit_spider_amalgam_2', 'amalgam_ooze', 'infected', 'spider_sale', -7.5, 44.0, {
      state: 'attack',
    }),

    // 7. Balcony — Amalgam Colossus (boss), 2 amalgam_stalker, 1 flowey_sprout, 1 Moldsmal & 1 Loox holding the line
    makeUnit('unit_balcony_colossus', 'amalgam_colossus', 'infected', 'balcony', 25.5, -3.5, {
      isBoss: true,
      encounterId: 'amalgam_scout',
      state: 'guard',
    }),
    makeUnit('unit_balcony_stalker_1', 'amalgam_stalker', 'infected', 'balcony', 22.0, -6.0, {
      state: 'attack',
    }),
    makeUnit('unit_balcony_stalker_2', 'amalgam_stalker', 'infected', 'balcony', 28.0, -1.5, {
      state: 'attack',
    }),
    makeUnit('unit_balcony_sprout', 'flowey_sprout', 'infected', 'balcony', 29.0, 6.5, {
      state: 'attack',
    }),
    makeUnit('unit_balcony_moldsmal', 'moldsmal', 'ally', 'balcony', 20.5, 5.5, {
      state: 'guard',
    }),
    makeUnit('unit_balcony_loox', 'loox', 'ally', 'balcony', 22.0, 10.5, {
      state: 'guard',
    }),

    // 8. Toriel Home — Toriel (boss_neutral), 2 toriel_guard, 2 Whimsun civilians sheltering near Home
    makeUnit('unit_toriel', 'toriel', 'boss_neutral', 'toriel_home', 56.0, 2.0, {
      isBoss: true,
      encounterId: 'toriel',
      state: 'guard',
    }),
    makeUnit('unit_home_guard_1', 'toriel_guard', 'ally', 'toriel_home', 46.0, -1.5, {
      state: 'guard',
    }),
    makeUnit('unit_home_guard_2', 'toriel_guard', 'ally', 'toriel_home', 46.0, 5.5, {
      state: 'guard',
    }),
    makeUnit('unit_home_whimsun_1', 'whimsun', 'civilian', 'toriel_home', 51.0, 7.5, {
      state: 'idle',
    }),
    makeUnit('unit_home_whimsun_2', 'whimsun', 'civilian', 'toriel_home', 53.0, -4.5, {
      state: 'idle',
    }),
  ];
}

function findRaisedSpikeCorridorAt(
  x: number,
  z: number,
  corridors: CorridorSpec[]
): CorridorSpec | null {
  for (const c of corridors) {
    if (!c.hasSpikeGate || !c.spikesRaised) continue;
    if (
      x >= c.x - c.w / 2 &&
      x <= c.x + c.w / 2 &&
      z >= c.z - c.d / 2 &&
      z <= c.z + c.d / 2
    ) {
      return c;
    }
  }
  return null;
}

function isInfectedSlowedByWeb(state: WorldState, pos: Vec2): boolean {
  const range = STRUCTURE_CATALOG.web_beacon.range;
  const r2 = range * range;
  for (const s of state.structures) {
    if (!s.active || s.hp <= 0 || s.type !== 'web_beacon') continue;
    const dx = pos.x - s.pos.x;
    const dz = pos.z - s.pos.z;
    if (dx * dx + dz * dz <= r2) return true;
  }
  return false;
}

function moveUnitToward(
  unit: UnitState,
  dest: Vec2,
  state: WorldState,
  dt: number,
  speedMult = 1.0
): void {
  if (unit.speed <= 0) return;

  const curChamber = unit.chamberId;
  const destChamber = getChamberAt(dest.x, dest.z);
  let waypoint: Vec2 = dest;

  if (curChamber !== destChamber) {
    const nextStep = getNextChamberStep(curChamber, destChamber);
    const cor = state.corridors.find(
      (c) =>
        (c.from === curChamber && c.to === nextStep) ||
        (c.to === curChamber && c.from === nextStep)
    );
    const corCenter = getCorridorWaypoint(curChamber, nextStep, state.corridors);
    const distToCor = Math.hypot(corCenter.x - unit.pos.x, corCenter.z - unit.pos.z);

    // If infected tries to traverse a raised spike gate, hold at gate and suffer spike damage
    if (unit.faction === 'infected' && cor?.hasSpikeGate && cor.spikesRaised && distToCor < 4.8) {
      unit.vel.x = 0;
      unit.vel.z = 0;
      unit.hp -= 20 * dt;
      unit.hitFlash = Math.max(unit.hitFlash, 0.2);
      if (unit.hp <= 0) {
        applyUnitDeath(state, unit, false);
      }
      return;
    }

    if (distToCor < 2.2) {
      const nextBounds = CHAMBER_SPECS[nextStep].bounds;
      waypoint = { x: nextBounds.x, z: nextBounds.z };
    } else {
      waypoint = corCenter;
    }
  }

  const dx = waypoint.x - unit.pos.x;
  const dz = waypoint.z - unit.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.08) {
    unit.vel.x = 0;
    unit.vel.z = 0;
    return;
  }

  let dirX = dx / dist;
  let dirZ = dz / dist;

  // Light separation from neighboring alive units to prevent ugly stacking
  let sepX = 0;
  let sepZ = 0;
  for (const other of state.units) {
    if (!other.alive || other.id === unit.id) continue;
    const odx = unit.pos.x - other.pos.x;
    const odz = unit.pos.z - other.pos.z;
    const minDist = (unit.radius + other.radius) * 0.92;
    const d2 = odx * odx + odz * odz;
    if (d2 > 0.0001 && d2 < minDist * minDist) {
      const d = Math.sqrt(d2);
      const push = (minDist - d) / minDist;
      sepX += (odx / d) * push * 0.85;
      sepZ += (odz / d) * push * 0.85;
    }
  }

  dirX += sepX;
  dirZ += sepZ;
  const norm = Math.hypot(dirX, dirZ) || 1;
  dirX /= norm;
  dirZ /= norm;

  const effSpeed = unit.speed * speedMult;
  const stepDist = Math.min(dist, effSpeed * dt);
  const desired: Vec2 = {
    x: unit.pos.x + dirX * stepDist,
    z: unit.pos.z + dirZ * stepDist,
  };

  // Physically block & damage infected trying to enter a raised spike corridor
  if (unit.faction === 'infected') {
    const spikeCor = findRaisedSpikeCorridorAt(desired.x, desired.z, state.corridors);
    if (spikeCor) {
      unit.vel.x = 0;
      unit.vel.z = 0;
      unit.hp -= 24 * dt;
      unit.hitFlash = Math.max(unit.hitFlash, 0.25);
      if (unit.hp <= 0) {
        applyUnitDeath(state, unit, false);
      }
      return;
    }
  }

  const margin = Math.max(0.65, unit.radius * 0.85);
  const resolved = resolveWalkableMove(
    { x: unit.pos.x, z: unit.pos.z },
    desired,
    state.corridors,
    margin
  );

  unit.vel.x = (resolved.x - unit.pos.x) / Math.max(dt, 0.001);
  unit.vel.z = (resolved.z - unit.pos.z) / Math.max(dt, 0.001);
  unit.pos.x = resolved.x;
  unit.pos.z = resolved.z;
  unit.pos.y = getGroundElevation(resolved.x, resolved.z, state.corridors);
  unit.chamberId = getChamberAt(resolved.x, resolved.z);

  if (Math.hypot(unit.vel.x, unit.vel.z) > 0.15) {
    unit.facing = Math.atan2(unit.vel.x, unit.vel.z);
  }
}

function findNearestUnit(
  state: WorldState,
  origin: Vec2,
  maxDist: number,
  predicate: (u: UnitState) => boolean
): UnitState | null {
  let best: UnitState | null = null;
  let bestD2 = maxDist * maxDist;
  for (const u of state.units) {
    if (!u.alive || !predicate(u)) continue;
    const dx = u.pos.x - origin.x;
    const dz = u.pos.z - origin.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = u;
    }
  }
  return best;
}

function stepStructures(state: WorldState, dt: number, rng: SeededRng): void {
  for (const s of state.structures) {
    if (!s.active || s.hp <= 0) continue;
    const spec = STRUCTURE_CATALOG[s.type];
    const levelMult = 1 + (s.level - 1) * 0.45;
    s.pulseTimer -= dt;

    if (s.type === 'purification_hearth') {
      const ch = state.chambers[s.chamberId];
      if (ch && ch.infection > 0) {
        ch.infection = Math.max(0, ch.infection - 2.8 * levelMult * dt);
      }
      if (s.pulseTimer <= 0) {
        s.pulseTimer = 2.4;
        purifyArea(state, { x: s.pos.x, z: s.pos.z }, spec.range, 16 * levelMult);
        state.pendingEvents.push({
          type: 'purify_burst',
          pos: { ...s.pos },
          radius: spec.range * 0.45,
        });
      }
    } else if (s.type === 'spike_ward') {
      if (s.pulseTimer <= 0) {
        s.pulseTimer = 1.15;
        const r2 = spec.range * spec.range;
        const dmg = Math.round(18 * levelMult);
        for (const u of state.units) {
          if (!u.alive || u.faction !== 'infected') continue;
          const dx = u.pos.x - s.pos.x;
          const dz = u.pos.z - s.pos.z;
          if (dx * dx + dz * dz <= r2) {
            u.hp -= dmg;
            u.hitFlash = 0.3;
            state.pendingEvents.push({
              type: 'damage_number',
              pos: { x: u.pos.x, y: u.pos.y + 1.2, z: u.pos.z },
              value: dmg,
              color: '#c89bff',
            });
            if (u.hp <= 0) {
              applyUnitDeath(state, u, false);
            }
          }
        }
      }
    } else if (s.type === 'web_beacon') {
      if (s.pulseTimer <= 0) {
        s.pulseTimer = 14.0 / levelMult;
        const friendlySpiders = state.units.filter(
          (u) => u.alive && u.kind === 'spider' && u.faction === 'ally'
        ).length;
        if (friendlySpiders < 6) {
          const angle = rng.range(0, Math.PI * 2);
          const raw = { x: s.pos.x + Math.cos(angle) * 1.8, z: s.pos.z + Math.sin(angle) * 1.8 };
          const safe = resolveWalkableMove({ x: s.pos.x, z: s.pos.z }, raw, state.corridors, 0.75);
          const spider = makeUnit(
            `spider_${state.nextEntityId++}`,
            'spider',
            'ally',
            getChamberAt(safe.x, safe.z),
            safe.x,
            safe.z,
            { recruited: true, state: 'guard' }
          );
          spider.pos.y = getGroundElevation(safe.x, safe.z, state.corridors);
          state.units.push(spider);
        }
      }
    } else if (s.type === 'crimson_pyre') {
      if (s.pulseTimer <= 0) {
        s.pulseTimer = 1.4;
        const r2 = spec.range * spec.range;
        const dmg = Math.round(25 * levelMult);
        let hits = 0;
        for (const u of state.units) {
          if (!u.alive || u.faction !== 'infected' || hits >= 3) continue;
          const dx = u.pos.x - s.pos.x;
          const dz = u.pos.z - s.pos.z;
          if (dx * dx + dz * dz <= r2) {
            hits += 1;
            u.hp -= dmg;
            u.hitFlash = 0.35;
            state.soul.power += 4 * levelMult;
            state.pendingEvents.push({
              type: 'damage_number',
              pos: { x: u.pos.x, y: u.pos.y + 1.3, z: u.pos.z },
              value: dmg,
              color: '#ff2442',
            });
            if (u.hp <= 0) {
              applyUnitDeath(state, u, false);
            }
          }
        }
      }
    }
  }
}

interface ChatterSet {
  pacifist: readonly string[];
  neutral: readonly string[];
  genocide: readonly string[];
  purified?: readonly string[];
}

const AMBIENT_CHATTER: Partial<Record<UnitKind, ChatterSet>> = {
  froggit: {
    pacifist: [
      'Ribbit... tu alma brilla rojo sobre rojo. Me da paz.',
      'Ribbit, las piedras dejaron de temblar cuando pasaste.',
      'Meow... digo, ribbit. Qué alivio tenerte aquí.',
    ],
    neutral: [
      'Ribbit... las paredes de las Ruinas están tibias hoy.',
      'Ribbit. Nunca había visto un alma tan densa...',
      'A veces el polvo del suelo parece respirar, ribbit.',
    ],
    genocide: [
      'Ribbit... no me mires con esa luz roja...',
      '...el pasillo se quedó demasiado silencioso...',
      'Ribbit... por favor, sigue de largo.',
    ],
    purified: [
      'Ribbit~ el musgo volvió a oler a lluvia antigua.',
      'Ribbit, ahora puedo saltar sin sentir calor extraño.',
    ],
  },
  whimsun: {
    pacifist: [
      '*susurro*... tu alma es como una manta tibia...',
      'Gracias por no asustarme... me siento mejor.',
      'Tal vez hoy no tenga que esconderme...',
    ],
    neutral: [
      'Lo siento, lo siento... solo busco una antorcha...',
      '¿Escuchaste eso? Algo gotea en el otro pasillo...',
      '*aletea nerviosamente*... qué miedo...',
    ],
    genocide: [
      '¡Lo siento! ¡Por favor no me borres!',
      '¡Esa luz carmesí quema el aire...!',
      '*tiembla en un rincón*... nadie viene...',
    ],
    purified: [
      '*susurro*... qué alivio respirar aire limpio otra vez...',
      'Las antorchas brillan tan bonitas ahora...',
    ],
  },
  vegetoid: {
    pacifist: [
      'Come tus verduras... ¡y comparte tu calma con las Ruinas!',
      'Las raíces bajo las losas vuelven a sentirse frescas.',
    ],
    neutral: [
      'Come tus verduras... ayudan a no derretirse.',
      'La tierra morada se siente demasiado caliente hoy.',
    ],
    genocide: [
      'No soy comida... ¡aléjate de mí!',
      'Hasta las hojas secas te temen...',
    ],
  },
  moldsmal: {
    pacifist: [
      '*blub...* *se bambolea con alivio*',
      '*blub~* *gelatina tibia y tranquila*',
    ],
    neutral: [
      '*blub...* *se encoge ante la humedad*',
      '*tiembla suavemente sobre las losas*',
    ],
    genocide: [
      '*blub...* *intenta volverse invisible*',
      '*se queda inmóvil de terror*',
    ],
  },
  loox: {
    pacifist: [
      'No me mires mal... aunque confieso que tu alma impone respeto.',
      'Con esa luz cuidándonos, ningún pasillo caerá.',
    ],
    neutral: [
      'No me mires mal. Vigilo el corredor por si viene otra oleada.',
      'Algo blanco se arrastra tras los arcos...',
    ],
    genocide: [
      '¡Te estoy vigilando! ¡No des un paso más!',
      'Ese rojo sobre rojo... no es humano.',
    ],
  },
  spider: {
    pacifist: [
      'Ahuhu~ nuestra seda aguanta firme gracias a ti.',
      '¡Donas calientitas para celebrar tu paso!',
    ],
    neutral: [
      'Ahuhu~ tejemos más rápido antes de que llegue la plaga.',
      '¿Un poquito de sidra para calmar el alma?',
    ],
    genocide: [
      '¡Hermanas, suban a las vigas! ¡Viene con polvo en las manos!',
      'La seda se eriza cuando pasas...',
    ],
  },
  toriel_guard: {
    pacifist: [
      'Tu presencia reconforta el Hogar, pequeño viajero.',
      'Mientras arda esta llama y tu alma brille, resistiremos.',
    ],
    neutral: [
      'El Hogar de Toriel es el último muro ante la plaga.',
      'Mantén el fuego vivo; las Amalgamas temen la claridad.',
    ],
    genocide: [
      '¡Alto ahí! ¡No mancillarás el Hogar de la Señora Toriel!',
      'Tu aura apesta a polvo y ceniza...',
    ],
  },
  napstablook: {
    pacifist: [
      'oh... hola... tu alma suena como un acorde suave...',
      'hice una canción sobre el viento morado... gracias por quedarte...',
      'los fantasmas no podemos derretirnos... pero igual me alegra verte bien...',
    ],
    neutral: [
      'oh... solo estaba flotando un rato...',
      'los fantasmas no nos derretimos... supongo que es suerte...',
      'a veces se escuchan voces raras desde los pasillos... mejor pongo música...',
    ],
    genocide: [
      'oh... tu alma se siente tan fría hoy...',
      'voy a hacerme a un lado... no quiero estorbar...',
      '...la música dejó de sonar bien...',
    ],
  },
  spider_envoy: {
    pacifist: [
      'Ahuhu~ el negocio prospera cuando el cliente tiene buen corazón.',
      'La seda vibra con armonía desde que llegaste, cariño.',
    ],
    neutral: [
      'Ahuhu~ incluso en medio de una plaga, la repostería no cierra.',
      'Cada moneda de oro ayuda a reforzar las redes del salón.',
    ],
    genocide: [
      'Ahuhu... qué sonrisa tan helada traes hoy...',
      'Mis arañitas susurran que tu camino huele a polvo.',
    ],
  },
  toriel: {
    pacifist: [
      'Que esta luz cálida cuide a cada alma en las Ruinas...',
      'Tu determinación no hiere, mi niño... nos sostiene.',
      'Cuando estés listo, hablaremos junto a la Puerta Pesada.',
    ],
    neutral: [
      'Por favor... que los demás logren llegar al Hogar a salvo.',
      '¿Cuántos niños más tendrán que cargar un destino así?',
      'El fuego del hogar todavía resiste la marea blanca.',
    ],
    genocide: [
      'No te acerques a quienes aún respiran aquí...',
      'Mirar esa alma roja sobre roja me hiela el corazón.',
      'Si cruzas hacia la Puerta, tendrás que enfrentarme primero.',
    ],
  },
};

const ELDER_FROGGIT_CHATTER: ChatterSet = {
  pacifist: [
    'Ribbit... nunca creí ver la Determinación sanar en lugar de fundir.',
    'Las Ruinas recuerdan tu paso con gratitud, pequeño.',
  ],
  neutral: [
    'Ribbit. Antes la Determinación descansaba quieta dentro de las almas...',
    'Si te acercas, ribbit, puedo contarte lo que sé de estas piedras.',
  ],
  genocide: [
    'Ribbit... tus pasos suenan demasiado pesados sobre la piedra antigua.',
    'Las hojas rojas caen más rápido cuando caminas por aquí...',
  ],
};

const AMALGAM_WHISPERS: readonly string[] = [
  '...no puedo soltarme...',
  '...hace demasiado calor...',
  '...¿ese rojo... duele?...',
  '...es... mi voz... o la tuya?...',
  '...no recuerdo mi nombre...',
  '...quédate... fúndete conmigo...',
  '...*ríe sin boca*...',
];

const FLOWEY_SPROUT_WHISPERS: readonly string[] = [
  '*je je... qué alma tan ridícula...*',
  '...el polen ya no obedece...',
  '*mira cómo se derriten...*',
];

function pickAmbientLine(state: WorldState, unit: UnitState, rng: SeededRng): string | null {
  if (unit.faction === 'infected') {
    if (unit.kind === 'flowey_sprout') {
      return rng.pick(FLOWEY_SPROUT_WHISPERS);
    }
    return rng.pick(AMALGAM_WHISPERS);
  }

  const ch = state.chambers[unit.chamberId];
  const set = unit.id === 'unit_froggit_elder' ? ELDER_FROGGIT_CHATTER : AMBIENT_CHATTER[unit.kind];
  if (!set) return null;

  const route = state.soul.route;
  if (route === 'genocide') {
    return rng.pick(set.genocide);
  }
  if (ch?.purified && set.purified && rng.next() < 0.55) {
    return rng.pick(set.purified);
  }
  if (route === 'pacifist') {
    return rng.pick(set.pacifist);
  }
  return rng.pick(set.neutral);
}

function stepAmbientPacing(
  unit: UnitState,
  state: WorldState,
  dt: number,
  anchor: Vec2,
  maxRadius: number,
  speedMult: number,
  bursty = false
): void {
  if (unit.speed <= 0) return;

  // Periodic pause/burst rhythm so creatures feel alive rather than robotic
  const wave = Math.sin(unit.animPhase * (bursty ? 0.58 : 0.34) + unit.pos.x * 0.2);
  if (bursty ? wave < 0.52 : wave < -0.15) {
    unit.vel.x = 0;
    unit.vel.z = 0;
    return;
  }

  const angle = unit.animPhase * 0.27 + (unit.id.charCodeAt(unit.id.length - 1) % 7) * 0.9;
  const target: Vec2 = {
    x: anchor.x + Math.cos(angle) * maxRadius,
    z: anchor.z + Math.sin(angle * 0.85) * maxRadius,
  };

  const dx = target.x - unit.pos.x;
  const dz = target.z - unit.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) {
    unit.vel.x = 0;
    unit.vel.z = 0;
    return;
  }

  const step = Math.min(dist, unit.speed * speedMult * dt);
  const desired: Vec2 = {
    x: unit.pos.x + (dx / dist) * step,
    z: unit.pos.z + (dz / dist) * step,
  };

  // Never drift outside the unit's home chamber during ambient pacing
  const bounds = CHAMBER_SPECS[unit.chamberId].bounds;
  const pad = 2.0;
  if (
    desired.x < bounds.x - bounds.w / 2 + pad ||
    desired.x > bounds.x + bounds.w / 2 - pad ||
    desired.z < bounds.z - bounds.d / 2 + pad ||
    desired.z > bounds.z + bounds.d / 2 - pad
  ) {
    unit.vel.x = 0;
    unit.vel.z = 0;
    return;
  }

  const resolved = resolveWalkableMove(
    { x: unit.pos.x, z: unit.pos.z },
    desired,
    state.corridors,
    Math.max(0.75, unit.radius * 0.9)
  );
  if (getChamberAt(resolved.x, resolved.z) !== unit.chamberId) {
    unit.vel.x = 0;
    unit.vel.z = 0;
    return;
  }

  unit.vel.x = (resolved.x - unit.pos.x) / Math.max(dt, 0.001);
  unit.vel.z = (resolved.z - unit.pos.z) / Math.max(dt, 0.001);
  unit.pos.x = resolved.x;
  unit.pos.z = resolved.z;
  unit.pos.y = getGroundElevation(resolved.x, resolved.z, state.corridors);
  if (Math.hypot(unit.vel.x, unit.vel.z) > 0.08) {
    unit.facing = Math.atan2(unit.vel.x, unit.vel.z);
  }
}

/**
 * Steps all RTS units (allies, civilians, neutral bosses, infected), corridor spike gates,
 * structures, ambient living behaviors/chatter, and tactical beacons.
 */
export function stepRtsUnitsAndStructures(state: WorldState, dt: number, rng: SeededRng): void {
  const clampedDt = Math.max(0, dt);
  if (clampedDt === 0) return;

  const homeCenter: Vec2 = {
    x: CHAMBER_SPECS.toriel_home.bounds.x - 2,
    z: CHAMBER_SPECS.toriel_home.bounds.z,
  };

  // Keep ambient chatter serene and uncrowded around Frisk (at most 2 active bubbles nearby)
  let activeBubblesNearby = 0;
  for (const u of state.units) {
    if (!u.alive || u.speechTimer <= 0) continue;
    const dFrisk = Math.hypot(u.pos.x - state.frisk.pos.x, u.pos.z - state.frisk.pos.z);
    if (dFrisk <= 21) activeBubblesNearby += 1;
  }

  for (const unit of state.units) {
    if (!unit.alive) continue;

    unit.attackCooldown = Math.max(0, unit.attackCooldown - clampedDt);
    unit.hitFlash = Math.max(0, unit.hitFlash - clampedDt);
    unit.purifyFlash = Math.max(0, unit.purifyFlash - clampedDt);
    if (unit.speechTimer > 0) {
      unit.speechTimer = Math.max(0, unit.speechTimer - clampedDt);
      if (unit.speechTimer <= 0) unit.speechText = null;
    }
    unit.animPhase += clampedDt * (2.2 + Math.hypot(unit.vel.x, unit.vel.z) * 0.65);

    const pos2D: Vec2 = { x: unit.pos.x, z: unit.pos.z };
    const distToFriskGlobal = Math.hypot(
      state.frisk.pos.x - unit.pos.x,
      state.frisk.pos.z - unit.pos.z
    );

    // Living route-aware Spanish ambient chatter near Frisk (serene, never spamming)
    if (
      unit.speechTimer <= 0 &&
      activeBubblesNearby < 2 &&
      (distToFriskGlobal <= 19 || unit.chamberId === state.frisk.currentChamber)
    ) {
      const chatterChance =
        unit.isBoss || unit.id === 'unit_froggit_elder'
          ? 0.11
          : unit.faction === 'infected'
            ? 0.08
            : 0.095;
      if (rng.next() < chatterChance * clampedDt) {
        const line = pickAmbientLine(state, unit, rng);
        if (line) {
          unit.speechText = line;
          unit.speechTimer = Math.min(4.4, 3.2 + line.length * 0.022);
          activeBubblesNearby += 1;
        }
      }
    }

    // Damage any infected currently standing on a raised spike gate
    if (unit.faction === 'infected') {
      const spikeCor = findRaisedSpikeCorridorAt(unit.pos.x, unit.pos.z, state.corridors);
      if (spikeCor) {
        unit.hp -= 28 * clampedDt;
        unit.hitFlash = Math.max(unit.hitFlash, 0.25);
        if (unit.hp <= 0) {
          applyUnitDeath(state, unit, false);
          continue;
        }
      }
    }

    if (unit.faction === 'civilian') {
      if (state.soul.route === 'genocide' && distToFriskGlobal < 12) {
        unit.state = 'flee';
        if (unit.speechTimer <= 0 && activeBubblesNearby < 2 && rng.next() < 0.25 * clampedDt) {
          unit.speechText = '¡No te acerques...! ¡Tu alma quema!';
          unit.speechTimer = 3.2;
          activeBubblesNearby += 1;
        }
        moveUnitToward(unit, homeCenter, state, clampedDt, 1.15);
        continue;
      }

      const threat = findNearestUnit(state, pos2D, 8.0, (u) => u.faction === 'infected');
      const ch = state.chambers[unit.chamberId];
      if (unit.orderTarget) {
        unit.state = 'flee';
        const dOrder = Math.hypot(unit.orderTarget.x - unit.pos.x, unit.orderTarget.z - unit.pos.z);
        if (dOrder < 2.5) {
          unit.orderTarget = null;
          unit.state = 'idle';
        } else {
          moveUnitToward(unit, unit.orderTarget, state, clampedDt, 1.05);
        }
      } else if (threat || (ch && ch.infection > 48 && unit.chamberId !== 'toriel_home')) {
        unit.state = 'flee';
        moveUnitToward(unit, homeCenter, state, clampedDt, 1.0);
      } else {
        unit.state = 'idle';
        // Huddle softly toward nearest neighbor when chamber is uneasy, else flutter gently around room
        const chBounds = CHAMBER_SPECS[unit.chamberId].bounds;
        let anchor: Vec2 = { x: chBounds.x, z: chBounds.z };
        if (ch && ch.infection > 25) {
          const companion = findNearestUnit(
            state,
            pos2D,
            10.0,
            (u) =>
              u.id !== unit.id &&
              u.chamberId === unit.chamberId &&
              (u.faction === 'ally' || u.faction === 'civilian' || u.faction === 'boss_neutral')
          );
          if (companion) {
            anchor = { x: companion.pos.x, z: companion.pos.z };
          }
        }
        stepAmbientPacing(
          unit,
          state,
          clampedDt,
          anchor,
          unit.kind === 'whimsun' ? 2.6 : 1.8,
          unit.kind === 'whimsun' ? 0.24 : 0.16,
          false
        );
      }
      continue;
    }

    if (unit.faction === 'boss_neutral') {
      // Napstablook floats peacefully; Toriel & Spider Envoy defend their homes from infected
      if (unit.kind === 'napstablook') {
        unit.determinationLoad = 0;
        unit.state = 'idle';
        stepAmbientPacing(
          unit,
          state,
          clampedDt,
          { x: -4.0, z: -12.5 },
          2.1,
          0.2,
          false
        );
        continue;
      }

      const enemy = findNearestUnit(state, pos2D, unit.range + 2.5, (u) => u.faction === 'infected');
      if (enemy) {
        const d = Math.hypot(enemy.pos.x - unit.pos.x, enemy.pos.z - unit.pos.z);
        unit.facing = Math.atan2(enemy.pos.x - unit.pos.x, enemy.pos.z - unit.pos.z);
        if (d <= unit.range && unit.attackCooldown <= 0) {
          unit.attackCooldown = 1.35;
          unit.state = 'attack';
          enemy.hp -= unit.atk;
          enemy.hitFlash = 0.35;
          state.pendingEvents.push({
            type: 'damage_number',
            pos: { x: enemy.pos.x, y: enemy.pos.y + 1.3, z: enemy.pos.z },
            value: unit.atk,
            color: unit.kind === 'toriel' ? '#ffb347' : '#d980ff',
          });
          if (enemy.hp <= 0) {
            applyUnitDeath(state, enemy, false);
          }
        }
      } else {
        unit.state = 'guard';
        const anchor: Vec2 =
          unit.kind === 'toriel'
            ? { x: 55.5, z: 2.0 }
            : unit.kind === 'spider_envoy'
              ? { x: -1.5, z: 41.5 }
              : { x: CHAMBER_SPECS[unit.chamberId].bounds.x, z: CHAMBER_SPECS[unit.chamberId].bounds.z };
        stepAmbientPacing(unit, state, clampedDt, anchor, 1.5, 0.16, false);
      }
      continue;
    }

    if (unit.faction === 'ally') {
      // Vegetoid prioritizes healing injured allies/civilians
      if (unit.kind === 'vegetoid') {
        const patient = findNearestUnit(
          state,
          pos2D,
          12.0,
          (u) =>
            u.id !== unit.id &&
            (u.faction === 'ally' || u.faction === 'civilian') &&
            (u.hp < u.maxHp * 0.9 || u.determinationLoad > 20)
        );
        if (patient) {
          const d = Math.hypot(patient.pos.x - unit.pos.x, patient.pos.z - unit.pos.z);
          if (d <= unit.range) {
            unit.state = 'heal';
            unit.vel.x = 0;
            unit.vel.z = 0;
            if (unit.attackCooldown <= 0) {
              unit.attackCooldown = 2.1;
              patient.hp = Math.min(patient.maxHp, patient.hp + 14);
              patient.determinationLoad = Math.max(0, patient.determinationLoad - 26);
              patient.purifyFlash = 0.65;
              state.pendingEvents.push({
                type: 'damage_number',
                pos: { x: patient.pos.x, y: patient.pos.y + 1.3, z: patient.pos.z },
                value: '+14',
                color: '#72efdd',
              });
            }
            continue;
          } else {
            unit.state = 'move';
            moveUnitToward(unit, { x: patient.pos.x, z: patient.pos.z }, state, clampedDt, 1.0);
            continue;
          }
        }
      }

      // Check active rally/move order first unless enemy is immediately in melee proximity
      const nearbyEnemy = findNearestUnit(state, pos2D, 11.0, (u) => u.faction === 'infected');
      const closeEnemy =
        nearbyEnemy &&
        Math.hypot(nearbyEnemy.pos.x - unit.pos.x, nearbyEnemy.pos.z - unit.pos.z) <=
          Math.max(4.5, unit.range);

      if (unit.orderTarget && !closeEnemy) {
        const dOrder = Math.hypot(unit.orderTarget.x - unit.pos.x, unit.orderTarget.z - unit.pos.z);
        if (dOrder > 2.2) {
          unit.state = 'follow';
          moveUnitToward(unit, unit.orderTarget, state, clampedDt, 1.08);
          continue;
        } else {
          unit.orderTarget = null;
        }
      }

      if (nearbyEnemy) {
        const d = Math.hypot(nearbyEnemy.pos.x - unit.pos.x, nearbyEnemy.pos.z - unit.pos.z);
        if (d <= unit.range) {
          unit.state = 'attack';
          unit.vel.x = 0;
          unit.vel.z = 0;
          unit.facing = Math.atan2(nearbyEnemy.pos.x - unit.pos.x, nearbyEnemy.pos.z - unit.pos.z);
          if (unit.attackCooldown <= 0) {
            unit.attackCooldown = 1.25;
            nearbyEnemy.hp -= unit.atk;
            nearbyEnemy.hitFlash = 0.3;
            state.pendingEvents.push({
              type: 'damage_number',
              pos: { x: nearbyEnemy.pos.x, y: nearbyEnemy.pos.y + 1.2, z: nearbyEnemy.pos.z },
              value: unit.atk,
              color: '#ffe082',
            });
            if (nearbyEnemy.hp <= 0) {
              applyUnitDeath(state, nearbyEnemy, false);
            }
          }
        } else if (unit.id !== 'unit_froggit_elder') {
          unit.state = 'move';
          moveUnitToward(
            unit,
            { x: nearbyEnemy.pos.x, z: nearbyEnemy.pos.z },
            state,
            clampedDt,
            1.0
          );
        }
      } else {
        unit.state = 'guard';
        const chBounds = CHAMBER_SPECS[unit.chamberId].bounds;
        const isElder = unit.id === 'unit_froggit_elder';
        const anchor: Vec2 = isElder
          ? { x: -6.5, z: 15.5 }
          : { x: chBounds.x, z: chBounds.z };
        const bursty = unit.kind === 'froggit' || unit.kind === 'spider';
        const radius = isElder ? 1.25 : unit.kind === 'froggit' ? 2.6 : 2.2;
        const speedMult = isElder
          ? 0.2
          : unit.kind === 'spider'
            ? 0.34
            : unit.kind === 'froggit'
              ? 0.28
              : unit.kind === 'loox' || unit.kind === 'toriel_guard'
                ? 0.24
                : 0.18;
        stepAmbientPacing(unit, state, clampedDt, anchor, radius, speedMult, bursty);
      }
      continue;
    }

    // Infected AI
    if (unit.faction === 'infected') {
      const slowMult = isInfectedSlowedByWeb(state, pos2D) ? 0.48 : 1.0;

      // Find nearest target among allies/civilians/neutral defenders
      const unitTarget = findNearestUnit(
        state,
        pos2D,
        unit.kind === 'dummy_amalgam' ? 7.5 : 11.5,
        (u) =>
          (u.faction === 'ally' || u.faction === 'civilian' || u.faction === 'boss_neutral') &&
          u.kind !== 'napstablook'
      );

      // Check nearby hostile structure
      let structTarget: StructureState | null = null;
      let structDist = 9.0;
      for (const s of state.structures) {
        if (!s.active || s.hp <= 0) continue;
        const d = Math.hypot(s.pos.x - unit.pos.x, s.pos.z - unit.pos.z);
        if (d < structDist) {
          structDist = d;
          structTarget = s;
        }
      }

      const friskDist = distToFriskGlobal;
      const canChaseFrisk = state.gameMode === 'playing' && friskDist < (unit.kind === 'flowey_sprout' ? unit.range : 8.2);

      // Prioritize closest threat
      const uDist = unitTarget
        ? Math.hypot(unitTarget.pos.x - unit.pos.x, unitTarget.pos.z - unit.pos.z)
        : Infinity;

      if (unitTarget && uDist <= friskDist + 1.0 && uDist <= structDist + 1.0) {
        if (uDist <= unit.range) {
          unit.state = 'attack';
          unit.vel.x = 0;
          unit.vel.z = 0;
          unit.facing = Math.atan2(unitTarget.pos.x - unit.pos.x, unitTarget.pos.z - unit.pos.z);
          if (unit.attackCooldown <= 0) {
            unit.attackCooldown = 1.4;
            unitTarget.hp -= unit.atk;
            unitTarget.hitFlash = 0.35;
            if (!unitTarget.isBoss && unitTarget.kind !== 'napstablook') {
              unitTarget.determinationLoad = Math.min(100, unitTarget.determinationLoad + 14);
            }
            state.pendingEvents.push({
              type: 'damage_number',
              pos: { x: unitTarget.pos.x, y: unitTarget.pos.y + 1.2, z: unitTarget.pos.z },
              value: unit.atk,
              color: '#ff90a8',
            });
            if (unitTarget.hp <= 0) {
              applyUnitDeath(state, unitTarget, false);
            }
          }
        } else {
          unit.state = 'move';
          moveUnitToward(unit, { x: unitTarget.pos.x, z: unitTarget.pos.z }, state, clampedDt, slowMult);
        }
      } else if (structTarget && structDist <= friskDist) {
        if (structDist <= unit.range + 0.8) {
          unit.state = 'attack';
          if (unit.attackCooldown <= 0) {
            unit.attackCooldown = 1.45;
            structTarget.hp -= unit.atk;
            if (structTarget.hp <= 0) {
              structTarget.hp = 0;
              structTarget.active = false;
              state.pendingEvents.push({
                type: 'whisper',
                text: `¡Una estructura en ${state.chambers[structTarget.chamberId].name} ha caído!`,
                tone: 'warning',
              });
            }
          }
        } else {
          unit.state = 'move';
          moveUnitToward(unit, { x: structTarget.pos.x, z: structTarget.pos.z }, state, clampedDt, slowMult);
        }
      } else if (canChaseFrisk) {
        if (friskDist <= unit.range + 0.4) {
          unit.state = 'attack';
          unit.vel.x = 0;
          unit.vel.z = 0;
          unit.facing = Math.atan2(state.frisk.pos.x - unit.pos.x, state.frisk.pos.z - unit.pos.z);
          if (unit.attackCooldown <= 0 && state.frisk.invulnTimer <= 0) {
            unit.attackCooldown = 1.45;
            const def = getEffectiveDef(state.soul);
            const rawDmg = Math.max(1, Math.round(unit.atk - def * 0.28));
            state.soul.hp = Math.max(0, state.soul.hp - rawDmg);
            state.frisk.invulnTimer = 0.65;
            state.pendingEvents.push({
              type: 'damage_number',
              pos: { x: state.frisk.pos.x, y: state.frisk.pos.y + 1.5, z: state.frisk.pos.z },
              value: rawDmg,
              color: '#ff4d6d',
            });
            if (state.soul.hp <= 0) {
              // The Soul of Souls refuses to shatter!
              state.soul.hp = Math.round(state.soul.maxHp * 0.65);
              state.frisk.invulnTimer = 2.0;
              state.pendingEvents.push({
                type: 'soul_pulse',
                pos: { ...state.frisk.pos },
                radius: 6.5,
                route: state.soul.route,
                tier: state.soul.tier,
              });
              state.pendingEvents.push({
                type: 'whisper',
                text: '* Pero el Alma de las Almas se negó a quebrarse.',
                tone: 'warning',
              });
            }
          }
        } else {
          unit.state = 'move';
          moveUnitToward(
            unit,
            { x: state.frisk.pos.x, z: state.frisk.pos.z },
            state,
            clampedDt,
            slowMult
          );
        }
      } else if (unit.orderTarget && unit.speed > 0 && !unit.isBoss) {
        const dOrder = Math.hypot(unit.orderTarget.x - unit.pos.x, unit.orderTarget.z - unit.pos.z);
        if (dOrder < 2.2) {
          // Advance march order toward Toriel's Home!
          if (unit.chamberId !== 'toriel_home') {
            unit.orderTarget = { ...homeCenter };
          } else {
            unit.orderTarget = null;
          }
        } else {
          unit.state = 'move';
          moveUnitToward(unit, unit.orderTarget, state, clampedDt, slowMult * 0.85);
        }
      } else {
        unit.state = 'guard';
        const chBounds = CHAMBER_SPECS[unit.chamberId].bounds;
        stepAmbientPacing(
          unit,
          state,
          clampedDt,
          { x: chBounds.x, z: chBounds.z },
          unit.isBoss ? 1.5 : 2.3,
          0.22 * slowMult,
          true
        );
      }
    }
  }

  stepStructures(state, clampedDt, rng);

  // Decay tactical beacon markers
  for (let i = state.beacons.length - 1; i >= 0; i--) {
    state.beacons[i].timer -= clampedDt;
    if (state.beacons[i].timer <= 0) {
      state.beacons.splice(i, 1);
    }
  }
}

/**
 * Issues an RTS tactical order to Ruins allies or civilians and drops a visual BeaconMarker.
 */
export function issueRtsOrder(state: WorldState, mode: RtsOrderMode, targetPos: Vec2): number {
  state.orderMode = mode;
  state.beacons.push({
    pos: { ...targetPos },
    kind: mode === 'evacuate' ? 'evacuate' : 'rally',
    timer: 3.0,
    maxTimer: 3.0,
  });

  const homeCenter: Vec2 = {
    x: CHAMBER_SPECS.toriel_home.bounds.x - 2,
    z: CHAMBER_SPECS.toriel_home.bounds.z,
  };

  let affected = 0;
  let voiced = 0;

  for (const u of state.units) {
    if (!u.alive || u.isBoss || u.id === 'unit_froggit_elder') continue;

    const distToFrisk = Math.hypot(u.pos.x - state.frisk.pos.x, u.pos.z - state.frisk.pos.z);
    const distToTarget = Math.hypot(u.pos.x - targetPos.x, u.pos.z - targetPos.z);

    if (mode === 'rally') {
      if (u.faction === 'ally' && (distToFrisk <= 28 || distToTarget <= 24 || u.recruited)) {
        u.orderTarget = { ...targetPos };
        u.state = 'follow';
        u.recruited = true;
        affected += 1;
        if (voiced < 2) {
          u.speechText = '¡Te seguimos!';
          u.speechTimer = 2.4;
          voiced += 1;
        }
      }
    } else if (mode === 'evacuate') {
      if (
        (u.faction === 'civilian' || (u.faction === 'ally' && u.hp < u.maxHp * 0.55)) &&
        u.chamberId !== 'toriel_home'
      ) {
        u.orderTarget = { ...homeCenter };
        u.state = 'flee';
        affected += 1;
        if (voiced < 2) {
          u.speechText = '¡Hacia el hogar de Toriel!';
          u.speechTimer = 2.6;
          voiced += 1;
        }
      }
    } else if (mode === 'hold') {
      if (u.faction === 'ally' && distToFrisk <= 22) {
        u.orderTarget = null;
        u.state = 'guard';
        affected += 1;
        if (voiced < 2) {
          u.speechText = '¡Mantendremos la posición!';
          u.speechTimer = 2.4;
          voiced += 1;
        }
      }
    }
  }

  return affected;
}

/**
 * Builds or upgrades a defensive/purification structure on an iconic Ruins tactical pedestal.
 */
export function buildStructureOnPedestal(
  state: WorldState,
  pedestalId: string,
  type: StructureType
): { ok: boolean; reason?: string } {
  const ped = state.interactables.find((i) => i.id === pedestalId && i.type === 'pedestal');
  if (!ped) {
    return { ok: false, reason: 'Pedestal no encontrado.' };
  }

  const spec = STRUCTURE_CATALOG[type];
  const existing = state.structures.find((s) => s.pedestalId === pedestalId && s.active);

  const isUpgrade = Boolean(existing && existing.type === type);
  if (isUpgrade && existing && existing.level >= 3) {
    return { ok: false, reason: 'Esta estructura ya está en nivel máximo.' };
  }

  const costHope = isUpgrade ? Math.round(spec.costHope * 0.8) : spec.costHope;
  const costGold = isUpgrade ? Math.round(spec.costGold * 0.8) : spec.costGold;

  if (state.soul.hope < costHope) {
    return { ok: false, reason: `Necesitas ${costHope} de Esperanza.` };
  }
  if (state.soul.gold < costGold) {
    return { ok: false, reason: `Necesitas ${costGold}G de Oro.` };
  }

  state.soul.hope -= costHope;
  state.soul.gold -= costGold;
  ped.activated = true;
  ped.uses += 1;

  if (isUpgrade && existing) {
    existing.level += 1;
    existing.maxHp += 65;
    existing.hp = existing.maxHp;
    state.pendingEvents.push({
      type: 'whisper',
      text: `${spec.name} ascendida a Nivel ${existing.level}.`,
      tone: spec.routeHint === 'genocide' ? 'genocide' : 'pacifist',
    });
  } else {
    // Deactivate any previous structure on this pedestal
    for (const s of state.structures) {
      if (s.pedestalId === pedestalId) s.active = false;
    }

    const groundY = getGroundElevation(ped.pos.x, ped.pos.z, state.corridors);
    const created: StructureState = {
      id: `struct_${state.nextEntityId++}`,
      pedestalId,
      chamberId: ped.chamberId,
      type,
      pos: { x: ped.pos.x, y: groundY, z: ped.pos.z },
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      level: 1,
      pulseTimer: 0.4,
      active: true,
    };
    state.structures.push(created);

    if (type === 'purification_hearth' || type === 'web_beacon') {
      applyRouteShift(state.soul, 5);
      state.pendingEvents.push({
        type: 'purify_burst',
        pos: { ...created.pos },
        radius: 5.5,
      });
    } else if (type === 'crimson_pyre') {
      applyRouteShift(state.soul, -6);
      state.pendingEvents.push({
        type: 'soul_pulse',
        pos: { ...created.pos },
        radius: 5.5,
        route: state.soul.route,
        tier: state.soul.tier,
      });
    }

    state.pendingEvents.push({
      type: 'whisper',
      text: `${spec.name} construida en ${state.chambers[ped.chamberId].name}.`,
      tone: spec.routeHint === 'genocide' ? 'genocide' : 'pacifist',
    });
  }

  syncSoulTier(state);
  return { ok: true };
}

/**
 * Uses an inventory item from Frisk's pack in the 3D overworld, healing Frisk
 * and radiating its calming/purifying effect locally.
 */
export function useInventoryItemInWorld(
  state: WorldState,
  index: number
): { ok: boolean; message: string } {
  if (index < 0 || index >= state.frisk.inventory.length) {
    return { ok: false, message: 'Objeto no disponible.' };
  }

  const [item] = state.frisk.inventory.splice(index, 1);
  const prevHp = state.soul.hp;
  state.soul.hp = Math.min(state.soul.maxHp, state.soul.hp + item.healHp);
  const healed = Math.round(state.soul.hp - prevHp);

  state.pendingEvents.push({
    type: 'damage_number',
    pos: { x: state.frisk.pos.x, y: state.frisk.pos.y + 1.6, z: state.frisk.pos.z },
    value: healed > 0 ? `+${healed} HP` : 'HP MAX',
    color: '#72efdd',
  });

  if (item.purifyAmount > 0) {
    purifyArea(state, { x: state.frisk.pos.x, z: state.frisk.pos.z }, 7.0, item.purifyAmount * 0.85);
    state.pendingEvents.push({
      type: 'purify_burst',
      pos: { ...state.frisk.pos },
      radius: 6.0,
    });
  }

  const message = `Usaste ${item.name}. ${healed > 0 ? `Recuperaste ${healed} HP.` : 'Tu HP está al máximo.'}`;
  state.pendingEvents.push({
    type: 'whisper',
    text: message,
    tone: 'pacifist',
  });

  return { ok: true, message };
}

function buildSaveSnapshotInternal(state: WorldState): SaveSnapshot {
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

function persistSnapshotSafely(state: WorldState): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(buildSaveSnapshotInternal(state)));
    }
  } catch {
    // Storage may be unavailable in restricted or headless environments
  }
}

function buildSaveMessage(chamberId: ChamberId, state: WorldState): string {
  const chName = state.chambers[chamberId].name;
  if (state.soul.route === 'genocide') {
    const rem = state.flags.ruinsPopulationRemaining;
    return rem > 0
      ? `* Quedan ${rem} almas temblando en las Ruinas. (Alma Nivel ${state.soul.tier}) * Determinación.`
      : `* Pero nadie vino. Tu Alma de las Almas (Nivel ${state.soul.tier}) arde sola.`;
  }
  if (state.soul.route === 'pacifist') {
    return `* La calidez de ${chName} resuena con tu Alma Nivel ${state.soul.tier}. Te llena de Esperanza y Determinación.`;
  }
  return `* Guardado en ${chName}. Tu Alma de las Almas (Nivel ${state.soul.tier}) late con fuerza. Te llena de Determinación.`;
}

function handleUnitInteraction(
  state: WorldState,
  unit: UnitState
): { interacted: boolean; kind?: string } {
  if (unit.id === 'unit_froggit_elder' || unit.name === 'Froggit Anciano') {
    state.flags.metFroggit = true;
    state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'froggit_elder' });
    return { interacted: true, kind: 'dialogue' };
  }

  if (unit.kind === 'napstablook') {
    state.flags.metNapstablook = true;
    if (state.flags.napstablookOutcome === 'pending') {
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'napstablook_meet' });
      return { interacted: true, kind: 'dialogue' };
    }
    state.pendingEvents.push({
      type: 'whisper',
      text: 'Napstablook tararea suavemente... la música lo mantiene a salvo.',
      tone: 'pacifist',
    });
    return { interacted: true, kind: 'npc' };
  }

  if (unit.kind === 'spider_envoy') {
    state.flags.metSpiders = true;
    state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'spider_sale_meet' });
    return { interacted: true, kind: 'dialogue' };
  }

  if (unit.kind === 'toriel') {
    state.flags.metToriel = true;
    if (state.flags.torielOutcome === 'pending') {
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'toriel_home_arrive' });
      return { interacted: true, kind: 'dialogue' };
    }
    state.pendingEvents.push({
      type: 'whisper',
      text: 'Toriel observa la Puerta Pesada con ternura y confianza en ti.',
      tone: 'pacifist',
    });
    return { interacted: true, kind: 'npc' };
  }

  if (unit.encounterId) {
    state.pendingEvents.push({
      type: 'battle_request',
      encounterId: unit.encounterId,
      unitId: unit.id,
    });
    return { interacted: true, kind: 'battle' };
  }

  return { interacted: false };
}

function handleInteractable(
  state: WorldState,
  inter: InteractableState
): { interacted: boolean; kind?: string } {
  switch (inter.type) {
    case 'save_point': {
      state.soul.hp = state.soul.maxHp;
      inter.activated = true;
      inter.uses += 1;
      persistSnapshotSafely(state);
      const message = buildSaveMessage(inter.chamberId, state);
      state.pendingEvents.push({
        type: 'save_chime',
        chamberId: inter.chamberId,
        message,
      });
      return { interacted: true, kind: 'save_point' };
    }
    case 'puzzle_switch': {
      const spikeCorridors = state.corridors.filter((c) => c.hasSpikeGate);
      const nextRaised = spikeCorridors.length > 0 ? !spikeCorridors[0].spikesRaised : true;
      for (const cor of spikeCorridors) {
        cor.spikesRaised = nextRaised;
      }
      inter.activated = nextRaised;
      inter.uses += 1;
      state.flags.spikesSolved = true;
      state.pendingEvents.push({
        type: 'spike_toggle',
        raised: nextRaised,
        pos: { ...inter.pos },
      });
      state.pendingEvents.push({
        type: 'whisper',
        text: nextRaised
          ? '¡Púas de cuarentena ELEVADAS! La plaga y las Amalgamas quedan bloqueadas en los pasillos.'
          : 'Púas de cuarentena bajadas. Los pasillos están despejados.',
        tone: 'neutral',
      });
      return { interacted: true, kind: 'puzzle_switch' };
    }
    case 'candy_bowl': {
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'candy_bowl' });
      return { interacted: true, kind: 'dialogue' };
    }
    case 'plaque': {
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'plaque_entrance' });
      return { interacted: true, kind: 'dialogue' };
    }
    case 'spider_shop': {
      state.flags.metSpiders = true;
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'spider_sale_meet' });
      return { interacted: true, kind: 'dialogue' };
    }
    case 'pickup_ribbon': {
      if (inter.activated) return { interacted: false };
      inter.activated = true;
      inter.uses += 1;
      state.flags.ribbonCollected = true;
      if (state.soul.armorId !== 'crimson_mantle') {
        state.soul.armorId = 'faded_ribbon';
      }
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Recogiste y equipaste la Cinta Descolorida (+12 DEF).',
        tone: 'pacifist',
      });
      return { interacted: true, kind: 'pickup' };
    }
    case 'pickup_knife': {
      if (inter.activated) return { interacted: false };
      inter.activated = true;
      inter.uses += 1;
      state.flags.toyKnifeCollected = true;
      if (state.soul.weaponId !== 'crimson_edge') {
        state.soul.weaponId = 'toy_knife';
      }
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Recogiste y equipaste el Cuchillo de Juguete (+14 ATK).',
        tone: 'neutral',
      });
      return { interacted: true, kind: 'pickup' };
    }
    case 'pie_table': {
      if (inter.activated) return { interacted: false };
      inter.activated = true;
      inter.uses += 1;
      state.flags.pieCollected = true;
      state.frisk.inventory.push({ ...ITEMS_CATALOG.butterscotch_pie });
      state.pendingEvents.push({
        type: 'whisper',
        text: 'Recogiste la Tarta de Caramelo y Canela de Toriel.',
        tone: 'pacifist',
      });
      return { interacted: true, kind: 'pickup' };
    }
    case 'pedestal': {
      state.selectedPedestalId = inter.id;
      return { interacted: true, kind: 'pedestal' };
    }
    case 'heavy_door': {
      state.pendingEvents.push({ type: 'dialogue_trigger', scriptId: 'heavy_door_approach' });
      return { interacted: true, kind: 'heavy_door' };
    }
    default:
      return { interacted: false };
  }
}

/**
 * Smart proximity (or explicit target) interaction with bosses, NPCs, SAVE points,
 * switches, pickups, shops, pedestals, hives, and the Heavy Door of the Ruins.
 */
export function interactNearest(
  state: WorldState,
  explicitTargetId?: string
): { interacted: boolean; kind?: string } {
  const fPos = state.frisk.pos;

  // Explicit click target lookup first
  if (explicitTargetId) {
    const unit = state.units.find((u) => u.alive && u.id === explicitTargetId);
    if (unit) {
      const dist = Math.hypot(unit.pos.x - fPos.x, unit.pos.z - fPos.z);
      if (dist <= 7.5) {
        return handleUnitInteraction(state, unit);
      }
    }

    const inter = state.interactables.find((i) => i.id === explicitTargetId);
    if (inter) {
      const dist = Math.hypot(inter.pos.x - fPos.x, inter.pos.z - fPos.z);
      if (dist <= Math.max(inter.radius + 3.2, 6.5)) {
        return handleInteractable(state, inter);
      }
    }

    if (explicitTargetId.startsWith('hive_')) {
      const chamberId = explicitTargetId.slice(5) as ChamberId;
      const ch = state.chambers[chamberId];
      if (ch && ch.hiveAlive && ch.hivePos) {
        const dist = Math.hypot(ch.hivePos.x - fPos.x, ch.hivePos.z - fPos.z);
        if (dist <= 8.0) {
          damageHive(state, chamberId, getEffectiveAtk(state.soul), state.soul.route === 'pacifist');
          return { interacted: true, kind: 'hive' };
        }
      }
    }
  }

  // Nearest candidate scoring within proximity radius
  type Candidate =
    | { dist: number; kind: 'unit'; unit: UnitState }
    | { dist: number; kind: 'interactable'; inter: InteractableState }
    | { dist: number; kind: 'hive'; chamberId: ChamberId };

  let best: Candidate | null = null;

  for (const u of state.units) {
    if (!u.alive) continue;
    const isInteractiveNpc =
      u.id === 'unit_froggit_elder' ||
      u.isBoss ||
      (u.faction === 'infected' && Boolean(u.encounterId));
    if (!isInteractiveNpc) continue;

    const dist = Math.hypot(u.pos.x - fPos.x, u.pos.z - fPos.z);
    const maxR = u.isBoss ? 4.8 : 3.8;
    if (dist <= maxR && (!best || dist < best.dist)) {
      best = { dist, kind: 'unit', unit: u };
    }
  }

  for (const inter of state.interactables) {
    if (
      (inter.type === 'pickup_ribbon' ||
        inter.type === 'pickup_knife' ||
        inter.type === 'pie_table') &&
      inter.activated
    ) {
      continue;
    }
    const dist = Math.hypot(inter.pos.x - fPos.x, inter.pos.z - fPos.z);
    const maxR = Math.max(inter.radius + 1.4, 3.8);
    if (dist <= maxR && (!best || dist < best.dist)) {
      best = { dist, kind: 'interactable', inter };
    }
  }

  for (const ch of Object.values(state.chambers)) {
    if (!ch.hiveAlive || !ch.hivePos) continue;
    const dist = Math.hypot(ch.hivePos.x - fPos.x, ch.hivePos.z - fPos.z);
    if (dist <= 4.6 && (!best || dist < best.dist)) {
      best = { dist, kind: 'hive', chamberId: ch.id };
    }
  }

  if (!best) return { interacted: false };
  if (best.kind === 'unit') return handleUnitInteraction(state, best.unit);
  if (best.kind === 'interactable') return handleInteractable(state, best.inter);

  damageHive(state, best.chamberId, getEffectiveAtk(state.soul), state.soul.route === 'pacifist');
  return { interacted: true, kind: 'hive' };
}
