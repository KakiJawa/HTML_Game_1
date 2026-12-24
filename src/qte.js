import { TIMING } from './constants.js';

/**
 * Expanded Hybrid QTE Controller:
 * 1. Defensive Prompts:
 *    - 'parry'  (Gold Ring, ✦, SPACE / CLICK)
 *    - 'dodge'  (Teal Ring, ⇄, SHIFT / A / D)
 *    - 'jump'   (Emerald-Amber Ring, ⇑, W / ↑)
 *    Supports: Feints (pause mid-windup & flash violet), Delayed slams (dramatic hang near end),
 *    Difficulty window scaling, Relic bonus windows, and clickable prompt pills for mouse/touch!
 * 2. Offensive Strike QTE:
 *    - Compact gold timing ring during player attacks (`SPACE` / CLICK for +35% damage, poise & AP!)
 */

const PROMPT_STYLES = {
  parry: {
    keyText: 'SPACE',
    label: 'PARRY',
    glyph: '✦',
    ringStroke: 'url(#crimsonRingGrad)',
    targetStroke: 'url(#goldRingGrad)',
    perfectColor: '#fff4c4',
    accentFill: 'rgba(232, 184, 75, 0.10)',
    perfectFill: 'rgba(255, 241, 180, 0.32)',
  },
  dodge: {
    keyText: 'SHIFT / A·D',
    label: 'DODGE',
    glyph: '⇄',
    ringStroke: 'url(#dodgeRingGrad)',
    targetStroke: 'url(#dodgeTargetGrad)',
    perfectColor: '#d0ffff',
    accentFill: 'rgba(72, 218, 255, 0.10)',
    perfectFill: 'rgba(130, 245, 255, 0.32)',
  },
  jump: {
    keyText: 'W / ↑',
    label: 'JUMP',
    glyph: '⇑',
    ringStroke: 'url(#jumpRingGrad)',
    targetStroke: 'url(#jumpTargetGrad)',
    perfectColor: '#e6ffe0',
    accentFill: 'rgba(110, 238, 160, 0.10)',
    perfectFill: 'rgba(162, 255, 198, 0.32)',
  },
  strike: {
    keyText: 'SPACE',
    label: 'STRIKE',
    glyph: '⚔',
    ringStroke: 'url(#goldRingGrad)',
    targetStroke: 'url(#strikeTargetGrad)',
    perfectColor: '#ffffff',
    accentFill: 'rgba(255, 224, 128, 0.12)',
    perfectFill: 'rgba(255, 244, 196, 0.38)',
  },
};

export class QTEController {
  constructor(cameraRig, audio) {
    this.cameraRig = cameraRig;
    this.audio = audio;

    this.layer = document.getElementById('qte-layer');
    this.anchor = document.getElementById('qte-anchor');
    this.shrinkRing = document.getElementById('qte-shrink-ring');
    this.targetRing = document.getElementById('qte-target-ring');
    this.glyph = document.getElementById('qte-glyph');
    this.keyBadge = document.querySelector('#qte-prompt-badge .qte-key');
    this.labelBadge = document.querySelector('#qte-prompt-badge .qte-label');
    this.promptBadge = document.getElementById('qte-prompt-badge');
    this.beatDotsEl = document.getElementById('qte-beat-dots');
    this.feintTag = document.getElementById('qte-feint-tag');

    this.active = null;
    this.dots = [];
    this.windowScale = 1.0;
    this.bonusWindowSec = 0;
  }

  setTimingModifiers(scale = 1.0, bonusSec = 0) {
    this.windowScale = scale;
    this.bonusWindowSec = bonusSec;
  }

  prepareBeats(count) {
    this.beatDotsEl.innerHTML = '';
    this.dots = [];
    if (count <= 1) return;
    for (let i = 0; i < count; i++) {
      const d = document.createElement('div');
      d.className = 'beat-dot';
      this.beatDotsEl.appendChild(d);
      this.dots.push(d);
    }
  }

  _applyStyle(type) {
    const st = PROMPT_STYLES[type] || PROMPT_STYLES.parry;
    this.anchor.dataset.qteType = type;
    this.promptBadge.dataset.qteType = type;
    this.glyph.textContent = st.glyph;
    if (this.keyBadge) this.keyBadge.textContent = st.keyText;
    if (this.labelBadge) this.labelBadge.textContent = st.label;
    this.targetRing.setAttribute('stroke', st.targetStroke);
    this.shrinkRing.setAttribute('stroke', st.ringStroke);
    return st;
  }

  _effectiveProgress(rawP, { feint, delay }) {
    if (feint) {
      // Feint curve: rushes forward, visibly FREEZES/RECOILS from 0.36..0.58, then snaps cleanly to 1.0!
      if (rawP < 0.36) return (rawP / 0.36) * 0.56;
      if (rawP < 0.58) {
        const ft = (rawP - 0.36) / 0.22;
        return 0.56 - Math.sin(ft * Math.PI) * 0.14;
      }
      const st = (rawP - 0.58) / 0.42;
      return 0.56 + st * 0.44;
    }
    if (delay) {
      // Delayed slam: rushes up to 0.72, hangs tensely, then crashes to 1.0!
      if (rawP < 0.46) return (rawP / 0.46) * 0.70;
      if (rawP < 0.76) {
        const dt = (rawP - 0.46) / 0.30;
        return 0.70 + dt * 0.08;
      }
      const st = (rawP - 0.76) / 0.24;
      return 0.78 + st * 0.22;
    }
    return rawP;
  }

  runBeat({ index, total, windup, type = 'parry', label, feint = false, delay = false, worldAnchorFn, onProgress }) {
    if (this.dots[index]) this.dots[index].classList.add('active');
    this.layer.classList.remove('hidden');
    if (this.feintTag) this.feintTag.classList.add('hidden');

    const st = this._applyStyle(type);
    if (total > 1 && type === 'parry') this.glyph.textContent = `${index + 1}`;
    this.audio.playTelegraph(index, type);

    const perfectWin = TIMING.PERFECT_WINDOW * this.windowScale + this.bonusWindowSec;
    const goodWin = TIMING.GOOD_WINDOW * this.windowScale + this.bonusWindowSec;
    const effectiveWindup = windup + (feint ? 0.34 : delay ? 0.16 : 0);

    return new Promise((resolve) => {
      const startTime = performance.now() / 1000;
      const targetTime = startTime + effectiveWindup;
      let settled = false;
      let feintCued = false;

      const finish = (result, errorMs = 0, wrongInput = false) => {
        if (settled) return;
        settled = true;
        this.active = null;
        if (this.feintTag) this.feintTag.classList.add('hidden');
        if (this.dots[index]) {
          this.dots[index].classList.remove('active');
          this.dots[index].classList.add(result);
        }
        resolve({ result, errorMs, type, wrongInput });
      };

      this.active = {
        mode: 'defend',
        type,
        startTime,
        targetTime,
        windup: effectiveWindup,
        label: label || st.label,
        feint,
        delay,
        trigger: (inputType) => {
          const now = performance.now() / 1000;
          if (now - startTime < 0.11) return; // Ignore held residual tap from prior beat

          // Strict type matching for Parry vs Dodge vs Jump! ('any' allowed when clicking exact QTE pill)
          if (inputType !== 'any' && inputType !== type) {
            finish('miss', Math.round((now - targetTime) * 1000), true);
            return;
          }

          const err = Math.abs(now - targetTime);
          if (err <= perfectWin) {
            finish('perfect', Math.round((now - targetTime) * 1000), false);
          } else if (err <= goodWin) {
            finish('good', Math.round((now - targetTime) * 1000), false);
          } else if (now - startTime > 0.16) {
            finish('miss', Math.round((now - targetTime) * 1000), false);
          }
        },
        update: (nowSec) => {
          const rawProgress = Math.max(0, Math.min(1.25, (nowSec - startTime) / effectiveWindup));
          const visualP = rawProgress <= 1 ? this._effectiveProgress(rawProgress, { feint, delay }) : rawProgress;
          if (onProgress) onProgress(Math.min(1, Math.max(0, visualP)));

          // Trigger feint warning visual & audio right during the freeze!
          if (feint && !feintCued && rawProgress >= 0.36) {
            feintCued = true;
            this.audio.playFeintTick();
            if (this.feintTag) {
              this.feintTag.textContent = 'HOLD… FEINT!';
              this.feintTag.classList.remove('hidden');
            }
          }
          if (feint && rawProgress >= 0.58 && this.feintTag && !this.feintTag.classList.contains('hidden')) {
            this.feintTag.classList.add('hidden');
          }

          const radius = Math.max(24, 106 - visualP * 60);
          this.shrinkRing.setAttribute('r', radius.toFixed(1));

          const distToPerfect = Math.abs(nowSec - targetTime);
          const inFeintHold = feint && rawProgress >= 0.36 && rawProgress < 0.58;
          if (distToPerfect <= perfectWin) {
            this.shrinkRing.setAttribute('stroke', st.perfectColor);
            this.shrinkRing.setAttribute('stroke-width', '8');
            this.targetRing.setAttribute('fill', st.perfectFill);
          } else if (inFeintHold) {
            this.shrinkRing.setAttribute('stroke', '#d7a8ff');
            this.shrinkRing.setAttribute('stroke-width', '5');
            this.targetRing.setAttribute('fill', 'rgba(180, 120, 255, 0.14)');
          } else {
            this.shrinkRing.setAttribute('stroke', st.ringStroke);
            this.shrinkRing.setAttribute('stroke-width', '6');
            this.targetRing.setAttribute('fill', st.accentFill);
          }

          if (worldAnchorFn) {
            const p = this.cameraRig.projectToScreen(worldAnchorFn(), window.innerWidth, window.innerHeight);
            if (p.visible) {
              const cx = Math.max(135, Math.min(window.innerWidth - 135, p.x));
              const cy = Math.max(145, Math.min(window.innerHeight - 175, p.y));
              this.anchor.style.left = `${cx}px`;
              this.anchor.style.top = `${cy}px`;
            }
          }

          if (nowSec > targetTime + Math.max(TIMING.MISS_GRACE, goodWin + 0.03)) {
            finish('miss', Math.round(TIMING.MISS_GRACE * 1000), false);
          }
        },
        cancel: () => finish('miss', 999, false),
      };
    });
  }

  /**
   * Offensive Timing QTE during Aurelia's own attacks!
   * Pressing SPACE / Click on the flash gives bonus CRIT damage & poise (missing still hits normally!).
   */
  runStrikeQte({ windup = 0.52, worldAnchorFn }) {
    this.beatDotsEl.innerHTML = '';
    this.dots = [];
    this.layer.classList.remove('hidden');
    if (this.feintTag) this.feintTag.classList.add('hidden');
    const st = this._applyStyle('strike');
    this.audio.playTelegraph(0, 'strike');

    const perfectWin = 0.125 * this.windowScale + this.bonusWindowSec;
    const goodWin = 0.22 * this.windowScale + this.bonusWindowSec;

    return new Promise((resolve) => {
      const startTime = performance.now() / 1000;
      const targetTime = startTime + windup;
      let settled = false;

      const finish = (result) => {
        if (settled) return;
        settled = true;
        this.active = null;
        this.hide();
        resolve(result); // 'perfect' | 'good' | 'normal'
      };

      this.active = {
        mode: 'offense',
        type: 'strike',
        trigger: () => {
          const now = performance.now() / 1000;
          if (now - startTime < 0.08) return;
          const err = Math.abs(now - targetTime);
          if (err <= perfectWin) finish('perfect');
          else if (err <= goodWin) finish('good');
          else finish('normal');
        },
        update: (nowSec) => {
          const p = Math.max(0, Math.min(1.2, (nowSec - startTime) / windup));
          const radius = Math.max(26, 98 - p * 52);
          this.shrinkRing.setAttribute('r', radius.toFixed(1));
          const dist = Math.abs(nowSec - targetTime);
          if (dist <= perfectWin) {
            this.shrinkRing.setAttribute('stroke', '#ffffff');
            this.shrinkRing.setAttribute('stroke-width', '8');
            this.targetRing.setAttribute('fill', st.perfectFill);
          } else {
            this.shrinkRing.setAttribute('stroke', st.ringStroke);
            this.shrinkRing.setAttribute('stroke-width', '5');
            this.targetRing.setAttribute('fill', st.accentFill);
          }
          if (worldAnchorFn) {
            const pt = this.cameraRig.projectToScreen(worldAnchorFn(), window.innerWidth, window.innerHeight);
            if (pt.visible) {
              this.anchor.style.left = `${Math.max(135, Math.min(window.innerWidth - 135, pt.x))}px`;
              this.anchor.style.top = `${Math.max(145, Math.min(window.innerHeight - 175, pt.y))}px`;
            }
          }
          if (nowSec > targetTime + 0.14) {
            finish('normal');
          }
        },
        cancel: () => finish('normal'),
      };
    });
  }

  hide() {
    this.layer.classList.add('hidden');
    if (this.feintTag) this.feintTag.classList.add('hidden');
  }

  triggerInput(inputType = 'parry') {
    if (!this.active) return false;
    this.active.trigger(inputType);
    return true;
  }

  // Backward-compatible alias
  triggerParryInput() {
    return this.triggerInput('parry');
  }

  update() {
    if (this.active) {
      this.active.update(performance.now() / 1000);
    }
  }

  cancel() {
    if (this.active) this.active.cancel();
    this.hide();
  }
}
