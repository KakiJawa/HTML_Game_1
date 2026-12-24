import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { BOSSES } from './constants.js';
import {
  DEFAULT_DECK,
  DIALOGUE,
  DIFFICULTIES,
  RELICS,
  SKILL_LIBRARY,
  betterRank,
  computeFightRank,
  loadSaveData,
  writeSaveData,
} from './content.js';
import {
  EventBus,
  createInitialState,
  getHeroEffectiveMaxAp,
  getStreakMultiplier,
  hasRelic,
  makeBossState,
  pickNextBossMove,
  toRoman,
} from './state.js';
import { ClairObscurPostShader } from './shaders.js';
import { CathedralEnvironment } from './environment.js';
import { buildBoss, buildHero } from './characters.js';
import { buildCompanion } from './companion.js';
import { ArenaEventManager } from './arenaEvents.js';
import { CameraRig } from './camera.js';
import { VFXManager } from './vfx.js';
import { AudioEngine } from './audio.js';
import { QTEController } from './qte.js';
import { ActionDirector } from './actions.js';

const bus = new EventBus();
let selectedDifficulty = 'duelist';
let selectedEndless = false;
let selectedDeck = [...DEFAULT_DECK];
let selectedRelicId = null;
let deckDraftSlotIndex = null;
let state = createInitialState({ difficulty: selectedDifficulty, endlessMode: selectedEndless, equippedDeck: selectedDeck });

// DOM cache
const canvas = document.getElementById('scene-canvas');
const hud = document.getElementById('hud');
const titleScreen = document.getElementById('title-screen');
const interludeScreen = document.getElementById('interlude-screen');
const endScreen = document.getElementById('end-screen');
const settingsModal = document.getElementById('settings-modal');
const deckModal = document.getElementById('deck-modal');
const fxFlashEl = document.getElementById('fx-flash');
const fxSpeedEl = document.getElementById('fx-speedlines');
const bannerEl = document.getElementById('action-banner');
const bannerSubEl = document.getElementById('action-banner-sub');
const bannerTitleEl = document.getElementById('action-banner-title');
const judgementEl = document.getElementById('judgement-splash');
const floatingLayer = document.getElementById('floating-layer');
const commandDeck = document.getElementById('command-deck');
const defendPad = document.getElementById('defend-pad');
const dialogueStrip = document.getElementById('dialogue-strip');
const dialogueSpeaker = document.getElementById('dialogue-speaker');
const dialogueText = document.getElementById('dialogue-text');
const lyraBtn = document.getElementById('btn-lyra-assist');

// Verify WebGL and build Three.js r187 pipeline
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  document.getElementById('error-screen').classList.remove('hidden');
  document.getElementById('error-message').textContent = `WebGL initialization failed: ${err.message}`;
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.15));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 140);
const cameraRig = new CameraRig(camera);
cameraRig.setShot('title', true);

// Post-processing chain ending with OutputPass (half-res soft bloom for fast FPS + zero glare!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth / 2)), Math.max(1, Math.floor(window.innerHeight / 2))),
  0.22,
  0.30,
  0.96
);
composer.addPass(bloomPass);
const postPass = new ShaderPass(ClairObscurPostShader);
composer.addPass(postPass);
composer.addPass(new OutputPass());

function applyQuality(mode) {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (mode === 'low') {
    renderer.setPixelRatio(Math.min(dpr, 0.85));
    renderer.shadowMap.enabled = false;
    bloomPass.enabled = false;
  } else if (mode === 'high') {
    renderer.setPixelRatio(Math.min(dpr, 1.4));
    renderer.shadowMap.enabled = true;
    bloomPass.enabled = true;
    bloomPass.strength = 0.30;
  } else {
    renderer.setPixelRatio(Math.min(dpr, 1.05));
    renderer.shadowMap.enabled = true;
    bloomPass.enabled = true;
    bloomPass.strength = 0.22;
  }
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
}

// World subsystems
const env = new CathedralEnvironment(scene, BOSSES[0].palette);
const hero = buildHero();
scene.add(hero.root);

const companion = buildCompanion();
scene.add(companion.root);

const arenaEvents = new ArenaEventManager(scene, camera);

const bossRef = { current: buildBoss(BOSSES[0].id) };
scene.add(bossRef.current.root);

const audio = new AudioEngine();
const vfx = new VFXManager(scene, cameraRig, floatingLayer);
const qte = new QTEController(cameraRig, audio);

// Single owner for hit-stop & post-FX timers
const fx = {
  _hitStopUntil: 0,
  _timeScale: 1.0,
  _impactUntil: 0,
  _impactDur: 0.12,
  _chromaUntil: 0,
  _chromaDur: 0.3,
  _tintUntil: 0,
  _tintDur: 0.5,
  _lastFlashAt: 0,

  hitStop(durationSec, slow = 0.04) {
    const now = performance.now() / 1000;
    this._hitStopUntil = Math.max(this._hitStopUntil, now + durationSec);
    this._timeScale = Math.min(this._timeScale, Math.max(0.02, slow));
  },
  triggerImpact(strength, invert, durationSec) {
    if (state.settings.reduceFlash) return;
    const now = performance.now() / 1000;
    if (now - this._lastFlashAt < 0.34) return;
    this._lastFlashAt = now;
    postPass.uniforms.uImpact.value = strength;
    postPass.uniforms.uImpactInvert.value = invert;
    this._impactDur = durationSec;
    this._impactUntil = now + durationSec;
  },
  triggerChroma(strength, durationSec) {
    const now = performance.now() / 1000;
    postPass.uniforms.uChroma.value = strength;
    this._chromaDur = durationSec;
    this._chromaUntil = now + durationSec;
  },
  tintScreen(colorHex, amount, durationSec) {
    const now = performance.now() / 1000;
    postPass.uniforms.uTintColor.value.setHex(colorHex);
    postPass.uniforms.uTintAmount.value = amount;
    this._tintDur = durationSec;
    this._tintUntil = now + durationSec;
  },
  flashScreen(cssColor, opacity = 0.22) {
    if (state.settings.reduceFlash) return;
    fxFlashEl.style.background = `radial-gradient(circle, ${cssColor}, transparent 72%)`;
    fxFlashEl.style.opacity = String(Math.min(opacity, 0.28));
    setTimeout(() => (fxFlashEl.style.opacity = '0'), 90);
  },
  triggerSpeedlines(durationSec = 0.4) {
    if (state.settings.reduceMotion) return;
    fxSpeedEl.style.opacity = '0.9';
    setTimeout(() => (fxSpeedEl.style.opacity = '0'), durationSec * 1000);
  },
  showBanner(sub, title, isBoss) {
    bannerSubEl.textContent = sub;
    bannerTitleEl.textContent = title;
    bannerEl.classList.toggle('boss-action', !!isBoss);
    bannerEl.classList.remove('hidden');
  },
  hideBanner() {
    bannerEl.classList.add('hidden');
  },
  showJudgement(text, cls) {
    judgementEl.textContent = text;
    judgementEl.className = `show ${cls}`;
    void judgementEl.offsetWidth;
    judgementEl.className = `show ${cls}`;
    clearTimeout(this._judgeTimer);
    this._judgeTimer = setTimeout(() => judgementEl.classList.add('hidden'), 680);
  },
  update(realNow) {
    if (this._hitStopUntil > 0 && realNow >= this._hitStopUntil) {
      this._hitStopUntil = 0;
      this._timeScale = 1.0;
    }
    if (this._impactUntil > 0) {
      const rem = this._impactUntil - realNow;
      if (rem <= 0) {
        postPass.uniforms.uImpact.value = 0;
        this._impactUntil = 0;
      } else {
        postPass.uniforms.uImpact.value = Math.min(1, rem / this._impactDur);
      }
    }
    if (this._chromaUntil > 0) {
      const rem = this._chromaUntil - realNow;
      if (rem <= 0) {
        postPass.uniforms.uChroma.value = 0;
        this._chromaUntil = 0;
      } else {
        postPass.uniforms.uChroma.value = rem / this._chromaDur;
      }
    }
    if (this._tintUntil > 0) {
      const rem = this._tintUntil - realNow;
      if (rem <= 0) {
        postPass.uniforms.uTintAmount.value = 0;
        this._tintUntil = 0;
      } else {
        postPass.uniforms.uTintAmount.value = (rem / this._tintDur) * 0.45;
      }
    }
  },
  getTimeScale() {
    return this._timeScale;
  },
};

const director = new ActionDirector({ hero, companion, bossRef, env, vfx, cameraRig, audio, qte, fx, state, bus });

// Non-blocking story dialogue strip
let dialogueTimer = null;
let currentDialogueText = '';
function showDialogue(bossId, key, durationMs = 3600) {
  const line = DIALOGUE[bossId]?.[key];
  if (!line) return;
  dialogueSpeaker.textContent = line.speaker;
  dialogueSpeaker.style.color = line.color;
  dialogueText.textContent = line.text;
  currentDialogueText = line.text;
  dialogueStrip.classList.remove('hidden');
  clearTimeout(dialogueTimer);
  dialogueTimer = setTimeout(() => {
    dialogueStrip.classList.add('hidden');
    currentDialogueText = '';
  }, durationMs);
}

// Skill unlock checks
function isSkillUnlocked(skillId) {
  const sk = SKILL_LIBRARY[skillId];
  if (!sk) return false;
  return sk.defaultUnlocked || state.save.unlockedSkills.includes(skillId);
}

// Dynamic Command Deck builder from state.equippedDeck
function renderCommandDeck() {
  commandDeck.innerHTML = '';
  state.equippedDeck.forEach((skillId, idx) => {
    const sk = SKILL_LIBRARY[skillId] || SKILL_LIBRARY.verse;
    const isUlt = sk.slotType === 'ultimate';
    const btn = document.createElement('button');
    btn.className = `cmd-btn${isUlt ? ' ultimate' : ''}`;
    btn.dataset.action = sk.id;
    btn.dataset.key = String(idx + 1);
    btn.innerHTML = `
      <span class="cmd-key">${idx + 1}</span>
      <span class="cmd-icon">${sk.icon}</span>
      <span class="cmd-copy">
        <strong>${sk.name}</strong>
        <small>${sk.shortDesc}</small>
      </span>
      <span class="cmd-cost ${sk.costClass}">${sk.costLabel}</span>
    `;
    btn.addEventListener('mouseenter', () => {
      if (!btn.disabled) audio.playUIHover();
    });
    btn.addEventListener('click', () => executeHeroAction(sk.id));
    commandDeck.appendChild(btn);
  });
}

function updateTimingModifiers() {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.duelist;
  const bonus = hasRelic(state, 'crimson_pendulum') ? 0.028 : 0;
  qte.setTimingModifiers(diff.windowScale, bonus);
}

function updateTitleRecord() {
  const s = state.save;
  const el = document.getElementById('title-best-record');
  if (!el) return;
  el.textContent = s.bestScore > 0
    ? `BEST: ${s.bestRank} · ${s.bestScore.toLocaleString()} · ECHO ${s.bestEcho}`
    : 'BEST: UNRANKED';
}

// Event-driven HUD updates
function syncHUD() {
  const b = state.boss;
  const h = state.hero;
  const effMaxAp = getHeroEffectiveMaxAp(state);

  document.getElementById('boss-index-label').textContent = b.indexLabel;
  document.getElementById('boss-name').textContent = b.name;
  document.getElementById('boss-phase-badge').textContent = b.broken ? 'BROKEN' : b.phase === 2 ? 'PHASE II' : 'PHASE I';

  const bPct = Math.max(0, (b.hp / b.maxHp) * 100);
  document.getElementById('boss-hp-fill').style.width = `${bPct}%`;
  document.getElementById('boss-hp-trail').style.width = `${bPct}%`;
  document.getElementById('boss-hp-text').textContent = `${Math.max(0, Math.ceil(b.hp))} / ${b.maxHp}`;

  const pPct = Math.max(0, (b.poise / b.maxPoise) * 100);
  document.getElementById('boss-poise-fill').style.width = `${pPct}%`;
  document.getElementById('boss-poise-text').textContent = b.broken ? 'STAGGERED' : `POISE ${Math.ceil(b.poise)}`;

  if (b.broken) {
    document.getElementById('boss-intent-name').textContent = 'RECOVERING';
  } else {
    const types = [...new Set(state.nextBossMove.beats.map((bt) => (bt.type || 'parry').toUpperCase()))].join('/');
    document.getElementById('boss-intent-name').textContent = `${state.nextBossMove.name} (${state.nextBossMove.beats.length}× ${types})`;
  }

  // Boss Gimmick Alerts Row
  const alertsEl = document.getElementById('boss-alerts-row');
  const chips = [];
  if (b.channeling) {
    chips.push(`<span class="alert-chip">⚡ CHANNEL: +${b.channeling.healAmount} HP — INTERRUPT!</span>`);
  }
  const feathers = arenaEvents.countByKind('feather');
  if (feathers > 0) {
    chips.push(`<span class="alert-chip feather">✦ ${feathers} FEATHER${feathers > 1 ? 'S' : ''} (+${feathers * 15}% DMG) · CLICK TO BREAK</span>`);
  }
  const curses = arenaEvents.countByKind('curse');
  if (curses > 0) {
    chips.push(`<span class="alert-chip curse">◈ ${curses} VOID SIGIL${curses > 1 ? 'S' : ''} · CLICK TO PURGE</span>`);
  }
  if (arenaEvents.countByKind('hymn') > 0) {
    chips.push(`<span class="alert-chip hymn">☼ HYMN CRYSTAL · CLICK FOR +1 AP</span>`);
  }
  alertsEl.innerHTML = chips.join('');

  // Hero Bars
  const hPct = Math.max(0, (h.hp / h.maxHp) * 100);
  document.getElementById('hero-hp-fill').style.width = `${hPct}%`;
  document.getElementById('hero-hp-trail').style.width = `${hPct}%`;
  document.getElementById('hero-hp-text').textContent = `${Math.max(0, Math.ceil(h.hp))} / ${h.maxHp}`;

  const pipsEl = document.getElementById('hero-ap-pips');
  if (pipsEl.children.length !== effMaxAp) {
    pipsEl.innerHTML = '';
    for (let i = 0; i < effMaxAp; i++) {
      const pip = document.createElement('div');
      pip.className = 'ap-pip';
      pipsEl.appendChild(pip);
    }
  }
  for (let i = 0; i < effMaxAp; i++) {
    pipsEl.children[i].classList.toggle('filled', i < h.ap);
  }

  document.getElementById('hero-res-fill').style.width = `${Math.min(100, h.resonance)}%`;
  document.getElementById('hero-res-text').textContent = `${Math.floor(h.resonance)}%`;

  // Lyra Companion Sync Bar & Button
  const sp = Math.min(100, Math.floor(h.spiritCharge));
  document.getElementById('hero-spirit-fill').style.width = `${sp}%`;
  document.getElementById('hero-spirit-text').textContent = `${sp}%`;
  const lyraReady = sp >= 100 && state.screen === 'playerTurn';
  lyraBtn.disabled = !lyraReady;
  lyraBtn.classList.toggle('ready', sp >= 100);

  const shieldBadge = document.getElementById('shield-badge');
  if (h.shield > 0) {
    shieldBadge.classList.remove('hidden');
    document.getElementById('shield-value').textContent = Math.ceil(h.shield);
  } else {
    shieldBadge.classList.add('hidden');
  }

  // Buffs & Curse Chips
  const buffsEl = document.getElementById('hero-buffs');
  const bChips = [];
  if (h.overdriveTurns > 0) bChips.push(`<span class="buff-chip">OVERDRIVE ×${h.overdriveMult} (${h.overdriveTurns})</span>`);
  if (h.curseTurns > 0 && !hasRelic(state, 'curse_ward')) bChips.push(`<span class="buff-chip curse">ASH CURSE (${h.curseTurns})</span>`);
  if (hasRelic(state, 'martyr_ring') && h.hp / h.maxHp < 0.55) bChips.push(`<span class="buff-chip">MARTYR +45%</span>`);
  buffsEl.innerHTML = bChips.join('');

  // Equipped Relic icons
  const relEl = document.getElementById('hero-relics');
  relEl.innerHTML = state.relics
    .map((id) => {
      const r = RELICS.find((x) => x.id === id);
      return r ? `<span class="relic-pip" title="${r.name}: ${r.desc}">${r.glyph}</span>` : '';
    })
    .join('');

  const streakPanel = document.getElementById('streak-panel');
  if (state.stats.currentStreak > 0) {
    streakPanel.classList.remove('hidden');
    document.getElementById('streak-count').textContent = state.stats.currentStreak;
    document.getElementById('streak-mult').textContent = `×${getStreakMultiplier(state.stats.currentStreak, hasRelic(state, 'crimson_pendulum')).toFixed(2)}`;
  } else {
    streakPanel.classList.add('hidden');
  }

  // Command Deck enabled state
  const canAct = state.screen === 'playerTurn';
  commandDeck.classList.toggle('locked', !canAct);
  commandDeck.querySelectorAll('.cmd-btn').forEach((btn) => {
    const sk = SKILL_LIBRARY[btn.dataset.action];
    if (!sk) return;
    const isUlt = sk.requiresFullResonance;
    const ok = isUlt ? h.resonance >= 100 : h.ap >= sk.apCost;
    btn.disabled = !canAct || !ok;
    btn.classList.toggle('ready', !!isUlt && h.resonance >= 100);
  });

  // Defend Legend visibility during Boss Turn
  defendPad.classList.toggle('hidden', state.screen !== 'bossTurn');
  if (state.screen === 'bossTurn') {
    const activeType = qte.active?.mode === 'defend' ? qte.active.type : null;
    defendPad.querySelectorAll('.def-btn').forEach((btn) => {
      btn.classList.toggle('active-prompt', btn.dataset.defend === activeType);
    });
  }
}

bus.on('stateChanged', syncHUD);

// Refresh defendPad highlight cleanly while QTE switches beats
setInterval(() => {
  if (state.screen === 'bossTurn') {
    const activeType = qte.active?.mode === 'defend' ? qte.active.type : null;
    defendPad.querySelectorAll('.def-btn').forEach((btn) => {
      btn.classList.toggle('active-prompt', btn.dataset.defend === activeType);
    });
  }
}, 60);

function dealDamageToBoss(rawDamage, poiseDmg, cssClass = 'hero-hit', tag = '') {
  const overdrive = state.hero.overdriveTurns > 0 ? state.hero.overdriveMult : 1.0;
  const breakMult = state.boss.broken ? 1.45 : 1.0;
  const martyrMult = hasRelic(state, 'martyr_ring') && state.hero.hp / state.hero.maxHp < 0.55 ? 1.45 : 1.0;
  const finalDmg = Math.max(1, Math.round(rawDamage * overdrive * breakMult * martyrMult));
  const poiseMult = hasRelic(state, 'shatter_sigil') ? 1.4 : 1.0;

  state.boss.hp = Math.max(0, state.boss.hp - finalDmg);
  state.stats.totalDamageDealt += finalDmg;
  state.stats.bossDamage += finalDmg;
  if (!state.boss.broken && poiseDmg > 0) {
    state.boss.poise = Math.max(0, state.boss.poise - Math.round(poiseDmg * poiseMult));
  }
  vfx.spawnFloatingNumber(new THREE.Vector3(0, 2.8, bossRef.current.homePos.z), finalDmg, cssClass, tag);
  bus.emit('stateChanged');
  return finalDmg;
}

async function clearSigilsWithReward(predicate = () => true, silentIfEmpty = true) {
  const removed = arenaEvents.removeAll(predicate);
  if (removed.length === 0) {
    if (!silentIfEmpty) return 0;
    return 0;
  }
  for (const item of removed) {
    state.stats.totalSigilsShattered++;
    state.stats.bossSigilsShattered++;
    await director.playSigilShot(item.pos, item.kind);
    if (item.kind === 'hymn') {
      state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + 1);
      state.hero.resonance = Math.min(100, state.hero.resonance + 25);
      state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + 18);
    } else {
      state.hero.resonance = Math.min(100, state.hero.resonance + 12);
      state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + 14);
      dealDamageToBoss(28, 12, 'parried', 'PURGE');
    }
  }
  if (arenaEvents.countByKind('curse') === 0) {
    state.hero.curseTurns = 0;
  }
  bus.emit('stateChanged');
  return removed.length;
}

async function tryInterruptBossChannel() {
  if (!state.boss.channeling) return false;
  state.boss.channeling = null;
  state.stats.totalInterrupts++;
  state.stats.bossInterrupts++;
  await director.playBossChannelInterrupt(Math.round(state.boss.maxHp * 0.08), dealDamageToBoss);
  bus.emit('stateChanged');
  return true;
}

function swapBoss(bossIndex, keepEndlessTier = false) {
  if (bossRef.current) scene.remove(bossRef.current.root);
  arenaEvents.clearAll();
  const def = BOSSES[bossIndex];
  const newBoss = buildBoss(def.id);
  bossRef.current = newBoss;
  scene.add(newBoss.root);
  env.applyPalette(def.palette);
  audio.setIntensity(bossIndex === 2 || state.endlessTier > 1 ? 3 : bossIndex === 1 ? 2 : 1);

  state.bossIndex = bossIndex;
  state.bossMoveCursor = 0;
  state.bossTurns = 1;
  state.boss = makeBossState(def, state.difficulty, keepEndlessTier ? state.endlessTier : state.endlessTier);
  state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + (bossIndex === 0 && state.endlessTier === 1 ? 0 : 95));
  state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), hasRelic(state, 'quick_litany') ? 4 : 3);
  state.hero.shield = 0;
  state.hero.overdriveTurns = 0;
  state.hero.curseTurns = 0;
  const startRes = (bossIndex === 0 && state.endlessTier === 1 ? 35 : Math.min(100, state.hero.resonance + 25)) + (hasRelic(state, 'finale_crown') ? 30 : 0);
  state.hero.resonance = Math.min(100, startRes);
  if (hasRelic(state, 'gilded_feather')) state.hero.spiritCharge = 100;

  state.stats.bossParries = 0;
  state.stats.bossPerfects = 0;
  state.stats.bossMisses = 0;
  state.stats.bossDamage = 0;
  state.stats.bossInterrupts = 0;
  state.stats.bossSigilsShattered = 0;
  state.stats.bossMaxStreak = 0;

  updateTimingModifiers();
  pickNextBossMove(state);
  hero.resetPose();
  companion.resetPose();
  bus.emit('stateChanged');
}

async function handleBossPostHitChecks() {
  const def = BOSSES[state.bossIndex];

  if (state.boss.hp <= 0) {
    await onBossDefeated(def);
    return true;
  }

  // Phase II transition
  if (state.boss.phase === 1 && state.boss.hp / state.boss.maxHp <= state.boss.phaseThreshold) {
    state.boss.phase = 2;
    state.bossMoveCursor = 0;
    pickNextBossMove(state);
    bus.emit('stateChanged');
    showDialogue(def.id, 'phase2', 4000);
    await director.playPhaseTransition(def);
  }

  // Poise Break check!
  if (!state.boss.broken && state.boss.poise <= 0) {
    state.boss.broken = true;
    state.boss.breakBonusTurn = true;
    state.boss.channeling = null;
    state.stats.breaksTriggered++;
    if (hasRelic(state, 'shatter_sigil')) {
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 28);
      state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + 2);
    }
    bus.emit('stateChanged');
    showDialogue(def.id, 'breakLine', 3000);
    await director.playMonolithShatter(Math.round(state.boss.maxHp * 0.14), dealDamageToBoss);
    if (state.boss.hp <= 0) {
      await onBossDefeated(def);
      return true;
    }
  }
  return false;
}

function saveRunRecords(isVictory = false) {
  const s = state.save;
  s.bestScore = Math.max(s.bestScore, state.stats.totalScore);
  s.bestRank = s.bestRank === '-' ? state.stats.lastGrade : betterRank(s.bestRank, state.stats.lastGrade);
  s.maxStreak = Math.max(s.maxStreak, state.stats.maxStreak);
  s.bestEcho = Math.max(s.bestEcho, state.endlessTier);
  if (isVictory) s.wins++;
  writeSaveData(s);
}

function renderRelicDraft() {
  const available = RELICS.filter((r) => !state.relics.includes(r.id));
  const pool = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
  state.pendingRelicChoices = pool;
  selectedRelicId = null;

  const container = document.getElementById('relic-draft');
  const nextBtn = document.getElementById('btn-next-boss');
  container.innerHTML = '';

  if (pool.length === 0) {
    nextBtn.disabled = false;
    nextBtn.textContent = state.bossIndex === BOSSES.length - 1
      ? `ASCEND TO ECHO ${toRoman(state.endlessTier + 1)}`
      : 'ASCEND TO NEXT TRIAL';
    container.innerHTML = '<div class="interlude-note" style="grid-column:1/-1;margin:8px 0;">All 12 Sanctum Relics already claimed. Your arsenal is complete!</div>';
    return;
  }

  nextBtn.disabled = true;
  nextBtn.textContent = 'PICK A RELIC';

  pool.forEach((r) => {
    const card = document.createElement('button');
    card.className = 'relic-card';
    card.innerHTML = `
      <div class="relic-glyph">${r.glyph}</div>
      <div class="relic-tag">${r.tag}</div>
      <div class="relic-name">${r.name}</div>
      <div class="relic-desc">${r.desc}</div>
    `;
    card.addEventListener('click', () => {
      audio.playRelicPick();
      selectedRelicId = r.id;
      container.querySelectorAll('.relic-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      nextBtn.disabled = false;
      nextBtn.textContent = state.bossIndex === BOSSES.length - 1
        ? `ASCEND TO ECHO ${toRoman(state.endlessTier + 1)}`
        : 'ASCEND TO NEXT TRIAL';
    });
    container.appendChild(card);
  });
}

async function onBossDefeated(def) {
  state.screen = 'animating';
  qte.cancel();
  arenaEvents.clearAll();
  bus.emit('stateChanged');

  showDialogue(def.id, 'defeat', 3000);
  await director.playOverkillFinisher(bossRef.current.homePos);

  audio.playVictory();
  vfx.spawnPillar(bossRef.current.homePos, 0xffe490, 2.8, 28, 1.3);
  vfx.burstParticles(new THREE.Vector3(0, 2.4, bossRef.current.homePos.z), 95, { color: 0xffdf7a, speedMin: 5, speedMax: 18, scale: 1.5 });
  fx.triggerImpact(1.0, 0, 0.22);
  cameraRig.setShot('victory');
  bossRef.current.bodyPivot.visible = false;

  // Compute Fight Rank & Score
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.duelist;
  const fightRank = computeFightRank({
    perfects: state.stats.bossPerfects,
    parries: state.stats.bossParries,
    misses: state.stats.bossMisses,
    interrupts: state.stats.bossInterrupts,
    sigilsShattered: state.stats.bossSigilsShattered,
    turnNumber: state.bossTurns,
    maxStreak: state.stats.bossMaxStreak,
    diffMult: diff.scoreMult,
  });
  state.stats.lastGrade = fightRank.grade;
  state.stats.lastScore = fightRank.score;
  state.stats.totalScore += fightRank.score;

  // Unlock Vesper Requiem permanently after defeating Vaelor!
  let unlockedMsg = '';
  if (def.id === 'vaelor' && !state.save.unlockedSkills.includes('requiem')) {
    state.save.unlockedSkills.push('requiem');
    unlockedMsg = '✦ NEW SKILL UNLOCKED: VESPER REQUIEM (Open EDIT DECK to equip!)';
  }
  saveRunRecords(state.bossIndex === BOSSES.length - 1);

  await new Promise((r) => setTimeout(r, 700));

  const showInterlude = state.bossIndex < BOSSES.length - 1 || state.endlessMode;
  if (showInterlude) {
    state.screen = 'interlude';
    hud.classList.add('hidden');
    document.getElementById('interlude-eyebrow').textContent = state.bossIndex === BOSSES.length - 1
      ? `ECHO ${toRoman(state.endlessTier)} CLEARED`
      : 'SOVEREIGN VANQUISHED';
    document.getElementById('interlude-title').textContent = def.defeatLine;
    document.getElementById('interlude-note').textContent = state.bossIndex === BOSSES.length - 1
      ? `The cathedral folds back into dawn. Echo ${toRoman(state.endlessTier + 1)} awaits with fiercer foes.`
      : def.nextNote;
    document.querySelector('#interlude-rank .rank-letter').textContent = fightRank.grade;
    document.querySelector('#interlude-rank .rank-score').textContent = fightRank.score.toLocaleString();
    document.getElementById('interlude-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${state.stats.bossPerfects}</div><div class="stat-lbl">PERFECTS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.bossInterrupts}</div><div class="stat-lbl">INTERRUPTS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.bossSigilsShattered}</div><div class="stat-lbl">SIGILS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.bossMaxStreak}</div><div class="stat-lbl">MAX STREAK</div></div>
    `;
    const ub = document.getElementById('unlock-banner');
    if (unlockedMsg) {
      ub.textContent = unlockedMsg;
      ub.classList.remove('hidden');
    } else {
      ub.classList.add('hidden');
    }
    renderRelicDraft();
    interludeScreen.classList.remove('hidden');
  } else {
    state.screen = 'victory';
    hud.classList.add('hidden');
    document.getElementById('end-eyebrow').textContent = `ALL SOVEREIGNS VANQUISHED · ${diff.name}`;
    document.getElementById('end-title').textContent = 'VESPERS FULFILLED';
    document.querySelector('#end-rank .rank-letter').textContent = state.stats.lastGrade;
    document.querySelector('#end-rank .rank-score').textContent = state.stats.totalScore.toLocaleString();
    document.getElementById('end-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${state.stats.perfectParries}</div><div class="stat-lbl">PERFECTS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.totalInterrupts}</div><div class="stat-lbl">INTERRUPTS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.totalSigilsShattered}</div><div class="stat-lbl">SIGILS</div></div>
      <div class="stat-box"><div class="stat-val">${state.stats.maxStreak}</div><div class="stat-lbl">BEST STREAK</div></div>
    `;
    document.getElementById('end-record-note').textContent =
      `Saved Best: ${state.save.bestRank} · ${state.save.bestScore.toLocaleString()} pts · ${state.relics.length} Relics carried`;
    const contBtn = document.getElementById('btn-continue-echo');
    contBtn.textContent = `ASCEND TO ECHO ${toRoman(state.endlessTier + 1)}`;
    contBtn.classList.remove('hidden');
    endScreen.classList.remove('hidden');
  }
  bus.emit('stateChanged');
}

async function onHeroDefeated() {
  state.screen = 'defeat';
  qte.cancel();
  arenaEvents.clearAll();
  audio.playDefeat();
  saveRunRecords(false);
  hud.classList.add('hidden');
  document.getElementById('end-eyebrow').textContent = 'LIGHT EXTINGUISHED';
  document.getElementById('end-title').textContent = 'DUEL LOST';
  document.querySelector('#end-rank .rank-letter').textContent = state.stats.lastGrade !== '-' ? state.stats.lastGrade : 'D';
  document.querySelector('#end-rank .rank-score').textContent = state.stats.totalScore.toLocaleString();
  document.getElementById('end-stats').innerHTML = `
    <div class="stat-box"><div class="stat-val">${state.bossIndex + 1} / 3</div><div class="stat-lbl">TRIAL REACHED</div></div>
    <div class="stat-box"><div class="stat-val">${state.stats.perfectParries}</div><div class="stat-lbl">PERFECTS</div></div>
    <div class="stat-box"><div class="stat-val">${state.stats.maxStreak}</div><div class="stat-lbl">BEST STREAK</div></div>
    <div class="stat-box"><div class="stat-val">ECHO ${toRoman(state.endlessTier)}</div><div class="stat-lbl">TIER</div></div>
  `;
  document.getElementById('end-record-note').textContent = `Best Score: ${state.save.bestScore.toLocaleString()} (${state.save.bestRank})`;
  document.getElementById('btn-continue-echo').classList.add('hidden');
  endScreen.classList.remove('hidden');
  bus.emit('stateChanged');
}

// Free Companion Duo Burst action (E or button!)
async function executeLyraAssist() {
  if (state.screen !== 'playerTurn' || state.hero.spiritCharge < 100) return;
  audio.unlock();
  state.hero.spiritCharge = 0;
  state.screen = 'animating';
  bus.emit('stateChanged');

  const baseDmg = hasRelic(state, 'gilded_feather') ? 280 : 180;
  await director.playLyraDuoBurst(
    baseDmg,
    58,
    dealDamageToBoss,
    () => clearSigilsWithReward(),
    () => tryInterruptBossChannel()
  );

  if (hasRelic(state, 'vampiric_censer')) {
    state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 24);
    vfx.spawnFloatingNumber(hero.homePos.clone().add(new THREE.Vector3(0, 2.3, 0)), '+24', 'heal', 'CENSER');
  }
  state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + 1);

  const dead = await handleBossPostHitChecks();
  if (dead) return;
  state.screen = 'playerTurn';
  bus.emit('stateChanged');
}

async function executeHeroAction(skillId) {
  if (state.screen !== 'playerTurn') return;
  const skill = SKILL_LIBRARY[skillId];
  if (!skill) return;

  if (skill.requiresFullResonance) {
    if (state.hero.resonance < 100) return;
    state.hero.resonance = 0;
  } else {
    if (state.hero.ap < skill.apCost) return;
    state.hero.ap -= skill.apCost;
    state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + (skill.apGain || 0));
    state.hero.resonance = Math.min(100, state.hero.resonance + (skill.resonanceGain || 0));
  }

  if (skill.hpCostPct) {
    const cost = Math.min(state.hero.hp - 1, Math.round(state.hero.maxHp * skill.hpCostPct));
    if (cost > 0) {
      state.hero.hp -= cost;
      vfx.spawnFloatingNumber(hero.homePos.clone().add(new THREE.Vector3(0, 2.3, 0)), `-${cost}`, 'enemy-hit', 'BLOOD');
    }
  }
  state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + (skill.spiritGain || 10));

  audio.unlock();
  audio.playUIClick();
  state.screen = 'animating';
  bus.emit('stateChanged');

  if (skillId === 'sanctum') {
    state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + skill.heal);
    state.hero.shield = Math.min(140, state.hero.shield + skill.shield);
    state.hero.overdriveTurns = skill.overdriveTurns;
    state.hero.overdriveMult = skill.overdriveMult;
    if (skill.cleanses) state.hero.curseTurns = 0;
    bus.emit('stateChanged');
  }

  const perfectMult = hasRelic(state, 'sun_chalice') ? 1.64 : 1.36;
  const hooks = {
    skillDef: skill,
    perfectMult,
    finaleRelicMult: hasRelic(state, 'finale_crown') ? 1.5 : 1.0,
    streakScaleMult: 1 + Math.min(state.stats.currentStreak, 12) * 0.08,
    onOffensivePerfect: (isPerfect) => {
      if (isPerfect) {
        state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + 10);
        if (hasRelic(state, 'sun_chalice')) {
          state.hero.resonance = Math.min(100, state.hero.resonance + 8);
        }
      }
    },
    onClearAllSigils: skill.clearsSigils ? () => clearSigilsWithReward() : null,
    onClearOneSigil: skill.clearsOneSigil ? () => {
      const target = arenaEvents.getAll()[0];
      return target ? clearSigilsWithReward((it) => it.id === target.id) : null;
    } : null,
    onTryInterrupt: skill.interrupts ? () => tryInterruptBossChannel() : null,
  };

  let skillDamageTotal = 0;
  const trackedDamage = (dmg, poise, cls, tag) => {
    skillDamageTotal += dealDamageToBoss(dmg, poise, cls, tag);
  };

  await director.playHeroSkill(skillId, trackedDamage, hooks);

  // Echo Edge relic: extra golden follow-up hit!
  if (hasRelic(state, 'echo_edge') && skillDamageTotal > 0 && state.boss.hp > 0 && skillId !== 'sanctum') {
    await new Promise((r) => setTimeout(r, 120));
    dealDamageToBoss(Math.round(skillDamageTotal * 0.32), 10, 'parried', 'ECHO');
  }

  if (state.hero.overdriveTurns > 0 && skillId !== 'sanctum') {
    state.hero.overdriveTurns--;
  }

  const dead = await handleBossPostHitChecks();
  if (dead) return;

  if (state.boss.breakBonusTurn) {
    state.boss.breakBonusTurn = false;
    state.screen = 'playerTurn';
    bus.emit('stateChanged');
    return;
  }

  await runBossTurn();
}

async function runBossTurn() {
  state.screen = 'bossTurn';
  bus.emit('stateChanged');
  const def = BOSSES[state.bossIndex];

  // Resolve boss channel heal if player failed to interrupt!
  if (state.boss.channeling) {
    const ch = state.boss.channeling;
    state.boss.channeling = null;
    const heal = hasRelic(state, 'curse_ward') ? Math.round(ch.healAmount * 0.45) : ch.healAmount;
    state.boss.hp = Math.min(state.boss.maxHp, state.boss.hp + heal);
    vfx.spawnPillar(bossRef.current.homePos, 0xffd27a, 1.5, 16, 0.7);
    vfx.spawnFloatingNumber(new THREE.Vector3(0, 3.0, bossRef.current.homePos.z), `+${heal}`, 'heal', 'PRAYER HEAL');
    audio.playSanctum();
    bus.emit('stateChanged');
    await new Promise((r) => setTimeout(r, 520));
  }

  // Recover from break after skipping one attack
  if (state.boss.broken) {
    state.boss.broken = false;
    state.boss.poise = state.boss.maxPoise;
    fx.showJudgement('RECOVERED', 'good');
    await new Promise((r) => setTimeout(r, 620));
    finishRoundAndStartPlayerTurn();
    return;
  }

  const featherCount = arenaEvents.countByKind('feather');
  const featherDmgMult = 1 + featherCount * 0.15;
  const move = state.nextBossMove;

  const outcome = await director.playBossAttack(move, (rawDmg, result, _idx, beatType) => {
    const boosted = Math.round(rawDmg * featherDmgMult);
    if (result === 'perfect') {
      state.stats.totalParries++;
      state.stats.bossParries++;
      state.stats.perfectParries++;
      state.stats.bossPerfects++;
      state.stats.currentStreak++;
      state.stats.maxStreak = Math.max(state.stats.maxStreak, state.stats.currentStreak);
      state.stats.bossMaxStreak = Math.max(state.stats.bossMaxStreak, state.stats.currentStreak);
      state.hero.resonance = Math.min(100, state.hero.resonance + 18);
      state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + (beatType === 'parry' ? 20 : 16));
      state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + 1);
      if (hasRelic(state, 'mirror_shard')) {
        dealDamageToBoss(50, 8, 'parried', 'REFLECT');
      }
    } else if (result === 'good') {
      state.stats.totalParries++;
      state.stats.bossParries++;
      if (hasRelic(state, 'iron_vesper')) {
        state.stats.currentStreak++;
        state.stats.maxStreak = Math.max(state.stats.maxStreak, state.stats.currentStreak);
      }
      state.hero.resonance = Math.min(100, state.hero.resonance + 9);
      state.hero.spiritCharge = Math.min(100, state.hero.spiritCharge + 8);
      applyHeroDamage(Math.max(1, Math.round(boosted * 0.25)));
    } else {
      state.stats.misses++;
      state.stats.bossMisses++;
      state.stats.currentStreak = 0;
      const missDmg = hasRelic(state, 'iron_vesper') ? Math.round(boosted * 0.7) : boosted;
      applyHeroDamage(missDmg);
    }
    bus.emit('stateChanged');
  });

  if (state.hero.hp <= 0) {
    await onHeroDefeated();
    return;
  }

  // Trigger unique Boss Gimmicks attached to this move!
  if (move.triggersGimmick === 'channel_heal' && !state.boss.channeling && state.boss.hp > 0) {
    const healAmt = Math.round(state.boss.maxHp * 0.14);
    state.boss.channeling = { name: 'ABYSSAL LITANY', healAmount: healAmt, turnsLeft: 1 };
    audio.playChannelStart();
    vfx.spawnAstrolabe(new THREE.Vector3(0, 2.5, bossRef.current.homePos.z), 0xffd27a, 0xffe8a6, 1.1);
    showDialogue(def.id, 'gimmick', 4200);
  } else if (move.triggersGimmick === 'spawn_feathers') {
    const added = arenaEvents.spawn('feather', 2, state.turnNumber);
    if (added.length > 0) showDialogue(def.id, 'gimmick', 4000);
  } else if (move.triggersGimmick === 'spawn_curse') {
    const added = arenaEvents.spawn('curse', 2, state.turnNumber);
    if (added.length > 0) {
      state.hero.curseTurns = 3;
      showDialogue(def.id, 'gimmick', 4200);
    }
  }

  // Parrying/evading every beat triggers Solar Riposte!
  if (outcome.allParried) {
    const streakMult = getStreakMultiplier(state.stats.currentStreak, hasRelic(state, 'crimson_pendulum'));
    const perfectBonus = outcome.allPerfect ? 1.38 : 1.0;
    const ripDmg = Math.round(move.riposteDamage * streakMult * perfectBonus);
    await director.playSolarRiposte(ripDmg, move.poisePenaltyOnFullParry, state.stats.currentStreak, dealDamageToBoss);
    if (hasRelic(state, 'vampiric_censer')) {
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 24);
    }
    const dead = await handleBossPostHitChecks();
    if (dead) return;
  }

  // Check mirror shard kill edge case
  if (state.boss.hp <= 0) {
    await onBossDefeated(def);
    return;
  }

  finishRoundAndStartPlayerTurn();
}

function finishRoundAndStartPlayerTurn() {
  // Ash Curse burn tick!
  if (state.hero.curseTurns > 0 && !hasRelic(state, 'curse_ward')) {
    applyHeroDamage(10, 'CURSE');
    state.hero.curseTurns--;
    if (state.hero.hp <= 0) {
      onHeroDefeated();
      return;
    }
  }
  if (hasRelic(state, 'martyr_ring') && state.hero.hp / state.hero.maxHp < 0.55) {
    state.hero.shield = Math.min(140, state.hero.shield + 18);
  }

  // Periodic Golden Hymn Crystal interactive arena event!
  if (state.turnNumber >= 1 && state.turnNumber % 3 === 1 && arenaEvents.countByKind('hymn') === 0) {
    arenaEvents.spawn('hymn', 1, state.turnNumber);
  }

  const apGain = hasRelic(state, 'quick_litany') ? 2 : 1;
  state.hero.ap = Math.min(getHeroEffectiveMaxAp(state), state.hero.ap + apGain);
  pickNextBossMove(state);
  state.turnNumber++;
  state.bossTurns++;
  state.screen = 'playerTurn';
  bus.emit('stateChanged');
}

function applyHeroDamage(amount, label = '') {
  let rem = amount;
  if (state.hero.shield > 0) {
    const absorbed = Math.min(state.hero.shield, rem);
    state.hero.shield -= absorbed;
    rem -= absorbed;
  }
  if (rem > 0) {
    state.hero.hp = Math.max(0, state.hero.hp - rem);
    vfx.spawnFloatingNumber(new THREE.Vector3(hero.homePos.x, 2.35, hero.homePos.z), `-${rem}`, 'enemy-hit', label);
  } else {
    vfx.spawnFloatingNumber(new THREE.Vector3(hero.homePos.x, 2.35, hero.homePos.z), 'WARDED', 'parried');
  }
}

let skipIntroRequested = false;

async function startNewRun() {
  audio.unlock();
  audio.playUIClick();
  state = createInitialState({
    difficulty: selectedDifficulty,
    endlessMode: selectedEndless,
    equippedDeck: selectedDeck,
  });
  renderCommandDeck();
  swapBoss(0);
  titleScreen.classList.add('hidden');
  interludeScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.add('hidden');
  skipIntroRequested = false;
  state.screen = 'intro';
  bus.emit('stateChanged');
  showDialogue(BOSSES[0].id, 'intro', 3800);
  await director.playBossEntrance(BOSSES[0], () => skipIntroRequested);
  showDialogue(BOSSES[0].id, 'reply', 3400);
  hud.classList.remove('hidden');
  state.screen = 'playerTurn';
  bus.emit('stateChanged');
}

async function startNextBoss(fromVictoryEcho = false) {
  audio.unlock();
  audio.playUIClick();
  if (!fromVictoryEcho && selectedRelicId && !state.relics.includes(selectedRelicId)) {
    state.relics.push(selectedRelicId);
  }
  selectedRelicId = null;
  interludeScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.add('hidden');

  let nextIdx = state.bossIndex + 1;
  if (nextIdx >= BOSSES.length) {
    nextIdx = 0;
    state.endlessTier++;
    state.endlessMode = true;
  }

  state.equippedDeck = [...selectedDeck];
  renderCommandDeck();
  swapBoss(nextIdx, true);
  skipIntroRequested = false;
  state.screen = 'intro';
  bus.emit('stateChanged');
  showDialogue(BOSSES[nextIdx].id, 'intro', 3600);
  await director.playBossEntrance(BOSSES[nextIdx], () => skipIntroRequested);
  showDialogue(BOSSES[nextIdx].id, 'reply', 3200);
  hud.classList.remove('hidden');
  state.screen = 'playerTurn';
  bus.emit('stateChanged');
}

// Deck Loadout Modal
function openDeckModal() {
  audio.unlock();
  audio.playUIClick();
  deckDraftSlotIndex = null;
  renderDeckModal();
  deckModal.classList.remove('hidden');
}

function renderDeckModal() {
  const slotsEl = document.getElementById('deck-slots-preview');
  slotsEl.innerHTML = '';
  selectedDeck.forEach((id, i) => {
    const sk = SKILL_LIBRARY[id];
    const el = document.createElement('button');
    el.className = `deck-slot${deckDraftSlotIndex === i ? ' selected' : ''}`;
    el.textContent = `[${i + 1}] ${sk?.name || id}`;
    if (i < 3) {
      el.addEventListener('click', () => {
        deckDraftSlotIndex = i;
        renderDeckModal();
      });
    } else {
      el.disabled = true;
    }
    slotsEl.appendChild(el);
  });

  const grid = document.getElementById('deck-library-grid');
  grid.innerHTML = '';
  Object.values(SKILL_LIBRARY)
    .filter((sk) => sk.slotType === 'standard')
    .forEach((sk) => {
      const unlocked = isSkillUnlocked(sk.id);
      const eqIdx = selectedDeck.indexOf(sk.id);
      const btn = document.createElement('button');
      btn.className = `deck-item${eqIdx >= 0 ? ' equipped' : ''}`;
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <span class="deck-item-icon">${sk.icon}</span>
        <span class="deck-item-copy">
          <strong>${sk.name}</strong>
          <small>${unlocked ? `${sk.shortDesc} · ${sk.costLabel}` : `Locked — ${sk.unlockHint}`}</small>
        </span>
        <span class="deck-item-badge">${eqIdx >= 0 ? `SLOT ${eqIdx + 1}` : unlocked ? 'EQUIP' : 'LOCKED'}</span>
      `;
      btn.addEventListener('click', () => {
        if (!unlocked || eqIdx >= 0) return;
        audio.playUIClick();
        const targetSlot = deckDraftSlotIndex !== null && deckDraftSlotIndex < 3 ? deckDraftSlotIndex : 2;
        selectedDeck[targetSlot] = sk.id;
        deckDraftSlotIndex = (targetSlot + 1) % 3;
        renderDeckModal();
      });
      grid.appendChild(btn);
    });
}

// Button bindings
document.getElementById('btn-start').addEventListener('click', startNewRun);
document.getElementById('btn-next-boss').addEventListener('click', () => startNextBoss(false));
document.getElementById('btn-continue-echo').addEventListener('click', () => startNextBoss(true));
document.getElementById('btn-retry').addEventListener('click', startNewRun);
document.getElementById('btn-open-deck').addEventListener('click', openDeckModal);
document.getElementById('btn-interlude-deck').addEventListener('click', openDeckModal);
document.getElementById('btn-deck-close').addEventListener('click', () => {
  deckModal.classList.add('hidden');
  state.equippedDeck = [...selectedDeck];
  renderCommandDeck();
  syncHUD();
});
lyraBtn.addEventListener('click', executeLyraAssist);

// Difficulty & Endless selectors
document.querySelectorAll('.diff-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    audio.unlock();
    audio.playUIHover();
    selectedDifficulty = pill.dataset.diff;
    document.querySelectorAll('.diff-pill').forEach((p) => p.classList.toggle('active', p === pill));
  });
});
document.getElementById('opt-endless').addEventListener('change', (e) => {
  selectedEndless = e.target.checked;
});

// Clickable Defense Pad buttons (mouse/mobile accessibility!)
defendPad.querySelectorAll('.def-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    if (state.screen === 'bossTurn') qte.triggerInput(btn.dataset.defend);
  });
});

// Hover cursor & 3D Sigil Raycasting on Canvas!
canvas.addEventListener('pointermove', (e) => {
  if (state.screen !== 'playerTurn') {
    arenaEvents.setHovered(null);
    canvas.style.cursor = 'default';
    return;
  }
  const hit = arenaEvents.pickAtClientXY(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
  arenaEvents.setHovered(hit ? hit.id : null);
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.screen === 'intro') {
    skipIntroRequested = true;
    return;
  }
  if (state.screen === 'playerTurn') {
    const hit = arenaEvents.pickAtClientXY(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
    if (hit) {
      clearSigilsWithReward((it) => it.id === hit.id);
      return;
    }
  }
  if (state.screen === 'animating' && qte.active?.mode === 'offense') {
    qte.triggerInput('strike');
    return;
  }
  if (state.screen === 'bossTurn' && qte.active) {
    // Clicking the QTE ring directly matches its prompt cleanly for mouse/touch convenience
    qte.triggerInput('any');
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (!deckModal.classList.contains('hidden')) {
      deckModal.classList.add('hidden');
      state.equippedDeck = [...selectedDeck];
      renderCommandDeck();
      syncHUD();
      return;
    }
    if (!settingsModal.classList.contains('hidden')) {
      settingsModal.classList.add('hidden');
      return;
    }
  }
  if (k === 'm') {
    state.settings.muted = !state.settings.muted;
    audio.applySettings(state.settings);
    document.getElementById('btn-mute').textContent = state.settings.muted ? '✕' : '♪';
    return;
  }
  if (state.screen === 'intro' && (k === ' ' || k === 'enter' || k === 'escape')) {
    e.preventDefault();
    skipIntroRequested = true;
    return;
  }
  if (state.screen === 'animating' && qte.active?.mode === 'offense' && (k === ' ' || k === 'enter')) {
    e.preventDefault();
    audio.unlock();
    qte.triggerInput('strike');
    return;
  }
  if (state.screen === 'bossTurn' && qte.active?.mode === 'defend') {
    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      audio.unlock();
      qte.triggerInput('parry');
    } else if (k === 'shift' || k === 'a' || k === 'd' || k === 'arrowleft' || k === 'arrowright') {
      e.preventDefault();
      audio.unlock();
      qte.triggerInput('dodge');
    } else if (k === 'w' || k === 'arrowup' || k === 'j') {
      e.preventDefault();
      audio.unlock();
      qte.triggerInput('jump');
    }
    return;
  }
  if (state.screen === 'playerTurn') {
    if (k === '1' && state.equippedDeck[0]) executeHeroAction(state.equippedDeck[0]);
    else if (k === '2' && state.equippedDeck[1]) executeHeroAction(state.equippedDeck[1]);
    else if (k === '3' && state.equippedDeck[2]) executeHeroAction(state.equippedDeck[2]);
    else if (k === '4' && state.equippedDeck[3]) executeHeroAction(state.equippedDeck[3]);
    else if (k === 'e') executeLyraAssist();
  }
});

// Settings modal & utility controls
document.getElementById('btn-mute').addEventListener('click', () => {
  audio.unlock();
  state.settings.muted = !state.settings.muted;
  audio.applySettings(state.settings);
  document.getElementById('btn-mute').textContent = state.settings.muted ? '✕' : '♪';
});
document.getElementById('btn-settings').addEventListener('click', () => {
  audio.unlock();
  settingsModal.classList.remove('hidden');
});
document.getElementById('btn-settings-close').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});
document.getElementById('opt-master').addEventListener('input', (e) => {
  state.settings.masterVolume = parseFloat(e.target.value);
  audio.applySettings(state.settings);
});
document.getElementById('opt-music').addEventListener('input', (e) => {
  state.settings.musicVolume = parseFloat(e.target.value);
  audio.applySettings(state.settings);
});
document.getElementById('opt-shake').addEventListener('input', (e) => {
  state.settings.shakeStrength = parseFloat(e.target.value);
  cameraRig.shakeStrength = state.settings.shakeStrength;
});
document.getElementById('opt-reduce-flash').addEventListener('change', (e) => {
  state.settings.reduceFlash = e.target.checked;
});
document.getElementById('opt-quality').addEventListener('change', (e) => {
  applyQuality(e.target.value);
});
document.getElementById('opt-reduce-motion').addEventListener('change', (e) => {
  state.settings.reduceMotion = e.target.checked;
  cameraRig.reduceMotion = e.target.checked;
});

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
});

// Render loop using r187 THREE.Timer
const timer = new THREE.Timer();
timer.connect(document);
let elapsed = 0;
let avgFrameMs = 16.7;

renderer.setAnimationLoop(() => {
  timer.update();
  const realDt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
  avgFrameMs = avgFrameMs * 0.92 + realDt * 1000 * 0.08;
  const realNow = performance.now() / 1000;

  fx.update(realNow);
  const simDt = realDt * fx.getTimeScale();
  elapsed += simDt;

  postPass.uniforms.uTime.value = elapsed;
  env.update(simDt, elapsed);
  hero.updateIdle(simDt, elapsed, state.hero.shield > 0, state.hero.resonance / 100);
  companion.updateIdle(simDt, elapsed, state.hero.spiritCharge / 100);
  arenaEvents.update(simDt, elapsed);
  const idleBossHeight = state.screen !== 'intro' && state.screen !== 'bossTurn' && state.screen !== 'animating';
  if (bossRef.current) bossRef.current.updateIdle(simDt, elapsed, state.boss.broken, idleBossHeight);
  vfx.update(simDt);
  qte.update();
  cameraRig.update(realDt);

  composer.render();
});

// Read-only debug handle for automated rendering / state verification
Object.assign(window, {
  renderer,
  scene,
  __GAME_DEBUG__: () => ({
    screen: state.screen,
    difficulty: state.difficulty,
    endlessMode: state.endlessMode,
    endlessTier: state.endlessTier,
    bossIndex: state.bossIndex,
    bossHp: state.boss.hp,
    bossMaxHp: state.boss.maxHp,
    bossPhase: state.boss.phase,
    bossPoise: state.boss.poise,
    bossChanneling: state.boss.channeling?.name || null,
    heroHp: state.hero.hp,
    heroAp: state.hero.ap,
    heroResonance: state.hero.resonance,
    spiritCharge: state.hero.spiritCharge,
    curseTurns: state.hero.curseTurns,
    equippedDeck: [...state.equippedDeck],
    relics: [...state.relics],
    activeSigils: arenaEvents.getAll().map((s) => s.kind),
    streak: state.stats.currentStreak,
    totalScore: state.stats.totalScore,
    lastGrade: state.stats.lastGrade,
    dialogueText: currentDialogueText,
    qteActive: !!qte.active,
    qteMode: qte.active?.mode || null,
    qteType: qte.active?.type || null,
    unlockedSkills: [...state.save.unlockedSkills],
    drawCalls: renderer.info.render.calls,
    frame: renderer.info.render.frame,
    avgFrameMs: +avgFrameMs.toFixed(1),
  }),
});

renderCommandDeck();
updateTitleRecord();
syncHUD();
