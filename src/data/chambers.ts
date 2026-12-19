import type {
  ChamberId,
  ChamberSpec,
  CorridorSpec,
  InteractableState,
  Vec2,
} from '../core/types.ts';

export const CHAMBER_SPECS: Record<ChamberId, ChamberSpec> = {
  flowerbed: {
    id: 'flowerbed',
    name: 'Cama de Flores Doradas',
    subtitle: 'El punto cero de la Determinación',
    bounds: { x: -56, z: 16, w: 16, d: 14, y: 0 },
    initialInfection: 28,
    hasHive: false,
    lightColor: 0xffdf7a,
    ambientTint: 0x3f2447,
    pedestals: [],
  },
  entrance: {
    id: 'entrance',
    name: 'Entrada de las Ruinas',
    subtitle: 'Arcos morados y el Maniquí tembloroso',
    bounds: { x: -32, z: 16, w: 18, d: 16, y: 0.6 },
    initialInfection: 22,
    hasHive: false,
    lightColor: 0xf4a86e,
    ambientTint: 0x4b2a54,
    pedestals: [
      { id: 'ped_entrance', chamberId: 'entrance', x: -27, z: 20, y: 0.6, label: 'Pedestal del Umbral' },
    ],
  },
  spikes: {
    id: 'spikes',
    name: 'Sala de Interruptores y Púas',
    subtitle: 'Antiguos mecanismos de cuarentena',
    bounds: { x: -32, z: -12, w: 18, d: 16, y: 1.0 },
    initialInfection: 54,
    hasHive: true,
    hivePos: { x: -35, z: -15 },
    hiveMaxHp: 220,
    lightColor: 0xe6889f,
    ambientTint: 0x3b1f45,
    pedestals: [
      { id: 'ped_spikes', chamberId: 'spikes', x: -26, z: -8, y: 1.0, label: 'Pedestal de las Púas' },
    ],
  },
  froggit_hall: {
    id: 'froggit_hall',
    name: 'Salón de Froggit y Caramelos',
    subtitle: 'Encrucijada de las Ruinas',
    bounds: { x: -4, z: 16, w: 20, d: 16, y: 1.0 },
    initialInfection: 16,
    hasHive: false,
    lightColor: 0xffc680,
    ambientTint: 0x52315c,
    pedestals: [
      { id: 'ped_froggit', chamberId: 'froggit_hall', x: 1, z: 11, y: 1.0, label: 'Pedestal Central' },
    ],
  },
  napstablook: {
    id: 'napstablook',
    name: 'Claro de Napstablook',
    subtitle: 'Donde el polvo no logra derretir a un fantasma',
    bounds: { x: -4, z: -12, w: 20, d: 16, y: 1.2 },
    initialInfection: 36,
    hasHive: false,
    lightColor: 0xa9c4ff,
    ambientTint: 0x36244f,
    pedestals: [
      { id: 'ped_blook', chamberId: 'napstablook', x: 1, z: -16, y: 1.2, label: 'Pedestal del Claro' },
    ],
  },
  spider_sale: {
    id: 'spider_sale',
    name: 'Venta de Arañas',
    subtitle: 'Seda, sidra tibia y telarañas defensivas',
    bounds: { x: -4, z: 40, w: 18, d: 14, y: 0.8 },
    initialInfection: 42,
    hasHive: true,
    hivePos: { x: -9, z: 43 },
    hiveMaxHp: 210,
    lightColor: 0xd980ff,
    ambientTint: 0x42214f,
    pedestals: [
      { id: 'ped_spider', chamberId: 'spider_sale', x: 1, z: 37, y: 0.8, label: 'Pedestal de Seda' },
    ],
  },
  balcony: {
    id: 'balcony',
    name: 'Mirador de Pilares Antiguos',
    subtitle: 'Frente de la Plaga sobre la Ciudad Antigua',
    bounds: { x: 24, z: 2, w: 18, d: 32, y: 1.5 },
    initialInfection: 68,
    hasHive: true,
    hivePos: { x: 26, z: -9 },
    hiveMaxHp: 280,
    hasChasm: true,
    lightColor: 0xff926b,
    ambientTint: 0x3d1f44,
    pedestals: [
      { id: 'ped_balcony', chamberId: 'balcony', x: 20, z: 8, y: 1.5, label: 'Pedestal del Mirador' },
    ],
  },
  toriel_home: {
    id: 'toriel_home',
    name: 'Hogar de Toriel y la Puerta Pesada',
    subtitle: 'El último santuario antes de Snowdin',
    bounds: { x: 52, z: 2, w: 22, d: 28, y: 2.0 },
    initialInfection: 8,
    hasHive: false,
    lightColor: 0xffd28a,
    ambientTint: 0x5c3658,
    pedestals: [
      { id: 'ped_home', chamberId: 'toriel_home', x: 45, z: -4, y: 2.0, label: 'Pedestal del Hogar' },
    ],
  },
};

export const CHAMBER_ORDER: ChamberId[] = [
  'flowerbed',
  'entrance',
  'spikes',
  'froggit_hall',
  'napstablook',
  'spider_sale',
  'balcony',
  'toriel_home',
];

export const INITIAL_CORRIDORS: CorridorSpec[] = [
  {
    id: 'c_flower_entrance',
    from: 'flowerbed',
    to: 'entrance',
    axis: 'x',
    x: -44.5,
    z: 16,
    w: 8,
    d: 6,
    yFrom: 0,
    yTo: 0.6,
  },
  {
    id: 'c_entrance_spikes',
    from: 'entrance',
    to: 'spikes',
    axis: 'z',
    x: -32,
    z: 2,
    w: 6,
    d: 13,
    yFrom: 0.6,
    yTo: 1.0,
    hasSpikeGate: true,
    spikesRaised: false,
  },
  {
    id: 'c_entrance_froggit',
    from: 'entrance',
    to: 'froggit_hall',
    axis: 'x',
    x: -18.5,
    z: 16,
    w: 10,
    d: 6,
    yFrom: 0.6,
    yTo: 1.0,
  },
  {
    id: 'c_spikes_napstablook',
    from: 'spikes',
    to: 'napstablook',
    axis: 'x',
    x: -18.5,
    z: -12,
    w: 10,
    d: 6,
    yFrom: 1.0,
    yTo: 1.2,
    hasSpikeGate: true,
    spikesRaised: false,
  },
  {
    id: 'c_froggit_napstablook',
    from: 'froggit_hall',
    to: 'napstablook',
    axis: 'z',
    x: -4,
    z: 2,
    w: 6,
    d: 13,
    yFrom: 1.0,
    yTo: 1.2,
  },
  {
    id: 'c_froggit_spider',
    from: 'froggit_hall',
    to: 'spider_sale',
    axis: 'z',
    x: -4,
    z: 28.5,
    w: 6,
    d: 10,
    yFrom: 1.0,
    yTo: 0.8,
  },
  {
    id: 'c_froggit_balcony',
    from: 'froggit_hall',
    to: 'balcony',
    axis: 'x',
    x: 10.5,
    z: 14,
    w: 10,
    d: 6,
    yFrom: 1.0,
    yTo: 1.5,
  },
  {
    id: 'c_napstablook_balcony',
    from: 'napstablook',
    to: 'balcony',
    axis: 'x',
    x: 10.5,
    z: -10,
    w: 10,
    d: 6,
    yFrom: 1.2,
    yTo: 1.5,
  },
  {
    id: 'c_balcony_home',
    from: 'balcony',
    to: 'toriel_home',
    axis: 'x',
    x: 37,
    z: 2,
    w: 9,
    d: 7,
    yFrom: 1.5,
    yTo: 2.0,
  },
];

export const CHAMBER_ADJACENCY: Record<ChamberId, ChamberId[]> = {
  flowerbed: ['entrance'],
  entrance: ['flowerbed', 'spikes', 'froggit_hall'],
  spikes: ['entrance', 'napstablook'],
  froggit_hall: ['entrance', 'napstablook', 'spider_sale', 'balcony'],
  napstablook: ['spikes', 'froggit_hall', 'balcony'],
  spider_sale: ['froggit_hall'],
  balcony: ['froggit_hall', 'napstablook', 'toriel_home'],
  toriel_home: ['balcony'],
};

export function createInitialInteractables(): InteractableState[] {
  const list: InteractableState[] = [
    {
      id: 'save_flowerbed',
      type: 'save_point',
      chamberId: 'flowerbed',
      pos: { x: -52, y: 0.9, z: 13 },
      label: 'Punto de Guardado ★',
      activated: false,
      uses: 0,
      radius: 2.4,
    },
    {
      id: 'save_entrance',
      type: 'save_point',
      chamberId: 'entrance',
      pos: { x: -33, y: 1.5, z: 21 },
      label: 'Hojas Otoñales ★',
      activated: false,
      uses: 0,
      radius: 2.4,
    },
    {
      id: 'plaque_entrance',
      type: 'plaque',
      chamberId: 'entrance',
      pos: { x: -32, y: 1.5, z: 9.2 },
      label: 'Inscripción Antigua',
      activated: false,
      uses: 0,
      radius: 2.3,
    },
    {
      id: 'switch_spikes_main',
      type: 'puzzle_switch',
      chamberId: 'spikes',
      pos: { x: -25.5, y: 1.9, z: -5.5 },
      label: 'Interruptor de Púas',
      activated: false,
      uses: 0,
      radius: 2.5,
    },
    {
      id: 'candy_bowl',
      type: 'candy_bowl',
      chamberId: 'froggit_hall',
      pos: { x: -8.5, y: 1.7, z: 11.5 },
      label: 'Cuenco de Caramelos',
      activated: false,
      uses: 0,
      radius: 2.3,
    },
    {
      id: 'pickup_ribbon',
      type: 'pickup_ribbon',
      chamberId: 'napstablook',
      pos: { x: -10.5, y: 1.9, z: -16.5 },
      label: 'Cinta Descolorida',
      activated: false,
      uses: 0,
      radius: 2.2,
    },
    {
      id: 'spider_shop',
      type: 'spider_shop',
      chamberId: 'spider_sale',
      pos: { x: -2.5, y: 1.6, z: 43.5 },
      label: 'Venta de Arañas',
      activated: false,
      uses: 0,
      radius: 2.8,
    },
    {
      id: 'pickup_knife',
      type: 'pickup_knife',
      chamberId: 'balcony',
      pos: { x: 29.5, y: 2.2, z: 14.2 },
      label: 'Cuchillo de Juguete',
      activated: false,
      uses: 0,
      radius: 2.2,
    },
    {
      id: 'save_balcony',
      type: 'save_point',
      chamberId: 'balcony',
      pos: { x: 18.5, y: 2.4, z: 2.0 },
      label: 'Punto de Guardado ★',
      activated: false,
      uses: 0,
      radius: 2.4,
    },
    {
      id: 'save_home',
      type: 'save_point',
      chamberId: 'toriel_home',
      pos: { x: 46.5, y: 2.9, z: 6.5 },
      label: 'Hogar de Toriel ★',
      activated: false,
      uses: 0,
      radius: 2.5,
    },
    {
      id: 'pie_table',
      type: 'pie_table',
      chamberId: 'toriel_home',
      pos: { x: 52.5, y: 2.7, z: -7.5 },
      label: 'Tarta de Caramelo y Canela',
      activated: false,
      uses: 0,
      radius: 2.4,
    },
    {
      id: 'heavy_door',
      type: 'heavy_door',
      chamberId: 'toriel_home',
      pos: { x: 61.5, y: 2.8, z: 2.0 },
      label: 'Puerta Pesada de las Ruinas',
      activated: false,
      uses: 0,
      radius: 3.4,
    },
  ];

  // Add tactical pedestals as interactables too
  for (const id of CHAMBER_ORDER) {
    const spec = CHAMBER_SPECS[id];
    for (const ped of spec.pedestals) {
      list.push({
        id: ped.id,
        type: 'pedestal',
        chamberId: ped.chamberId,
        pos: { x: ped.x, y: ped.y + 0.5, z: ped.z },
        label: ped.label,
        activated: false,
        uses: 0,
        radius: 2.6,
      });
    }
  }

  return list;
}

/**
 * Checks whether a 2D world point (x, z) lies inside any Ruins chamber or corridor
 * (with optional margin from walls).
 */
export function isWalkablePoint(
  x: number,
  z: number,
  corridors: CorridorSpec[],
  margin = 0.75
): boolean {
  for (const id of CHAMBER_ORDER) {
    const b = CHAMBER_SPECS[id].bounds;
    if (
      x >= b.x - b.w / 2 + margin &&
      x <= b.x + b.w / 2 - margin &&
      z >= b.z - b.d / 2 + margin &&
      z <= b.z + b.d / 2 - margin
    ) {
      return true;
    }
  }
  for (const c of corridors) {
    const mx = c.axis === 'x' ? 0 : margin * 0.75;
    const mz = c.axis === 'z' ? 0 : margin * 0.75;
    if (
      x >= c.x - c.w / 2 + mx &&
      x <= c.x + c.w / 2 - mx &&
      z >= c.z - c.d / 2 + mz &&
      z <= c.z + c.d / 2 - mz
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Computes ground elevation Y for any walkable point (smoothly ramping along corridors).
 */
export function getGroundElevation(x: number, z: number, corridors: CorridorSpec[]): number {
  for (const id of CHAMBER_ORDER) {
    const b = CHAMBER_SPECS[id].bounds;
    if (
      x >= b.x - b.w / 2 &&
      x <= b.x + b.w / 2 &&
      z >= b.z - b.d / 2 &&
      z <= b.z + b.d / 2
    ) {
      return b.y;
    }
  }
  for (const c of corridors) {
    if (
      x >= c.x - c.w / 2 &&
      x <= c.x + c.w / 2 &&
      z >= c.z - c.d / 2 &&
      z <= c.z + c.d / 2
    ) {
      const fromB = CHAMBER_SPECS[c.from].bounds;
      const toB = CHAMBER_SPECS[c.to].bounds;
      if (c.axis === 'x') {
        const minX = Math.min(fromB.x, toB.x);
        const maxX = Math.max(fromB.x, toB.x);
        const t = Math.max(0, Math.min(1, (x - (c.x - c.w / 2)) / c.w));
        return fromB.x <= toB.x
          ? c.yFrom + (c.yTo - c.yFrom) * t
          : c.yTo + (c.yFrom - c.yTo) * t;
      } else {
        const t = Math.max(0, Math.min(1, (z - (c.z - c.d / 2)) / c.d));
        return fromB.z <= toB.z
          ? c.yFrom + (c.yTo - c.yFrom) * t
          : c.yTo + (c.yFrom - c.yTo) * t;
      }
    }
  }
  return 0.6;
}

/**
 * Returns the ChamberId closest to (x, z), preferring exact containment.
 */
export function getChamberAt(x: number, z: number): ChamberId {
  for (const id of CHAMBER_ORDER) {
    const b = CHAMBER_SPECS[id].bounds;
    if (
      x >= b.x - b.w / 2 &&
      x <= b.x + b.w / 2 &&
      z >= b.z - b.d / 2 &&
      z <= b.z + b.d / 2
    ) {
      return id;
    }
  }
  let best: ChamberId = 'flowerbed';
  let bestDist = Infinity;
  for (const id of CHAMBER_ORDER) {
    const b = CHAMBER_SPECS[id].bounds;
    const dx = x - b.x;
    const dz = z - b.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      best = id;
    }
  }
  return best;
}

/**
 * Attempts to slide a position onto walkable Ruins floors so entities never clip through walls.
 */
export function resolveWalkableMove(
  from: Vec2,
  to: Vec2,
  corridors: CorridorSpec[],
  margin = 0.75
): Vec2 {
  if (isWalkablePoint(to.x, to.z, corridors, margin)) return to;
  if (isWalkablePoint(to.x, from.z, corridors, margin)) return { x: to.x, z: from.z };
  if (isWalkablePoint(from.x, to.z, corridors, margin)) return { x: from.x, z: to.z };
  return from;
}

/**
 * Finds the next chamber waypoint toward a destination chamber via BFS on the Ruins graph.
 */
export function getNextChamberStep(from: ChamberId, target: ChamberId): ChamberId {
  if (from === target) return target;
  const visited = new Set<ChamberId>([from]);
  const queue: Array<{ id: ChamberId; firstStep: ChamberId | null }> = [
    { id: from, firstStep: null },
  ];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of CHAMBER_ADJACENCY[cur.id]) {
      if (visited.has(nb)) continue;
      const step = cur.firstStep ?? nb;
      if (nb === target) return step;
      visited.add(nb);
      queue.push({ id: nb, firstStep: step });
    }
  }
  return target;
}

/**
 * Returns the corridor center connecting two adjacent chambers, or the destination chamber center.
 */
export function getCorridorWaypoint(
  from: ChamberId,
  nextChamber: ChamberId,
  corridors: CorridorSpec[]
): Vec2 {
  const cor = corridors.find(
    (c) => (c.from === from && c.to === nextChamber) || (c.to === from && c.from === nextChamber)
  );
  if (cor) return { x: cor.x, z: cor.z };
  const b = CHAMBER_SPECS[nextChamber].bounds;
  return { x: b.x, z: b.z };
}
