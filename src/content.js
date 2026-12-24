/**
 * Expansion Content Library for AURELIA: Gilded Vespers
 * - Difficulty tiers & Endless Echoes scaling
 * - Extended 8-skill library (equip 4 in deck; slot 4 is Ultimate or any skill)
 * - 12 build-changing Relics / Boons drafted after each boss
 * - 6 unique moves per boss (3 Phase I + 3 new Phase II patterns with dodge/jump/feints!)
 * - Mid-fight dialogue lines for Aurelia, Lyra, and all 3 Sovereigns
 */

export const SAVE_KEY = 'aurelia_vespers_save_v1';

export const DIFFICULTIES = {
  story: {
    id: 'story',
    name: 'PILGRIM',
    desc: 'Forgiving timing windows · 0.8× Boss HP',
    windowScale: 1.42,
    bossHpMult: 0.78,
    bossDmgMult: 0.68,
    scoreMult: 0.75,
    feintEnabled: false,
  },
  duelist: {
    id: 'duelist',
    name: 'DUELIST',
    desc: 'Balanced parry duel · Classic windows',
    windowScale: 1.0,
    bossHpMult: 1.0,
    bossDmgMult: 1.0,
    scoreMult: 1.0,
    feintEnabled: true,
  },
  torment: {
    id: 'torment',
    name: 'TORMENT',
    desc: 'Razor windows · Faster feints · 1.25× Boss HP',
    windowScale: 0.78,
    bossHpMult: 1.24,
    bossDmgMult: 1.28,
    scoreMult: 1.45,
    feintEnabled: true,
  },
};

export const SKILL_LIBRARY = {
  verse: {
    id: 'verse',
    name: 'GILDED VERSE',
    shortDesc: '3-Hit Combo · +1 AP',
    subtitle: 'TRIAD BLADE FLURRY',
    icon: '✦',
    apCost: 0,
    apGain: 1,
    resonanceGain: 22,
    spiritGain: 12,
    hits: [44, 48, 72],
    poiseDamage: [14, 15, 25],
    color: 0xffd978,
    accent: 0xfff5cf,
    costLabel: '+1 AP',
    costClass: 'gain',
    defaultUnlocked: true,
    offensiveQteCount: 3,
    slotType: 'standard',
  },
  cadence: {
    id: 'cadence',
    name: 'CRIMSON CADENCE',
    shortDesc: 'Piercing Lance · Interrupts',
    subtitle: 'PIERCING LANCE',
    icon: '❖',
    apCost: 2,
    apGain: 0,
    resonanceGain: 34,
    spiritGain: 18,
    hits: [255],
    poiseDamage: [74],
    interrupts: true,
    color: 0xe63956,
    accent: 0xffb3c1,
    costLabel: '2 AP',
    costClass: '',
    defaultUnlocked: true,
    offensiveQteCount: 1,
    slotType: 'standard',
  },
  sanctum: {
    id: 'sanctum',
    name: 'AUREOLE SANCTUM',
    shortDesc: 'Heal · Ward · Cleanse · Buff',
    subtitle: 'AEGIS & OVERDRIVE',
    icon: '◈',
    apCost: 1,
    apGain: 0,
    resonanceGain: 28,
    spiritGain: 14,
    heal: 56,
    shield: 68,
    cleanses: true,
    overdriveTurns: 2,
    overdriveMult: 1.4,
    color: 0x7be8c4,
    accent: 0xfff0b0,
    costLabel: '1 AP',
    costClass: '',
    defaultUnlocked: true,
    offensiveQteCount: 0,
    slotType: 'standard',
  },
  tempest: {
    id: 'tempest',
    name: 'LUMINOUS TEMPEST',
    shortDesc: 'AoE · Shatters All Sigils',
    subtitle: 'CATHEDRAL STORM',
    icon: '✧',
    apCost: 2,
    apGain: 0,
    resonanceGain: 26,
    spiritGain: 22,
    hits: [62, 62, 62],
    poiseDamage: [16, 16, 20],
    clearsSigils: true,
    color: 0x62e3ff,
    accent: 0xe0fbff,
    costLabel: '2 AP',
    costClass: '',
    defaultUnlocked: true,
    offensiveQteCount: 2,
    slotType: 'standard',
  },
  reproach: {
    id: 'reproach',
    name: 'ASHEN REPROACH',
    shortDesc: 'High Poise · Breaks Channels',
    subtitle: 'JUDGEMENT INTERRUPT',
    icon: '⚖',
    apCost: 1,
    apGain: 0,
    resonanceGain: 24,
    spiritGain: 16,
    hits: [95],
    poiseDamage: [86],
    interrupts: true,
    color: 0xffa852,
    accent: 0xfff0c8,
    costLabel: '1 AP',
    costClass: '',
    defaultUnlocked: true,
    offensiveQteCount: 1,
    slotType: 'standard',
  },
  chorus: {
    id: 'chorus',
    name: 'DAWN CHORUS',
    shortDesc: 'Lyra Duo · +35% Sync',
    subtitle: 'DUO HARMONY SALVO',
    icon: '♪',
    apCost: 1,
    apGain: 0,
    resonanceGain: 20,
    spiritGain: 38,
    hits: [78, 86],
    poiseDamage: [22, 26],
    clearsOneSigil: true,
    color: 0x7ef2d4,
    accent: 0xffe8a6,
    costLabel: '1 AP',
    costClass: '',
    defaultUnlocked: true,
    offensiveQteCount: 2,
    slotType: 'standard',
  },
  requiem: {
    id: 'requiem',
    name: 'VESPER REQUIEM',
    shortDesc: 'Costs 14% HP · Huge Burst',
    subtitle: 'BLOOD-GILDED EXECUTION',
    icon: '♰',
    apCost: 2,
    apGain: 0,
    hpCostPct: 0.14,
    resonanceGain: 40,
    spiritGain: 28,
    hits: [185, 240],
    poiseDamage: [38, 46],
    scalesWithStreak: true,
    color: 0xd92659,
    accent: 0xffd1e0,
    costLabel: '2 AP · HP',
    costClass: '',
    defaultUnlocked: false,
    unlockHint: 'Vanquish Vaelor (Trial I)',
    offensiveQteCount: 2,
    slotType: 'standard',
  },
  finale: {
    id: 'finale',
    name: 'VESPERA FINALE',
    shortDesc: 'Ultimate · Shatters All',
    subtitle: 'CATHEDRAL JUDGEMENT',
    icon: '☀',
    apCost: 0,
    requiresFullResonance: true,
    resonanceCost: 100,
    spiritGain: 30,
    hits: [105, 105, 105, 450],
    poiseDamage: [28, 28, 28, 100],
    interrupts: true,
    clearsSigils: true,
    color: 0xffdf7a,
    accent: 0xffffff,
    costLabel: '100%',
    costClass: 'res',
    defaultUnlocked: true,
    offensiveQteCount: 1,
    slotType: 'ultimate',
  },
};

export const DEFAULT_DECK = ['verse', 'cadence', 'sanctum', 'finale'];

export const RELICS = [
  {
    id: 'sun_chalice',
    name: 'Chalice of Dawn',
    glyph: '☼',
    tag: 'OFFENSE',
    desc: '+28% damage on Offensive QTE Perfects; Perfects also grant +8% Resonance.',
  },
  {
    id: 'martyr_ring',
    name: 'Ring of the Martyr',
    glyph: '♰',
    tag: 'RISK / REWARD',
    desc: 'Below 55% HP, deal +45% damage and gain +18 Ward at the start of each turn.',
  },
  {
    id: 'iron_vesper',
    name: 'Bell-Bronze Guard',
    glyph: '⛨',
    tag: 'DEFENSE',
    desc: 'Missed prompts deal -30% damage; Good guards keep your streak alive.',
  },
  {
    id: 'gilded_feather',
    name: "Seraph's Plume",
    glyph: '✦',
    tag: 'COMPANION',
    desc: 'Start each trial with 100% Lyra Sync. Duo Bursts deal +55% damage.',
  },
  {
    id: 'shatter_sigil',
    name: 'Fractured Astrolabe',
    glyph: '❖',
    tag: 'BREAK',
    desc: '+40% Poise damage. Breaking a boss heals +28 HP and grants +2 AP.',
  },
  {
    id: 'crimson_pendulum',
    name: 'Pendulum of Echoes',
    glyph: '⧗',
    tag: 'TIMING',
    desc: 'All QTE windows +28 ms wider. Parry Streak cap raised from 10× to 15×.',
  },
  {
    id: 'mirror_shard',
    name: 'Shattered Rose-Glass',
    glyph: '◈',
    tag: 'COUNTER',
    desc: 'Every Perfect Parry, Dodge, or Jump reflects 50 radiant damage back at the boss.',
  },
  {
    id: 'vampiric_censer',
    name: 'Sanguine Censer',
    glyph: '❧',
    tag: 'SUSTAIN',
    desc: 'Solar Ripostes and Lyra Duo Bursts restore +24 HP.',
  },
  {
    id: 'echo_edge',
    name: 'Double-Toll Edge',
    glyph: '⚔',
    tag: 'OFFENSE',
    desc: 'Every offensive skill triggers a golden echo hit for +32% damage.',
  },
  {
    id: 'quick_litany',
    name: 'Quickened Litany',
    glyph: '✧',
    tag: 'TEMPO',
    desc: 'Max AP raised to 6. Recover +1 extra AP at the start of every round.',
  },
  {
    id: 'curse_ward',
    name: 'Sanctified Salt',
    glyph: '✙',
    tag: 'WARD',
    desc: 'Immune to Ash Curse burn. Boss channel heals are reduced by 55%.',
  },
  {
    id: 'finale_crown',
    name: 'Crown of Vespers',
    glyph: '♛',
    tag: 'ULTIMATE',
    desc: 'Vespera Finale deals +50% damage and starts every trial at +30% Resonance.',
  },
];

/**
 * Expanded move pools with Parry / Dodge / Jump types, Feints, Delayed slams,
 * and completely NEW Phase II movesets!
 */
export const EXPANDED_BOSS_MOVES = {
  vaelor: {
    phase1: [
      {
        id: 'censer_cleave',
        name: 'CENSER CLEAVE',
        subtitle: 'HEAVY ARC · PARRY',
        damage: [34],
        beats: [{ windup: 1.05, label: 'PARRY', type: 'parry' }],
        poisePenaltyOnFullParry: 48,
        riposteDamage: 165,
        color: 0xff6b57,
      },
      {
        id: 'bell_slam',
        name: 'TOLLING BELL SLAM',
        subtitle: 'FLOOR SHOCKWAVE · JUMP',
        damage: [44],
        beats: [{ windup: 1.18, label: 'JUMP', type: 'jump', delay: true }],
        poisePenaltyOnFullParry: 60,
        riposteDamage: 195,
        color: 0xffbe55,
      },
      {
        id: 'litany_chains',
        name: 'LITANY OF CHAINS',
        subtitle: 'PARRY → DODGE FLURRY',
        damage: [24, 34],
        beats: [
          { windup: 1.02, label: 'PARRY', type: 'parry' },
          { windup: 0.72, label: 'DODGE', type: 'dodge' },
        ],
        poisePenaltyOnFullParry: 74,
        riposteDamage: 245,
        color: 0xe63956,
      },
    ],
    phase2: [
      {
        id: 'sunken_tide',
        name: 'SUNKEN TIDE SWEEP',
        subtitle: 'DODGE → JUMP → PARRY',
        damage: [24, 28, 36],
        beats: [
          { windup: 0.94, label: 'DODGE', type: 'dodge' },
          { windup: 0.68, label: 'JUMP', type: 'jump' },
          { windup: 0.66, label: 'PARRY', type: 'parry' },
        ],
        poisePenaltyOnFullParry: 88,
        riposteDamage: 310,
        color: 0xff8a52,
      },
      {
        id: 'false_toll',
        name: "PRELATE'S FALSE TOLL",
        subtitle: 'FEINT RHYTHM · 2-BEAT',
        damage: [34, 46],
        beats: [
          { windup: 1.08, label: 'PARRY', type: 'parry', feint: true },
          { windup: 0.88, label: 'JUMP', type: 'jump', delay: true },
        ],
        poisePenaltyOnFullParry: 84,
        riposteDamage: 295,
        color: 0xff5a72,
      },
      {
        id: 'drowned_choir',
        name: 'BELL-TOWER RECKONING',
        subtitle: 'CHANNEL + SLAM',
        damage: [38],
        beats: [{ windup: 1.06, label: 'PARRY', type: 'parry', delay: true }],
        poisePenaltyOnFullParry: 65,
        riposteDamage: 230,
        triggersGimmick: 'channel_heal',
        color: 0xffd268,
      },
    ],
  },
  seraiah: {
    phase1: [
      {
        id: 'cross_scythe',
        name: 'SERAPH CROSS-SCYTHE',
        subtitle: 'PARRY → DODGE',
        damage: [28, 34],
        beats: [
          { windup: 0.94, label: 'PARRY', type: 'parry' },
          { windup: 0.60, label: 'DODGE', type: 'dodge' },
        ],
        poisePenaltyOnFullParry: 66,
        riposteDamage: 255,
        color: 0xff3b62,
      },
      {
        id: 'eclipse_spears',
        name: 'ECLIPSE SPEAR FALL',
        subtitle: 'METEOR LANCES · PARRY',
        damage: [28, 36],
        beats: [
          { windup: 1.04, label: 'PARRY', type: 'parry', delay: true },
          { windup: 0.62, label: 'PARRY', type: 'parry' },
        ],
        poisePenaltyOnFullParry: 72,
        riposteDamage: 270,
        triggersGimmick: 'spawn_feathers',
        color: 0xffa652,
      },
      {
        id: 'choir_blades',
        name: 'CHOIR OF BLADES',
        subtitle: 'TRIPLE WALTZ',
        damage: [22, 26, 38],
        beats: [
          { windup: 0.92, label: 'PARRY', type: 'parry' },
          { windup: 0.56, label: 'DODGE', type: 'dodge' },
          { windup: 0.64, label: 'PARRY', type: 'parry' },
        ],
        poisePenaltyOnFullParry: 94,
        riposteDamage: 350,
        color: 0xff5a8a,
      },
    ],
    phase2: [
      {
        id: 'crimson_halo',
        name: 'CRIMSON HALO RING',
        subtitle: 'JUMP → DODGE → DUAL PARRY',
        damage: [24, 24, 28, 34],
        beats: [
          { windup: 0.94, label: 'JUMP', type: 'jump' },
          { windup: 0.58, label: 'DODGE', type: 'dodge' },
          { windup: 0.54, label: 'PARRY', type: 'parry' },
          { windup: 0.58, label: 'PARRY', type: 'parry' },
        ],
        poisePenaltyOnFullParry: 112,
        riposteDamage: 430,
        color: 0xff2f64,
      },
      {
        id: 'phantom_dive',
        name: 'PHANTOM FEATHER DIVE',
        subtitle: 'DOUBLE FEINT · 2-BEAT',
        damage: [34, 42],
        beats: [
          { windup: 1.04, label: 'DODGE', type: 'dodge', feint: true },
          { windup: 0.88, label: 'PARRY', type: 'parry', feint: true },
        ],
        poisePenaltyOnFullParry: 96,
        riposteDamage: 380,
        triggersGimmick: 'spawn_feathers',
        color: 0xff7aa2,
      },
      {
        id: 'eclipse_dirge',
        name: 'ECLIPSE DIRGE',
        subtitle: 'SWEEP & SHOCKWAVE',
        damage: [28, 34, 38],
        beats: [
          { windup: 0.92, label: 'DODGE', type: 'dodge' },
          { windup: 0.64, label: 'PARRY', type: 'parry', delay: true },
          { windup: 0.68, label: 'JUMP', type: 'jump' },
        ],
        poisePenaltyOnFullParry: 100,
        riposteDamage: 390,
        color: 0xff4c6a,
      },
    ],
  },
  malakor: {
    phase1: [
      {
        id: 'fissure_ash',
        name: 'FISSURE OF ASH',
        subtitle: 'SKY-SPLITTING · JUMP',
        damage: [54],
        beats: [{ windup: 1.12, label: 'JUMP', type: 'jump', delay: true }],
        poisePenaltyOnFullParry: 78,
        riposteDamage: 250,
        color: 0xffde75,
      },
      {
        id: 'obelisk_judgement',
        name: 'OBELISK JUDGEMENT',
        subtitle: 'DODGE → PARRY → JUMP',
        damage: [24, 28, 36],
        beats: [
          { windup: 0.92, label: 'DODGE', type: 'dodge' },
          { windup: 0.58, label: 'PARRY', type: 'parry' },
          { windup: 0.62, label: 'JUMP', type: 'jump' },
        ],
        poisePenaltyOnFullParry: 98,
        riposteDamage: 375,
        triggersGimmick: 'spawn_curse',
        color: 0xb682ff,
      },
      {
        id: 'crescendo_vespers',
        name: 'CRESCENDO OF VESPERS',
        subtitle: 'GRAND FINALE · 4-BEAT',
        damage: [22, 24, 28, 46],
        beats: [
          { windup: 0.94, label: 'PARRY', type: 'parry' },
          { windup: 0.54, label: 'DODGE', type: 'dodge' },
          { windup: 0.52, label: 'PARRY', type: 'parry' },
          { windup: 0.80, label: 'JUMP', type: 'jump', delay: true },
        ],
        poisePenaltyOnFullParry: 132,
        riposteDamage: 530,
        color: 0xfff2b2,
      },
    ],
    phase2: [
      {
        id: 'sovereign_cataclysm',
        name: 'SOVEREIGN CATACLYSM',
        subtitle: '5-BEAT FEINT SYMPHONY',
        damage: [20, 22, 24, 26, 44],
        beats: [
          { windup: 0.98, label: 'PARRY', type: 'parry', feint: true },
          { windup: 0.56, label: 'JUMP', type: 'jump' },
          { windup: 0.64, label: 'DODGE', type: 'dodge', feint: true },
          { windup: 0.52, label: 'PARRY', type: 'parry' },
          { windup: 0.72, label: 'JUMP', type: 'jump', delay: true },
        ],
        poisePenaltyOnFullParry: 165,
        riposteDamage: 690,
        color: 0xffd27a,
      },
      {
        id: 'ash_curtain',
        name: 'ASH CURTAIN',
        subtitle: 'RAPID DODGE → DODGE → PARRY',
        damage: [26, 28, 42],
        beats: [
          { windup: 0.86, label: 'DODGE', type: 'dodge' },
          { windup: 0.52, label: 'DODGE', type: 'dodge' },
          { windup: 0.66, label: 'PARRY', type: 'parry', delay: true },
        ],
        poisePenaltyOnFullParry: 112,
        riposteDamage: 430,
        triggersGimmick: 'spawn_curse',
        color: 0xc29eff,
      },
      {
        id: 'void_rite',
        name: 'RITE OF ASHEN VESPER',
        subtitle: 'CHANNEL + FEINT CLEAVE',
        damage: [34, 48],
        beats: [
          { windup: 1.02, label: 'PARRY', type: 'parry', feint: true },
          { windup: 0.78, label: 'PARRY', type: 'parry', delay: true },
        ],
        poisePenaltyOnFullParry: 118,
        riposteDamage: 460,
        triggersGimmick: 'channel_heal',
        color: 0xa474ff,
      },
    ],
  },
};

export const DIALOGUE = {
  vaelor: {
    intro: { speaker: 'VAELOR', role: 'boss', color: '#ffbe6b', text: '“You bring a whisper of gold into a cathedral drowned in penance. Kneel.”' },
    reply: { speaker: 'AURELIA', role: 'hero', color: '#fff1be', text: '“Your bells ring hollow, Prelate. Stay close, Lyra.”' },
    phase2: { speaker: 'VAELOR', role: 'boss', color: '#ff8a52', text: '“Hear the cracked bronze wake! No duelist leaves the choir unshattered!”' },
    gimmick: { speaker: 'LYRA', role: 'spirit', color: '#7ef2d4', text: '“He gathers a prayer to mend his stone—break the channel with Reproach or Cadence!”' },
    breakLine: { speaker: 'VAELOR', role: 'boss', color: '#ffbe6b', text: '“Impossible… the altar fractures!”' },
    defeat: { speaker: 'VAELOR', role: 'boss', color: '#ffbe6b', text: '“Toll once more… for dawn…”' },
  },
  seraiah: {
    intro: { speaker: 'SERAIAH', role: 'boss', color: '#ff708e', text: '“Six wings eclipse this nave. Blink, gilded moth, and fall to feather-steel.”' },
    reply: { speaker: 'LYRA', role: 'spirit', color: '#7ef2d4', text: '“Watch the crimson rings—sidestep her sweeps and shatter any hovering feathers!”' },
    phase2: { speaker: 'SERAIAH', role: 'boss', color: '#ff3b62', text: '“No longer a mercy. Dance inside the eclipse!”' },
    gimmick: { speaker: 'LYRA', role: 'spirit', color: '#7ef2d4', text: '“Her Eclipse Feathers empower her blades—click them or unleash Tempest!”' },
    breakLine: { speaker: 'SERAIAH', role: 'boss', color: '#ff708e', text: '“My halo… severed!”' },
    defeat: { speaker: 'SERAIAH', role: 'boss', color: '#ff708e', text: '“Fly higher than I dared, Aurelia…”' },
  },
  malakor: {
    intro: { speaker: 'MALAKOR', role: 'boss', color: '#c49aff', text: '“Three chimes remain until silence eats the sky. I am the last hymn.”' },
    reply: { speaker: 'AURELIA', role: 'hero', color: '#fff1be', text: '“Then let this vesper burn bright enough to break the night.”' },
    phase2: { speaker: 'MALAKOR', role: 'boss', color: '#ffde75', text: '“Shatter the glass! Witness the Sovereign Cataclysm!”' },
    gimmick: { speaker: 'LYRA', role: 'spirit', color: '#7ef2d4', text: '“Void Sigils curse our vigor! Click the floating crystals to purge them!”' },
    breakLine: { speaker: 'MALAKOR', role: 'boss', color: '#c49aff', text: '“A mortal blade… cleaving eternity?”' },
    defeat: { speaker: 'MALAKOR', role: 'boss', color: '#ffde75', text: '“Morning… I had forgotten its warmth.”' },
  },
};

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return { bestScore: 0, bestRank: '-', bestEcho: 1, maxStreak: 0, unlockedSkills: [], wins: 0 };
    }
    const parsed = JSON.parse(raw);
    return {
      bestScore: parsed.bestScore || 0,
      bestRank: parsed.bestRank || '-',
      bestEcho: parsed.bestEcho || 1,
      maxStreak: parsed.maxStreak || 0,
      unlockedSkills: Array.isArray(parsed.unlockedSkills) ? parsed.unlockedSkills : [],
      wins: parsed.wins || 0,
    };
  } catch {
    return { bestScore: 0, bestRank: '-', bestEcho: 1, maxStreak: 0, unlockedSkills: [], wins: 0 };
  }
}

export function writeSaveData(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

const RANK_ORDER = ['D', 'C', 'B', 'A', 'S', 'S+'];
export function betterRank(a, b) {
  return RANK_ORDER.indexOf(a) >= RANK_ORDER.indexOf(b) ? a : b;
}

export function computeFightRank({ perfects, parries, misses, interrupts, sigilsShattered, turnNumber, maxStreak, diffMult }) {
  const accuracy = (perfects * 2 + (parries - perfects)) / Math.max(1, parries + misses * 2);
  let score =
    perfects * 180 +
    parries * 90 +
    interrupts * 240 +
    sigilsShattered * 120 +
    maxStreak * 110 +
    Math.max(0, 12 - turnNumber) * 85 -
    misses * 110;
  score = Math.max(100, Math.round(score * diffMult));

  let grade = 'D';
  if (accuracy >= 0.88 && misses <= 1 && score >= 1450) grade = 'S+';
  else if (accuracy >= 0.72 && score >= 1050) grade = 'S';
  else if (accuracy >= 0.56 && score >= 750) grade = 'A';
  else if (score >= 520) grade = 'B';
  else if (score >= 300) grade = 'C';
  return { grade, score };
}
