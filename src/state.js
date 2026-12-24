import { BOSSES, DEFAULT_SETTINGS, HERO_MAX_AP, HERO_MAX_HP, HERO_START_AP } from './constants.js';
import { DEFAULT_DECK, DIFFICULTIES, EXPANDED_BOSS_MOVES, loadSaveData } from './content.js';

export class EventBus {
  constructor() {
    this._listeners = new Map();
  }
  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event).add(fn);
    return () => this._listeners.get(event)?.delete(fn);
  }
  emit(event, payload) {
    this._listeners.get(event)?.forEach((fn) => fn(payload));
  }
}

export function createInitialState(options = {}) {
  const save = loadSaveData();
  const difficulty = options.difficulty && DIFFICULTIES[options.difficulty] ? options.difficulty : 'duelist';
  const endlessMode = !!options.endlessMode;
  const equippedDeck = Array.isArray(options.equippedDeck) && options.equippedDeck.length === 4
    ? [...options.equippedDeck]
    : [...DEFAULT_DECK];

  return {
    screen: 'title', // 'title' | 'intro' | 'playerTurn' | 'animating' | 'bossTurn' | 'interlude' | 'victory' | 'defeat'
    difficulty,
    endlessMode,
    endlessTier: 1,
    bossIndex: 0,
    bossMoveCursor: 0,
    turnNumber: 1,
    bossTurns: 1,
    equippedDeck,
    relics: [],
    pendingRelicChoices: [],
    hero: {
      hp: HERO_MAX_HP,
      maxHp: HERO_MAX_HP,
      ap: HERO_START_AP,
      maxAp: HERO_MAX_AP,
      resonance: 35,
      shield: 0,
      spiritCharge: 55, // Lyra companion gauge 0..100
      overdriveTurns: 0,
      overdriveMult: 1.0,
      curseTurns: 0,
    },
    boss: makeBossState(BOSSES[0], difficulty, 1),
    stats: {
      totalParries: 0,
      perfectParries: 0,
      misses: 0,
      maxStreak: 0,
      currentStreak: 0,
      totalDamageDealt: 0,
      breaksTriggered: 0,
      totalInterrupts: 0,
      totalSigilsShattered: 0,
      totalScore: 0,
      bossParries: 0,
      bossPerfects: 0,
      bossMisses: 0,
      bossDamage: 0,
      bossInterrupts: 0,
      bossSigilsShattered: 0,
      bossMaxStreak: 0,
      lastGrade: '-',
      lastScore: 0,
    },
    nextBossMove: EXPANDED_BOSS_MOVES.vaelor.phase1[0],
    save,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function hasRelic(state, relicId) {
  return state.relics.includes(relicId);
}

export function getHeroEffectiveMaxAp(state) {
  let max = state.hero.maxAp;
  if (hasRelic(state, 'quick_litany')) max += 1;
  if (state.hero.curseTurns > 0 && !hasRelic(state, 'curse_ward')) max = Math.max(3, max - 1);
  return max;
}

export function getStreakMultiplier(streak, hasPendulum = false) {
  const cap = hasPendulum ? 15 : 10;
  return +(1 + Math.min(streak, cap) * 0.12).toFixed(2);
}

export function makeBossState(def, difficultyId = 'duelist', endlessTier = 1) {
  const diff = DIFFICULTIES[difficultyId] || DIFFICULTIES.duelist;
  const echoScale = 1 + (endlessTier - 1) * 0.34;
  const maxHp = Math.round(def.maxHp * diff.bossHpMult * echoScale);
  const maxPoise = Math.round(def.maxPoise * (1 + (endlessTier - 1) * 0.16));

  return {
    id: def.id,
    name: endlessTier > 1 ? `${def.name} · ECHO ${toRoman(endlessTier)}` : def.name,
    shortName: def.shortName,
    indexLabel: endlessTier > 1 ? `ECHO ${toRoman(endlessTier)} · ${def.indexLabel}` : def.indexLabel,
    hp: maxHp,
    maxHp,
    poise: maxPoise,
    maxPoise,
    phase: 1,
    phaseThreshold: def.phaseThreshold,
    broken: false,
    breakBonusTurn: false,
    channeling: null, // null | { name: string, healAmount: number, turnsLeft: number }
  };
}

export function toRoman(n) {
  const pairs = [
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let rem = Math.max(1, n);
  let out = '';
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function pickNextBossMove(state) {
  const def = BOSSES[state.bossIndex];
  const expanded = EXPANDED_BOSS_MOVES[def.id];
  const pool = state.boss.phase === 2 ? expanded.phase2 : expanded.phase1;
  const move = pool[state.bossMoveCursor % pool.length];
  state.bossMoveCursor++;

  // Scale damage slightly by difficulty + Endless Echo tier
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.duelist;
  const echoDmg = 1 + (state.endlessTier - 1) * 0.22;
  const windupSpeed = Math.max(0.76, (state.difficulty === 'torment' ? 0.90 : state.difficulty === 'story' ? 1.12 : 1.0) - (state.endlessTier - 1) * 0.04);

  state.nextBossMove = {
    ...move,
    damage: move.damage.map((d) => Math.max(4, Math.round(d * diff.bossDmgMult * echoDmg))),
    beats: move.beats.map((b) => ({
      ...b,
      windup: +(b.windup * windupSpeed).toFixed(2),
      feint: diff.feintEnabled ? !!b.feint : false,
    })),
  };
  return state.nextBossMove;
}
