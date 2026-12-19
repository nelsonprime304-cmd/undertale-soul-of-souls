import type { ArmorId, InventoryItem, ItemId, StructureType, UnitKind, WeaponId } from './types.ts';

export const SAVE_STORAGE_KEY = 'undertale_soul_of_souls_save_v1';

export const FRISK_BASE_SPEED = 8.4;
export const FRISK_DASH_SPEED = 24.0;
export const FRISK_DASH_DURATION = 0.22;
export const FRISK_DASH_COOLDOWN = 1.65;

export const SOUL_MINUTE_INTERVAL = 60; // seconds per permanent Soul Surge
export const SOUL_PASSIVE_POWER_PER_SEC = 1.8; // continuous growth every second
export const SOUL_MINUTE_BONUS_POWER = 65; // surge every full minute
export const SOUL_BATTLE_BONUS_POWER = 95; // surge after every Undertale duel
export const SOUL_PURIFY_BONUS_POWER = 28;
export const SOUL_KILL_BONUS_POWER = 32;

export const SOUL_ABILITY_BASE_COOLDOWNS = {
  pulse: 3.5,
  domain: 11.0,
  awakening: 22.0,
} as const;

export const WEAPON_STATS: Record<WeaponId, { name: string; atkBonus: number; desc: string }> = {
  stick: {
    name: 'Palo de las Ruinas',
    atkBonus: 4,
    desc: 'Una rama morada antigua. En manos del Alma de las Almas vibra con calor.',
  },
  toy_knife: {
    name: 'Cuchillo de Juguete',
    atkBonus: 14,
    desc: 'Plástico viejo encontrado en el mirador. Canaliza tajos carmesí imposibles.',
  },
  crimson_edge: {
    name: 'Filo de Determinación',
    atkBonus: 32,
    desc: 'Condensación sólida del Alma de las Almas. Parte la realidad misma.',
  },
};

export const ARMOR_STATS: Record<ArmorId, { name: string; defBonus: number; desc: string }> = {
  bandage: {
    name: 'Vendas Usadas',
    defBonus: 3,
    desc: 'Ya se han pegado varias veces.',
  },
  faded_ribbon: {
    name: 'Cinta Descolorida',
    defBonus: 12,
    desc: 'Si eres más lindo, las amalgamas dudarán en herirte.',
  },
  crimson_mantle: {
    name: 'Manto de Resonancia',
    defBonus: 26,
    desc: 'Un halo carmesí que envuelve tu silueta y disuelve la duda.',
  },
};

export const ITEMS_CATALOG: Record<ItemId, InventoryItem> = {
  monster_candy: {
    id: 'monster_candy',
    name: 'Caramelo Monstruo',
    healHp: 22,
    purifyAmount: 18,
    description: 'Tiene un sabor dulce y ligeramente no-regaliz. Calma el pulso.',
    shortDesc: '+22 HP · calma',
  },
  spider_donut: {
    id: 'spider_donut',
    name: 'Dona de Araña',
    healHp: 32,
    purifyAmount: 24,
    description: 'Hecha con arañas reales, por arañas y para arañas. Estabiliza el polvo.',
    shortDesc: '+32 HP · purga',
  },
  spider_cider: {
    id: 'spider_cider',
    name: 'Sidra de Araña',
    healHp: 55,
    purifyAmount: 35,
    description: 'Hecha con arañas enteras, sin colar. Cálida y sorprendentemente pura.',
    shortDesc: '+55 HP · purga+',
  },
  butterscotch_pie: {
    id: 'butterscotch_pie',
    name: 'Tarta de Caramelo',
    healHp: 999,
    purifyAmount: 100,
    description: 'Tarta de caramelo y canela de Toriel. Restaura todo tu HP y calma las Ruinas.',
    shortDesc: 'HP MAX · pureza',
  },
  calm_flask: {
    id: 'calm_flask',
    name: 'Frasco de Calma',
    healHp: 40,
    purifyAmount: 65,
    description: 'Rocío filtrado de flores intactas. Enfría la Determinación desbordada.',
    shortDesc: '+40 HP · purifica',
  },
  bandage_item: {
    id: 'bandage_item',
    name: 'Venda Limpia',
    healHp: 20,
    purifyAmount: 10,
    description: 'Un trozo de tela tibia que sostiene la forma física.',
    shortDesc: '+20 HP',
  },
};

export const STRUCTURE_CATALOG: Record<
  StructureType,
  {
    name: string;
    costHope: number;
    costGold: number;
    maxHp: number;
    range: number;
    desc: string;
    routeHint: 'pacifist' | 'neutral' | 'genocide';
  }
> = {
  purification_hearth: {
    name: 'Hoguera de Calma',
    costHope: 30,
    costGold: 15,
    maxHp: 180,
    range: 11.5,
    desc: 'Purifica el suelo, enfría la Determinación y sana a los monstruos cercanos.',
    routeHint: 'pacifist',
  },
  spike_ward: {
    name: 'Barricada de Púas',
    costHope: 25,
    costGold: 20,
    maxHp: 260,
    range: 6.5,
    desc: 'Contiene y daña oleadas de Amalgamas con lanzas de piedra morada.',
    routeHint: 'neutral',
  },
  web_beacon: {
    name: 'Telar de Seda',
    costHope: 30,
    costGold: 25,
    maxHp: 160,
    range: 10.5,
    desc: 'Ralentiza a las Amalgamas con seda arácnida y convoca exploradoras aliadas.',
    routeHint: 'pacifist',
  },
  crimson_pyre: {
    name: 'Pira Carmesí',
    costHope: 25,
    costGold: 10,
    maxHp: 200,
    range: 11.0,
    desc: 'Incinera Amalgamas cercanas y cosecha su Determinación para fortalecer tu Alma.',
    routeHint: 'genocide',
  },
};

export interface UnitArchetype {
  name: string;
  maxHp: number;
  atk: number;
  speed: number;
  range: number;
  radius: number;
  isBoss?: boolean;
  encounterId?: string;
}

export const UNIT_ARCHETYPES: Record<UnitKind, UnitArchetype> = {
  froggit: { name: 'Froggit', maxHp: 58, atk: 8, speed: 4.1, range: 2.1, radius: 0.72 },
  whimsun: { name: 'Whimsun', maxHp: 34, atk: 3, speed: 5.1, range: 1.8, radius: 0.62 },
  moldsmal: { name: 'Moldsmal', maxHp: 85, atk: 6, speed: 2.6, range: 1.9, radius: 0.8 },
  vegetoid: { name: 'Vegetoid', maxHp: 68, atk: 6, speed: 3.4, range: 5.5, radius: 0.75 },
  loox: { name: 'Loox', maxHp: 74, atk: 12, speed: 3.6, range: 6.8, radius: 0.78 },
  spider: { name: 'Araña Exploradora', maxHp: 52, atk: 9, speed: 5.0, range: 4.5, radius: 0.65 },
  toriel_guard: { name: 'Centinela de Fuego', maxHp: 110, atk: 15, speed: 3.9, range: 6.4, radius: 0.85 },
  dummy_amalgam: {
    name: 'Maniquí Amalgama',
    maxHp: 160,
    atk: 11,
    speed: 2.4,
    range: 2.5,
    radius: 0.95,
    isBoss: true,
    encounterId: 'dummy_amalgam',
  },
  amalgam_froggit: {
    name: 'Froggit Derretido',
    maxHp: 64,
    atk: 10,
    speed: 3.6,
    range: 2.1,
    radius: 0.78,
    encounterId: 'amalgam_scout',
  },
  amalgam_ooze: {
    name: 'Racimo de Polvo',
    maxHp: 82,
    atk: 12,
    speed: 2.9,
    range: 2.3,
    radius: 0.88,
    encounterId: 'amalgam_scout',
  },
  amalgam_stalker: {
    name: 'Sombra Fundida',
    maxHp: 70,
    atk: 15,
    speed: 5.0,
    range: 2.2,
    radius: 0.75,
    encounterId: 'amalgam_scout',
  },
  amalgam_colossus: {
    name: 'Coloso de Determinación',
    maxHp: 210,
    atk: 20,
    speed: 2.4,
    range: 3.1,
    radius: 1.22,
    isBoss: true,
    encounterId: 'amalgam_scout',
  },
  flowey_sprout: { name: 'Brote de Flowey', maxHp: 56, atk: 11, speed: 0.0, range: 7.5, radius: 0.75 },
  napstablook: {
    name: 'Napstablook',
    maxHp: 120,
    atk: 9,
    speed: 3.3,
    range: 5.2,
    radius: 0.85,
    isBoss: true,
    encounterId: 'napstablook',
  },
  spider_envoy: {
    name: 'Enviada Arácnida',
    maxHp: 155,
    atk: 14,
    speed: 4.5,
    range: 5.8,
    radius: 0.9,
    isBoss: true,
    encounterId: 'spider_envoy',
  },
  toriel: {
    name: 'Toriel',
    maxHp: 440,
    atk: 18,
    speed: 3.8,
    range: 7.5,
    radius: 1.05,
    isBoss: true,
    encounterId: 'toriel',
  },
  flowey_root: {
    name: 'Flowey · Raíz de Determinación',
    maxHp: 520,
    atk: 22,
    speed: 0.0,
    range: 9.0,
    radius: 1.2,
    isBoss: true,
    encounterId: 'flowey_root',
  },
};

export const LV_THRESHOLDS = [
  0, 10, 30, 70, 120, 200, 300, 500, 800, 1200, 1700, 2500, 3500, 5000, 7000, 10000, 15000, 25000,
  50000, 99999,
];

export const RUINS_PALETTE = {
  brickDark: 0x3b2242,
  brickMid: 0x5c3663,
  brickLight: 0x7d4c85,
  floorStone: 0x4b2c52,
  floorTrim: 0x6f4378,
  leafCrimson: 0xc22b3e,
  leafGold: 0xe3a83b,
  soulCore: 0xff1e3c,
  soulOuter: 0xb5001d,
  soulHalo: 0xff4d6d,
  viralWhite: 0xf4eee6,
  viralGold: 0xffcf56,
  viralCrimson: 0xc91839,
  sanctuaryWarm: 0xffd27d,
  chasmFog: 0x120917,
} as const;
