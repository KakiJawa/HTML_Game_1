import * as THREE from 'three';
import { HERO_SKILLS } from './constants.js';

function waitReal(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function animateTween(durationSec, fn) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / (durationSec * 1000));
      fn(t);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Unique Action Choreography Library:
 * Every single hero skill, counter, poise break, and all 9 boss attacks have their OWN
 * bespoke animation arc, camera framing, shader impact frame, particles, and audio!
 */
export class ActionDirector {
  constructor(ctx) {
    this.ctx = ctx; // { hero, bossRef, env, vfx, cameraRig, audio, qte, fx, state, bus }
  }

  get boss() {
    return this.ctx.bossRef.current;
  }

  /**
   * Dramatic, unique Introduction Entrance for each of the 3 bosses!
   * Supports skipping gracefully via `shouldSkipFn()`.
   */
  async playBossEntrance(bossDef, shouldSkipFn) {
    const { vfx, cameraRig, audio, env, fx } = this.ctx;
    const boss = this.boss;
    const bp = boss.homePos.clone();
    const skipped = () => (shouldSkipFn ? shouldSkipFn() : false);

    const romanEl = document.getElementById('boss-intro-roman');
    const titleEl = document.getElementById('boss-intro-title');
    const epiEl = document.getElementById('boss-intro-epithet');
    const cardEl = document.getElementById('boss-intro-card');

    romanEl.textContent = `TRIAL ${bossDef.indexLabel}`;
    titleEl.textContent = bossDef.shortName;
    epiEl.textContent = bossDef.name.replace(`${bossDef.shortName}, `, '');

    document.body.classList.add('cinematic');
    cardEl.classList.remove('hidden');
    // Force slam keyframe replay
    titleEl.style.animation = 'none';
    void titleEl.offsetWidth;
    titleEl.style.animation = '';

    audio.playBossEntrance(bossDef.id);
    env.setDangerLevel(0.95);

    if (bossDef.id === 'vaelor') {
      // VAELOR: Rises from a cracked golden abyssal sinkhole in the marble floor & slams halberd!
      cameraRig.setShot('bossIntroLow');
      boss.bodyPivot.position.y = -4.6;
      boss.rightArm.rotation.set(-2.2, 0, 0);
      vfx.spawnCrackDecal(bp, 8.2, 0xffa852, 3.2);
      vfx.spawnRing(new THREE.Vector3(0, 0.14, bp.z), 0xffc864, 7.6, 0.85, false);
      vfx.burstParticles(new THREE.Vector3(0, 0.5, bp.z), 38, { color: 0xffb85c, speedMin: 3, speedMax: 10, upBias: 6, gravity: 5 });

      await animateTween(1.15, (t) => {
        if (skipped()) return;
        const e = easeOutCubic(t);
        boss.bodyPivot.position.y = -4.6 * (1 - e);
        boss.torso.rotation.x = -0.18 * (1 - e);
      });

      if (!skipped()) {
        // Halberd slam shockwave toward Aurelia!
        audio.playBossSlamImpact();
        boss.rightArm.rotation.set(0.95, 0, 0);
        vfx.spawnRing(new THREE.Vector3(0, 0.14, bp.z + 1.0), 0xff6b57, 9.5, 0.72, false);
        vfx.spawnPillar(new THREE.Vector3(0, 0, bp.z + 0.8), 0xffa852, 1.4, 15, 0.6);
        vfx.burstParticles(new THREE.Vector3(0, 0.8, bp.z + 0.8), 44, { color: 0xffd27a, speedMin: 5, speedMax: 14 });
        env.triggerSigilPulse(1.1, 0.85);
        fx.triggerImpact(0.42, 0, 0.08);
        fx.triggerChroma(0.6, 0.25);
        cameraRig.addTrauma(0.85);
        cameraRig.punchFov(-6);
        await waitReal(950);
      }
    } else if (bossDef.id === 'seraiah') {
      // SERAIAH: Plummets from the crimson rose window like a comet, wings flaring wide!
      cameraRig.setShot('bossIntroSky');
      boss.bodyPivot.position.y = 11.5;
      boss.rightArm.rotation.set(-1.3, -0.6, 0);
      boss.leftArm.rotation.set(-1.3, 0.6, 0);
      vfx.spawnPillar(bp, 0xff3b62, 1.9, 24, 1.0);

      await animateTween(0.92, (t) => {
        if (skipped()) return;
        const e = t * t;
        boss.bodyPivot.position.y = 11.5 * (1 - e) + 0.55 * e;
        if (t > 0.62) cameraRig.setShot('bossIntroWide');
      });

      if (!skipped()) {
        // Meteor impact cross-slash shockwave!
        audio.playBossSlamImpact();
        vfx.spawnSlashArc(new THREE.Vector3(0, 2.2, bp.z + 0.4), 4.6, Math.PI * 1.35, 0xff3b62, 0xffd9e2, [0.1, 0, 0.78], 0.52);
        vfx.spawnSlashArc(new THREE.Vector3(0, 2.2, bp.z + 0.4), 4.6, Math.PI * 1.35, 0xffc870, 0xffffff, [-0.1, 0, -0.78], 0.52);
        vfx.spawnCrackDecal(bp, 8.6, 0xff4264, 3.4);
        vfx.spawnRing(new THREE.Vector3(0, 0.14, bp.z), 0xff4c6a, 10.2, 0.78, false);
        vfx.burstParticles(new THREE.Vector3(0, 1.8, bp.z), 56, { color: 0xff4264, speedMin: 6, speedMax: 16, scale: 1.2 });
        env.triggerSigilPulse(1.2, 1.0);
        fx.triggerImpact(0.46, 1, 0.09);
        fx.triggerChroma(0.75, 0.28);
        cameraRig.addTrauma(0.95);
        cameraRig.punchFov(9);
        boss.flash(0xff5277, 0.9);
        await waitReal(1050);
      }
    } else {
      // MALAKOR: 4 thunderous monolith slams around the dais, then sovereign coalesces in violet-gold rift!
      cameraRig.setShot('bossIntroWide');
      boss.bodyPivot.visible = false;
      const ringOffsets = [[-3.1, -3.0], [3.1, -3.0], [-2.2, -5.2], [2.2, -5.2]];

      for (let i = 0; i < ringOffsets.length; i++) {
        if (skipped()) break;
        const [ox, oz] = ringOffsets[i];
        const spot = new THREE.Vector3(ox, 0, oz);
        vfx.spawnPillar(spot, i % 2 === 0 ? 0xa474ff : 0xffdf7a, 0.85, 22, 0.52);
        vfx.spawnRing(new THREE.Vector3(ox, 0.14, oz), 0xffdf7a, 4.0, 0.45, false);
        vfx.burstParticles(new THREE.Vector3(ox, 0.8, oz), 22, { color: 0xc29eff, speedMin: 4, speedMax: 11 });
        cameraRig.addTrauma(0.5);
        env.triggerSigilPulse(0.65, 0.5);
        await waitReal(300);
      }

      boss.bodyPivot.visible = true;
      boss.bodyPivot.scale.setScalar(0.15);
      if (!skipped()) {
        cameraRig.setShot('bossClose');
        audio.playBossSlamImpact();
        vfx.spawnPillar(bp, 0xffdf7a, 2.5, 26, 1.0);
        vfx.spawnAstrolabe(new THREE.Vector3(0, 2.8, bp.z), 0xa474ff, 0xffdf7a, 1.35);
        vfx.spawnCrackDecal(bp, 9.4, 0xc29eff, 3.6);
        vfx.spawnRing(new THREE.Vector3(0, 0.14, bp.z), 0xffdf7a, 10.6, 0.85, false);
        vfx.burstParticles(new THREE.Vector3(0, 2.4, bp.z), 66, { color: 0xffdf7a, speedMin: 6, speedMax: 17, scale: 1.25 });
        env.triggerSigilPulse(1.3, 0.9);
        fx.triggerImpact(0.48, 0, 0.1);
        fx.triggerChroma(0.85, 0.34);
        cameraRig.addTrauma(1.0);
        cameraRig.punchFov(10);

        await animateTween(0.48, (t) => {
          if (skipped()) return;
          boss.bodyPivot.scale.setScalar(0.15 + easeOutCubic(t) * 0.85);
        });
        await waitReal(980);
      }
    }

    boss.bodyPivot.visible = true;
    boss.bodyPivot.scale.setScalar(1);
    boss.resetPose();
    cardEl.classList.add('hidden');
    document.body.classList.remove('cinematic');
    cameraRig.setShot('idle');
  }

  async playHeroSkill(skillId, onDamageBoss, hooks = {}) {
    const { hero, vfx, cameraRig, fx } = this.ctx;
    const skill = HERO_SKILLS[skillId] || hooks.skillDef;
    fx.showBanner(skill.subtitle, skill.name, false);

    if (skillId === 'verse') {
      await this._heroGildedVerse(skill, onDamageBoss, hooks);
    } else if (skillId === 'cadence') {
      await this._heroCrimsonCadence(skill, onDamageBoss, hooks);
    } else if (skillId === 'sanctum') {
      await this._heroAureoleSanctum(skill);
    } else if (skillId === 'tempest') {
      await this._heroLuminousTempest(skill, onDamageBoss, hooks);
    } else if (skillId === 'reproach') {
      await this._heroAshenReproach(skill, onDamageBoss, hooks);
    } else if (skillId === 'chorus') {
      await this._heroDawnChorus(skill, onDamageBoss, hooks);
    } else if (skillId === 'requiem') {
      await this._heroVesperRequiem(skill, onDamageBoss, hooks);
    } else if (skillId === 'finale') {
      await this._heroVesperaFinale(skill, onDamageBoss, hooks);
    }

    hero.resetPose();
    this.boss?.resetPose();
    this.ctx.companion?.resetPose();
    cameraRig.setShot('idle');
    fx.hideBanner();
  }

  async _resolveStrikeBonus(hitPoint, hooks) {
    const { qte, audio, fx, vfx } = this.ctx;
    const res = await qte.runStrikeQte({
      windup: 0.44,
      worldAnchorFn: () => hitPoint,
    });
    if (res === 'perfect') {
      audio.playStrikeBoost(true);
      fx.showJudgement('STRIKE!', 'perfect');
      vfx.spawnRing(hitPoint, 0xfff4c4, 3.6, 0.28, true, [0, 0, 0]);
      if (hooks?.onOffensivePerfect) hooks.onOffensivePerfect(true);
      return { mult: hooks?.perfectMult || 1.36, poiseMult: 1.4, label: 'STRIKE!' };
    }
    if (res === 'good') {
      audio.playStrikeBoost(false);
      if (hooks?.onOffensivePerfect) hooks.onOffensivePerfect(false);
      return { mult: 1.16, poiseMult: 1.18, label: 'CRIT' };
    }
    return { mult: 1.0, poiseMult: 1.0, label: '' };
  }

  // 1. GILDED VERSE: Rapid 3-slash dash-in ivory-gold crescent combo + offensive QTEs!
  async _heroGildedVerse(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.25, bPos.z + 1.0);

    cameraRig.setShot('heroSide');
    await animateTween(0.24, (t) => {
      const e = easeOutCubic(t);
      hero.root.position.lerpVectors(hero.homePos, new THREE.Vector3(0, 0, bPos.z + 2.3), e);
      hero.torso.rotation.x = 0.28 * e;
      if (t > 0.3 && t < 0.38) vfx.spawnAfterimage(hero.root, 0xffd978, 0.28);
    });

    const slashRots = [
      [0.4, 0.1, -0.55],
      [-0.35, -0.2, 2.6],
      [0.05, 0.1, 1.55],
    ];
    for (let i = 0; i < 3; i++) {
      // Quick offensive QTE on swing 3 (finisher) & swing 1 so combos feel super rhythmic without dragging
      const qteBonus = i === 0 || i === 2
        ? await this._resolveStrikeBonus(hitPoint, hooks)
        : { mult: 1.0, poiseMult: 1.0, label: '' };

      audio.playSlash(i);
      const rot = slashRots[i];
      const swingSign = i % 2 === 0 ? 1 : -1;
      await animateTween(0.16, (t) => {
        hero.rightArm.rotation.set(-1.3 + t * 2.1, swingSign * (-0.9 + t * 1.8), swingSign * 0.4);
        hero.torso.rotation.y = swingSign * (-0.35 + t * 0.7);
      });

      vfx.spawnSlashArc(hitPoint, 2.7 + i * 0.38, Math.PI * 1.15, skill.color, skill.accent, rot, 0.34);
      vfx.burstParticles(hitPoint, 18 + i * 8, { color: i === 2 ? 0xfff0aa : 0xffcb5e, speedMin: 4, speedMax: 11, scale: i === 2 ? 1.3 : 0.9 });
      vfx.spawnRing(new THREE.Vector3(hitPoint.x, 1.8, hitPoint.z), 0xffdf7a, 3.0 + i * 0.8, 0.36, true, rot);
      if (i === 2) {
        env.triggerSigilPulse(0.75, 0);
        fx.hitStop(0.065, 0.06);
        fx.triggerImpact(0.32, 0, 0.07);
        fx.flashScreen('#e8be66', 0.16);
      } else {
        fx.hitStop(0.035, 0.12);
      }

      cameraRig.addTrauma(i === 2 ? 0.56 : 0.32);
      cameraRig.punchFov(i === 2 ? -5 : -2.5);
      this.boss.flash(0xfff0c2, i === 2 ? 1.0 : 0.65);
      const tag = qteBonus.label || (i === 2 ? 'FINALE' : '');
      onDamageBoss(Math.round(skill.hits[i] * qteBonus.mult), Math.round(skill.poiseDamage[i] * qteBonus.poiseMult), i === 2 || qteBonus.mult > 1.2 ? 'crit' : 'hero-hit', tag);
      await waitReal(i === 2 ? 200 : 105);
    }

    await animateTween(0.24, (t) => {
      hero.root.position.lerpVectors(new THREE.Vector3(0, 0, bPos.z + 2.3), hero.homePos, easeInOutQuad(t));
    });
  }

  // 2. CRIMSON CADENCE: Vacuum charge + offensive QTE + afterimage dash + piercing lance beam!
  async _heroCrimsonCadence(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.15, bPos.z + 0.6);

    cameraRig.setShot('heroClose');
    audio.playChargePull();
    vfx.spawnRing(new THREE.Vector3(hero.homePos.x, 0.15, hero.homePos.z), 0xe63956, 3.8, 0.48, false);
    vfx.burstParticles(new THREE.Vector3(hero.homePos.x, 1.5, hero.homePos.z), 28, {
      color: 0xff4264,
      speedMin: 2,
      speedMax: 6,
      upBias: 0.4,
      gravity: -2.2,
    });

    await animateTween(0.32, (t) => {
      const e = easeInOutQuad(t);
      hero.bodyPivot.position.y = -0.22 * e;
      hero.torso.rotation.x = 0.38 * e;
      hero.rightArm.rotation.set(-0.2, 0.9 * e, 0.4 * e);
      hero.swordPivot.rotation.set(Math.PI * 0.5, 0, 0);
    });

    const qteBonus = await this._resolveStrikeBonus(hitPoint, hooks);

    cameraRig.setShot('heroSide');
    audio.playCrimsonLance();
    const dashFrom = hero.homePos.clone();
    const dashTo = new THREE.Vector3(0, 0, bPos.z + 1.85);
    let lastGhost = 0;
    await animateTween(0.18, (t) => {
      hero.root.position.lerpVectors(dashFrom, dashTo, t * t);
      if (t - lastGhost > 0.24) {
        lastGhost = t;
        vfx.spawnAfterimage(hero.root, 0xe63956, 0.42);
      }
    });

    vfx.spawnBeam(new THREE.Vector3(0, 1.8, dashTo.z), new THREE.Vector3(0, 2.35, bPos.z - 5.5), 0xff3358, 0.42, 0.55);
    vfx.spawnBeam(new THREE.Vector3(0, 1.8, dashTo.z), new THREE.Vector3(0, 2.35, bPos.z - 5.5), 0xfff0c4, 0.16, 0.48);
    vfx.spawnRing(hitPoint, 0xff3b62, 6.4, 0.55, true, [0, 0, 0]);
    vfx.spawnRing(new THREE.Vector3(0, 0.12, bPos.z), 0xff4264, 7.2, 0.62, false);
    vfx.spawnCrackDecal(new THREE.Vector3(0, 0, bPos.z), 6.2, 0xff5a72, 2.8);
    vfx.burstParticles(hitPoint, 48, { color: 0xff3b62, speedMin: 5, speedMax: 15, scale: 1.35, gravity: 7 });
    vfx.burstParticles(hitPoint, 24, { color: 0xfff0c0, speedMin: 6, speedMax: 13, scale: 1.0 });

    env.triggerSigilPulse(1.0, 0.85);
    fx.hitStop(0.11, 0.04);
    fx.triggerImpact(0.55, 1, 0.1);
    fx.triggerChroma(0.65, 0.28);
    fx.flashScreen('#c92a48', 0.22);
    fx.triggerSpeedlines(0.38);
    cameraRig.addTrauma(0.82);
    cameraRig.punchFov(-9);
    this.boss.flash(0xff3b62, 1.0);
    onDamageBoss(Math.round(skill.hits[0] * qteBonus.mult), Math.round(skill.poiseDamage[0] * qteBonus.poiseMult), 'crit', qteBonus.label || 'PIERCE');

    if (hooks?.onTryInterrupt) await hooks.onTryInterrupt();

    await waitReal(380);
    await animateTween(0.28, (t) => {
      hero.root.position.lerpVectors(dashTo, hero.homePos, easeOutCubic(t));
    });
  }

  // 3. LUMINOUS TEMPEST (NEW): Sweeping cyan-gold AoE blade storm that shatters all floating sigils!
  async _heroLuminousTempest(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.2, bPos.z);

    cameraRig.setShot('gimmickBreak');
    const qteBonus = await this._resolveStrikeBonus(hitPoint, hooks);
    if (hooks?.onClearAllSigils) await hooks.onClearAllSigils();

    for (let i = 0; i < 3; i++) {
      audio.playSlash(i);
      const hp = new THREE.Vector3((i - 1) * 1.1, 2.0 + i * 0.35, bPos.z + 0.4);
      vfx.spawnSlashArc(hp, 4.4 + i * 0.45, Math.PI * 1.5, skill.color, skill.accent, [0.25, i * 0.6, i * 1.05], 0.36);
      vfx.spawnRing(new THREE.Vector3(0, 1.4 + i * 0.5, bPos.z), skill.color, 6.2 + i, 0.42, false);
      vfx.burstParticles(hp, 26, { color: i % 2 === 0 ? 0x62e3ff : 0xfff0c2, speedMin: 5, speedMax: 14 });
      cameraRig.addTrauma(0.45);
      this.boss.flash(0x7beeff, 0.85);
      onDamageBoss(Math.round(skill.hits[i] * qteBonus.mult), Math.round(skill.poiseDamage[i] * qteBonus.poiseMult), 'hero-hit', i === 2 ? (qteBonus.label || 'TEMPEST') : '');
      await waitReal(140);
    }
    env.triggerSigilPulse(0.95, 0.4);
    fx.flashScreen('#5fd6ff', 0.18);
    await waitReal(220);
  }

  // 4. ASHEN REPROACH (NEW): Giant overhead golden hammer-slash built to SHATTER Channels & Poise!
  async _heroAshenReproach(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.4, bPos.z + 0.5);

    cameraRig.setShot('breakFocus');
    await animateTween(0.28, (t) => {
      hero.root.position.lerpVectors(hero.homePos, new THREE.Vector3(0, 0, bPos.z + 2.1), easeOutCubic(t));
      hero.bodyPivot.position.y = Math.sin(t * Math.PI) * 1.5;
      hero.rightArm.rotation.set(-2.3 * t, 0, 0);
    });

    const qteBonus = await this._resolveStrikeBonus(hitPoint, hooks);

    audio.playInterrupt();
    vfx.spawnPillar(bPos, 0xffb35c, 1.55, 18, 0.65);
    vfx.spawnCrackDecal(bPos, 7.6, 0xffa852, 3.0);
    vfx.spawnRing(new THREE.Vector3(0, 0.14, bPos.z), 0xffcf70, 8.6, 0.55, false);
    vfx.burstParticles(hitPoint, 54, { color: 0xffcf70, speedMin: 6, speedMax: 16, scale: 1.3 });
    env.triggerSigilPulse(1.15, 0.85);
    fx.hitStop(0.11, 0.04);
    fx.triggerImpact(0.5, 0, 0.09);
    cameraRig.addTrauma(0.84);
    this.boss.flash(0xffd27a, 1.0);
    onDamageBoss(Math.round(skill.hits[0] * qteBonus.mult), Math.round(skill.poiseDamage[0] * qteBonus.poiseMult), 'break', qteBonus.label || 'SUNDER');

    if (hooks?.onTryInterrupt) await hooks.onTryInterrupt();

    await waitReal(340);
    await animateTween(0.26, (t) => {
      hero.root.position.lerpVectors(new THREE.Vector3(0, 0, bPos.z + 2.1), hero.homePos, easeOutCubic(t));
      hero.bodyPivot.position.y = 0;
    });
  }

  // 5. DAWN CHORUS (NEW): Synchronized Aurelia + Lyra Twin Harmony Salvo!
  async _heroDawnChorus(skill, onDamageBoss, hooks) {
    const { hero, companion, vfx, cameraRig, audio, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.35, bPos.z);

    cameraRig.setShot('duoBurst');
    audio.playLyraDuo();
    companion?.setOverride(true);

    const qteBonus = await this._resolveStrikeBonus(hitPoint, hooks);

    await animateTween(0.26, (t) => {
      if (companion) companion.root.position.lerpVectors(companion.homePos, new THREE.Vector3(-1.4, 2.8, 0.2), easeOutCubic(t));
      hero.rightArm.rotation.set(-1.1 * t, -0.4, 0.2);
    });

    if (hooks?.onClearOneSigil) await hooks.onClearOneSigil();

    // Twin harmonic beams!
    vfx.spawnBeam(hero.homePos.clone().add(new THREE.Vector3(0.4, 1.8, -0.4)), hitPoint, 0xffe490, 0.3, 0.45);
    if (companion) vfx.spawnBeam(companion.root.position.clone(), hitPoint, 0x7ef2d4, 0.28, 0.45);
    vfx.spawnAstrolabe(hitPoint, 0x7ef2d4, 0xffdf7a, 0.9);
    vfx.burstParticles(hitPoint, 42, { color: 0x7ef2d4, speedMin: 5, speedMax: 14 });
    this.boss.flash(0x7ef2d4, 0.95);
    cameraRig.addTrauma(0.55);
    onDamageBoss(Math.round(skill.hits[0] * qteBonus.mult), Math.round(skill.poiseDamage[0] * qteBonus.poiseMult), 'hero-hit', 'HARMONY');
    await waitReal(190);

    audio.playSlash(2);
    vfx.spawnSlashArc(hitPoint, 3.8, Math.PI * 1.35, 0x7ef2d4, 0xfff4c4, [0.1, 0, -0.7], 0.36);
    vfx.burstParticles(hitPoint, 32, { color: 0xffdf7a, speedMin: 6, speedMax: 15 });
    fx.hitStop(0.06, 0.08);
    this.boss.flash(0xffdf7a, 0.95);
    onDamageBoss(Math.round(skill.hits[1] * qteBonus.mult), Math.round(skill.poiseDamage[1] * qteBonus.poiseMult), 'crit', qteBonus.label || 'CHORUS');

    await waitReal(280);
    companion?.resetPose();
  }

  // 6. VESPER REQUIEM (NEW Unlockable!): Blood-gilded high-risk double execution!
  async _heroVesperRequiem(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.25, bPos.z + 0.5);

    document.body.classList.add('cinematic');
    cameraRig.setShot('riposteX');
    audio.playCrimsonLance();
    vfx.burstParticles(hero.homePos.clone().add(new THREE.Vector3(0, 1.5, 0)), 36, { color: 0xd92659, speedMin: 4, speedMax: 12 });
    const qteBonus = await this._resolveStrikeBonus(hitPoint, hooks);

    hero.root.position.set(0, 0, bPos.z + 1.9);
    const streakMult = hooks?.streakScaleMult || 1.0;

    for (let i = 0; i < 2; i++) {
      audio.playRiposte();
      vfx.spawnSlashArc(hitPoint, 4.4 + i * 0.5, Math.PI * 1.55, 0xd92659, 0xffe4ec, [0.2, 0, i === 0 ? 0.8 : -0.8], 0.42);
      vfx.spawnRing(hitPoint, 0xff4264, 7.6 + i, 0.5, true, [0, 0, 0]);
      vfx.burstParticles(hitPoint, 48, { color: 0xff3b62, speedMin: 7, speedMax: 17, scale: 1.4 });
      fx.hitStop(0.095, 0.04);
      fx.triggerImpact(0.55, 1, 0.1);
      fx.triggerChroma(0.68, 0.28);
      cameraRig.addTrauma(0.86);
      this.boss.flash(0xff3358, 1.0);
      onDamageBoss(
        Math.round(skill.hits[i] * qteBonus.mult * streakMult),
        Math.round(skill.poiseDamage[i] * qteBonus.poiseMult),
        'riposte',
        i === 1 ? 'REQUIEM' : qteBonus.label || 'SACRIFICE'
      );
      await waitReal(210);
    }
    env.triggerSigilPulse(1.2, 1.0);
    await waitReal(280);
    document.body.classList.remove('cinematic');
  }

  // 3. AUREOLE SANCTUM: Floating astrolabe dome, heal shimmer, ward shield & overdrive aura
  async _heroAureoleSanctum(skill) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    cameraRig.setShot('heroSanctum');
    audio.playSanctum();

    const origin = new THREE.Vector3(hero.homePos.x, 1.5, hero.homePos.z);
    vfx.spawnAstrolabe(origin, 0x7be8c4, 0xffe490, 1.25);
    vfx.spawnPillar(hero.homePos, 0x7be8c4, 1.45, 15, 0.72);
    vfx.spawnRing(new THREE.Vector3(hero.homePos.x, 0.12, hero.homePos.z), 0x8ff5c8, 4.8, 0.75, false);
    vfx.burstParticles(new THREE.Vector3(hero.homePos.x, 0.4, hero.homePos.z), 38, {
      color: 0x8ff5c8,
      speedMin: 2,
      speedMax: 7,
      upBias: 5.2,
      gravity: -1.4,
      scale: 0.95,
    });
    env.triggerSigilPulse(0.65, 0);
    fx.flashScreen('#69c8a4', 0.12);
    cameraRig.punchFov(4);

    vfx.spawnFloatingNumber(new THREE.Vector3(hero.homePos.x, 2.55, hero.homePos.z), `+${skill.heal}`, 'heal', 'RESTORE');
    vfx.spawnFloatingNumber(new THREE.Vector3(hero.homePos.x + 0.55, 1.9, hero.homePos.z), `+${skill.shield}`, 'parried', 'WARD');

    await animateTween(0.75, (t) => {
      hero.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.52;
      hero.leftArm.rotation.x = -1.2 * Math.sin(t * Math.PI);
      hero.halo.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.5);
    });
    hero.halo.scale.setScalar(1);
    await waitReal(180);
  }

  // 4. VESPERA FINALE: Letterbox eclipse + 8 floating golden greatswords + cathedral light pillar!
  async _heroVesperaFinale(skill, onDamageBoss, hooks) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();

    document.body.classList.add('cinematic');
    cameraRig.setShot('ultimateSky');
    audio.playFinaleCharge();
    fx.tintScreen(0x28123a, 0.42, 1.8);
    env.setDangerLevel(0.4);

    // Levitate hero while summoning an 8-sword golden cathedral crown!
    const swords = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      swords.push(new THREE.Vector3(hero.homePos.x + Math.cos(a) * 2.5, 2.7 + Math.sin(a) * 1.4, hero.homePos.z + 0.4));
    }

    await animateTween(0.68, (t) => {
      hero.bodyPivot.position.y = easeOutCubic(t) * 1.65;
      hero.torso.rotation.x = -0.22 * t;
      hero.rightArm.rotation.set(-2.3 * t, 0, -0.3);
      hero.leftArm.rotation.set(-2.3 * t, 0, 0.3);
    });

    for (let i = 0; i < 8; i++) {
      audio.playFinaleSwordSpawn(i);
      vfx.spawnSummonSword(swords[i], new THREE.Vector3(0, 2.1, bPos.z), i % 2 === 0 ? 0xffea9e : 0xff7088, 0.25 + (7 - i) * 0.04, 0.52);
      vfx.burstParticles(swords[i], 8, { color: 0xffdf7a, speedMin: 1, speedMax: 4, gravity: -0.8 });
      await waitReal(58);
    }

    // Overhead dramatic impact camera + finale strike QTE!
    cameraRig.setShot('ultimateOverhead');
    const qteBonus = await this._resolveStrikeBonus(new THREE.Vector3(0, 2.3, bPos.z), hooks);
    if (hooks?.onClearAllSigils) await hooks.onClearAllSigils();

    const finaleMult = hooks?.finaleRelicMult || 1.0;

    // Multi-wave raining sword hits
    for (let i = 0; i < 3; i++) {
      audio.playSlash(i);
      const hp = new THREE.Vector3((i - 1) * 0.7, 2.2 + (i % 2) * 0.4, bPos.z + 0.5);
      vfx.spawnSlashArc(hp, 3.6 + i * 0.5, Math.PI * 1.4, 0xffe490, 0xffffff, [i * 0.8, 0.3, i * 1.2], 0.36);
      vfx.burstParticles(hp, 24, { color: 0xffea9e, speedMin: 5, speedMax: 13 });
      cameraRig.addTrauma(0.45);
      this.boss.flash(0xfff1c0, 0.9);
      onDamageBoss(Math.round(skill.hits[i] * qteBonus.mult * finaleMult), skill.poiseDamage[i], 'crit', 'JUDGEMENT');
      await waitReal(140);
    }

    // APOCALYPTIC MOLTEN GOLD CATHEDRAL PILLAR!
    audio.playFinaleImpact();
    vfx.spawnPillar(bPos, 0xffe488, 2.8, 28, 1.15);
    vfx.spawnAstrolabe(new THREE.Vector3(0, 2.6, bPos.z), 0xffdf7a, 0xffffff, 1.3);
    vfx.spawnRing(new THREE.Vector3(0, 0.14, bPos.z), 0xfff0b2, 11.2, 0.85, false);
    vfx.spawnRing(new THREE.Vector3(0, 2.2, bPos.z), 0xffb35c, 9.5, 0.65, true, [0, 0.35, 0]);
    vfx.spawnCrackDecal(bPos, 9.4, 0xffd56a, 4.0);
    vfx.burstParticles(new THREE.Vector3(0, 2.3, bPos.z), 85, { color: 0xffeb9e, speedMin: 6, speedMax: 19, scale: 1.45, gravity: 7.5 });
    vfx.burstParticles(new THREE.Vector3(0, 2.3, bPos.z), 42, { color: 0xff4264, speedMin: 5, speedMax: 15, scale: 1.25, gravity: 6.5 });

    env.triggerSigilPulse(1.2, 0.9);
    fx.hitStop(0.135, 0.03);
    fx.triggerImpact(0.65, 0, 0.12);
    fx.triggerChroma(0.7, 0.35);
    fx.flashScreen('#d9a84a', 0.26);
    fx.triggerSpeedlines(0.55);
    cameraRig.addTrauma(1.0);
    cameraRig.punchFov(12);
    this.boss.flash(0xffffff, 1.0);
    onDamageBoss(Math.round(skill.hits[3] * qteBonus.mult * finaleMult), skill.poiseDamage[3], 'riposte', qteBonus.label || 'VESPERA FINALE');

    if (hooks?.onTryInterrupt) await hooks.onTryInterrupt();

    await waitReal(620);
    await animateTween(0.36, (t) => {
      hero.bodyPivot.position.y = (1 - easeOutCubic(t)) * 1.65;
    });
    document.body.classList.remove('cinematic');
  }

  // LYRA DUO BURST (Free companion assist at 100% Sync!)
  async playLyraDuoBurst(damage, poiseDmg, onDamageBoss, onClearSigils, onInterrupt) {
    const { hero, companion, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.45, bPos.z);

    document.body.classList.add('cinematic');
    fx.showBanner('SPIRIT SYNERGY · FREE ACTION', 'LYRA: CHORUS ASCENDANT', false);
    fx.showJudgement('DUO BURST!', 'riposte');
    cameraRig.setShot('duoBurst');
    audio.playLyraDuo();
    companion?.setOverride(true);

    const startC = companion ? companion.root.position.clone() : hero.homePos.clone();
    await animateTween(0.3, (t) => {
      const e = easeOutCubic(t);
      if (companion) companion.root.position.lerpVectors(startC, new THREE.Vector3(0, 3.6, -0.4), e);
      hero.rightArm.rotation.set(-1.9 * e, 0, -0.2);
    });

    if (onClearSigils) await onClearSigils();

    vfx.spawnBeam(new THREE.Vector3(0, 3.6, -0.4), hitPoint, 0x7ef2d4, 0.55, 0.65);
    vfx.spawnBeam(hero.homePos.clone().add(new THREE.Vector3(0, 1.8, -0.3)), hitPoint, 0xffe490, 0.36, 0.62);
    vfx.spawnAstrolabe(hitPoint, 0x7ef2d4, 0xffdf7a, 1.25);
    vfx.spawnPillar(bPos, 0x7ef2d4, 1.8, 22, 0.72);
    vfx.spawnRing(new THREE.Vector3(0, 0.14, bPos.z), 0x7ef2d4, 9.5, 0.68, false);
    vfx.burstParticles(hitPoint, 66, { color: 0x7ef2d4, speedMin: 6, speedMax: 16, scale: 1.4 });
    vfx.burstParticles(hitPoint, 36, { color: 0xffe490, speedMin: 5, speedMax: 14, scale: 1.2 });

    env.triggerSigilPulse(1.2, 0.8);
    fx.hitStop(0.11, 0.04);
    fx.triggerImpact(0.55, 0, 0.1);
    fx.triggerChroma(0.55, 0.25);
    fx.flashScreen('#66e8cc', 0.22);
    fx.triggerSpeedlines(0.45);
    cameraRig.addTrauma(0.86);
    cameraRig.punchFov(-7);
    this.boss.flash(0x7ef2d4, 1.0);
    onDamageBoss(damage, poiseDmg, 'riposte', 'DUO BURST');

    if (onInterrupt) await onInterrupt();

    await waitReal(480);
    companion?.resetPose();
    hero.resetPose();
    document.body.classList.remove('cinematic');
    cameraRig.setShot('idle');
    fx.hideBanner();
  }

  // Snappy raycast beam when clicking a 3D Feather / Void Sigil / Golden Hymn Crystal!
  async playSigilShot(targetPos, kind) {
    const { companion, hero, vfx, audio, cameraRig } = this.ctx;
    const from = companion ? companion.root.position.clone() : hero.homePos.clone().add(new THREE.Vector3(0, 2, 0));
    const color = kind === 'hymn' ? 0xffe485 : kind === 'feather' ? 0xff4264 : 0xb47dff;
    audio.playSigilShatter(kind === 'hymn');
    vfx.spawnBeam(from, targetPos, color, 0.22, 0.28);
    vfx.spawnRing(targetPos, color, 3.2, 0.34, true, [0, 0, 0]);
    vfx.burstParticles(targetPos, 28, { color, speedMin: 4, speedMax: 11, scale: 1.05 });
    cameraRig.addTrauma(0.28);
    if (kind === 'hymn') {
      vfx.spawnFloatingNumber(targetPos, '+1 AP · +25% RES', 'heal', 'HYMN SHATTER');
    } else {
      vfx.spawnFloatingNumber(targetPos, 'PURGED!', 'parried', kind === 'feather' ? 'FEATHER' : 'CURSE SIGIL');
    }
  }

  // Giant golden shatter when breaking a boss Channel / Healing Prayer!
  async playBossChannelInterrupt(bonusDamage, onDamageBoss) {
    const { vfx, cameraRig, audio, env, fx } = this.ctx;
    const bp = new THREE.Vector3(0, 2.5, this.boss.homePos.z);
    audio.playInterrupt();
    fx.showJudgement('INTERRUPTED!', 'break');
    fx.showBanner('CHANNEL SHATTERED', 'DIVINE CANCEL', false);
    cameraRig.setShot('channelZoom');
    vfx.spawnSlashArc(bp, 4.6, Math.PI * 1.6, 0xffe490, 0xffffff, [0, 0, 0.85], 0.45);
    vfx.spawnSlashArc(bp, 4.6, Math.PI * 1.6, 0x62e3ff, 0xffffff, [0, 0, -0.85], 0.45);
    vfx.spawnRing(bp, 0xffe490, 8.8, 0.62, true, [0, 0, 0]);
    vfx.burstParticles(bp, 58, { color: 0xffe490, speedMin: 6, speedMax: 17, scale: 1.4 });
    env.triggerSigilPulse(1.2, 0.6);
    fx.hitStop(0.12, 0.03);
    fx.triggerImpact(0.6, 1, 0.11);
    cameraRig.addTrauma(0.92);
    this.boss.flash(0xfff0c2, 1.0);
    onDamageBoss(bonusDamage, 55, 'break', 'INTERRUPT');
    await waitReal(520);
    fx.hideBanner();
  }

  // Dramatic slow-mo orbit overkill finisher before boss erupts!
  async playOverkillFinisher(bossPos) {
    const { vfx, cameraRig, audio, fx } = this.ctx;
    document.body.classList.add('cinematic');
    cameraRig.setShot('overkillSlowMo');
    fx.showJudgement('VANQUISHED!', 'riposte');
    fx.hitStop(0.9, 0.12);
    fx.triggerChroma(0.95, 0.85);
    fx.triggerSpeedlines(0.95);
    fx.triggerImpact(0.75, 1, 0.18);
    audio.playBossSlamImpact();
    vfx.spawnAstrolabe(new THREE.Vector3(0, 2.5, bossPos.z), 0xffe490, 0xff5a72, 1.2);
    vfx.spawnRing(new THREE.Vector3(0, 2.2, bossPos.z), 0xfff0b2, 11.5, 0.9, true, [0, 0.3, 0]);
    cameraRig.addTrauma(1.0);
    await waitReal(980);
    document.body.classList.remove('cinematic');
  }

  // Automatic cinematic reward for parrying EVERY beat of an enemy heavy attack!
  async playSolarRiposte(damage, poiseDmg, streak, onDamageBoss) {
    const { hero, vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = this.boss.homePos.clone();
    const hitPoint = new THREE.Vector3(0, 2.4, bPos.z + 0.8);

    fx.showBanner('PERFECT DEFLECTION', 'SOLAR RIPOSTE', false);
    fx.showJudgement('RIPOSTE!', 'riposte');
    cameraRig.setShot('riposteX');
    audio.playRiposte();

    // Instant dash-through X-cut
    vfx.spawnAfterimage(hero.root, 0xffdf7a, 0.35);
    hero.root.position.set(0, 0, bPos.z + 1.9);
    vfx.spawnSlashArc(hitPoint, 4.2, Math.PI * 1.5, 0xffea9a, 0xffffff, [0.15, 0, 0.78], 0.45);
    vfx.spawnSlashArc(hitPoint, 4.2, Math.PI * 1.5, 0xffa83e, 0xffffff, [-0.15, 0, -0.78], 0.45);
    vfx.spawnRing(hitPoint, 0xfff0b2, 7.8, 0.55, true, [0, 0, 0]);
    vfx.spawnCrackDecal(bPos, 6.8, 0xffe485, 3.0);
    vfx.burstParticles(hitPoint, 58, { color: 0xffea9c, speedMin: 7, speedMax: 18, scale: 1.4, gravity: 6 });

    env.triggerSigilPulse(1.15, 0);
    fx.hitStop(0.12, 0.03);
    fx.triggerImpact(0.58, 0, 0.1);
    fx.triggerChroma(0.62, 0.28);
    fx.flashScreen('#e2b658', 0.24);
    fx.triggerSpeedlines(0.45);
    cameraRig.addTrauma(0.9);
    cameraRig.punchFov(-10);
    this.boss.flash(0xffffff, 1.0);
    onDamageBoss(damage, poiseDmg, 'riposte', `×${streak} RIPOSTE`);

    await waitReal(480);
    await animateTween(0.28, (t) => {
      hero.root.position.lerpVectors(new THREE.Vector3(0, 0, bPos.z + 1.9), hero.homePos, easeOutCubic(t));
    });
    hero.resetPose();
    fx.hideBanner();
  }

  // Triggered when Boss Poise hits 0 — huge shatter explosion + bonus turn!
  async playMonolithShatter(bonusDamage, onDamageBoss) {
    const { vfx, cameraRig, audio, env, fx } = this.ctx;
    const bPos = new THREE.Vector3(0, 2.3, this.boss.homePos.z);

    document.body.classList.add('cinematic');
    fx.showBanner('ARMOR BROKEN · EXTRA TURN', 'MONOLITH SHATTER', false);
    fx.showJudgement('SHATTER!', 'break');
    cameraRig.setShot('breakFocus');
    audio.playPoiseBreak();

    vfx.spawnAstrolabe(bPos, 0xff5a72, 0xffdf7a, 1.05);
    vfx.spawnRing(bPos, 0xff6b57, 8.8, 0.65, true, [0, 0, 0]);
    vfx.spawnRing(new THREE.Vector3(0, 0.15, bPos.z), 0xffdf7a, 9.6, 0.72, false);
    vfx.burstParticles(bPos, 74, { color: 0xffdf7a, speedMin: 7, speedMax: 18, scale: 1.5 });
    vfx.burstParticles(bPos, 40, { color: 0xff4264, speedMin: 6, speedMax: 16, scale: 1.3 });

    env.triggerSigilPulse(1.25, 0.9);
    fx.hitStop(0.13, 0.03);
    fx.triggerImpact(0.62, 1, 0.12);
    fx.triggerChroma(0.65, 0.32);
    fx.flashScreen('#d9783e', 0.24);
    cameraRig.addTrauma(0.95);
    this.boss.flash(0xff5a72, 1.0);
    onDamageBoss(bonusDamage, 0, 'break', 'BREAK');

    await waitReal(620);
    document.body.classList.remove('cinematic');
    fx.hideBanner();
  }

  /**
   * Executes one of the 9 unique Boss Heavy Attacks with live Hybrid Ring QTE Parries!
   */
  async playBossAttack(move, onBeatResolved) {
    const { hero, vfx, cameraRig, audio, env, qte, fx } = this.ctx;
    const boss = this.boss;
    const bPos = boss.homePos.clone();

    fx.showBanner(move.subtitle, move.name, true);
    env.setDangerLevel(0.85);
    cameraRig.setShot('bossTelegraph');
    qte.prepareBeats(move.beats.length);

    let perfectCount = 0;
    let goodCount = 0;
    let missCount = 0;

    for (let i = 0; i < move.beats.length; i++) {
      const beat = move.beats[i];
      const worldAnchor = () => {
        const v = new THREE.Vector3();
        boss.weaponTipAnchor.getWorldPosition(v);
        // Keep ring readable near clash midpoint
        v.lerp(new THREE.Vector3(0, 1.9, 1.2), 0.35);
        return v;
      };

      const beatResult = await qte.runBeat({
        index: i,
        total: move.beats.length,
        windup: beat.windup,
        type: beat.type || 'parry',
        label: beat.label,
        feint: !!beat.feint,
        delay: !!beat.delay,
        worldAnchorFn: worldAnchor,
        onProgress: (p) => this._poseBossWindup(move.id, i, p, boss, hero, beat.type || 'parry'),
      });

      // Execute the unique strike VFX & impact reaction!
      await this._executeBossBeatImpact(move, i, beatResult.result, beatResult.type || 'parry', beatResult.wrongInput, onBeatResolved);
      if (beatResult.result === 'perfect') perfectCount++;
      else if (beatResult.result === 'good') goodCount++;
      else missCount++;

      if (i < move.beats.length - 1) await waitReal(120);
    }

    qte.hide();
    boss.resetPose();
    hero.resetPose();
    cameraRig.setShot('idle');
    fx.hideBanner();

    return {
      perfectCount,
      goodCount,
      missCount,
      allParried: missCount === 0,
      allPerfect: perfectCount === move.beats.length,
    };
  }

  _poseBossWindup(moveId, beatIdx, p, boss, hero, beatType = 'parry') {
    const e = easeInOutQuad(p);
    const swingSide = beatIdx % 2 === 0 ? 1 : -1;

    // Distinct body language per boss attack!
    if (beatType === 'jump' || moveId === 'bell_slam' || moveId === 'fissure_ash' || (moveId === 'crescendo_vespers' && beatIdx === 3)) {
      // Dramatic soaring leap / overhead slam raising shockwave
      boss.bodyPivot.position.y = Math.sin(e * Math.PI * 0.5) * 1.9;
      boss.rightArm.rotation.set(-2.35 * e, 0, 0);
      boss.torso.rotation.x = -0.25 * e;
    } else if (moveId === 'eclipse_spears' || moveId === 'phantom_dive') {
      boss.bodyPivot.position.y = 0.9 + Math.sin(e * Math.PI * 0.5) * 1.4;
      boss.rightArm.rotation.set(-1.5 * e, -0.4 * swingSide, 0);
      boss.leftArm.rotation.set(-1.5 * e, 0.4 * swingSide, 0);
    } else if (moveId === 'obelisk_judgement' || moveId === 'ash_curtain') {
      boss.torso.rotation.y = swingSide * 0.55 * e;
      boss.rightArm.rotation.set(-1.4 * e, swingSide * 0.85 * e, 0);
      boss.parts.obelisks.forEach((ob, k) => {
        if (k === beatIdx % 4) ob.mesh.scale.setScalar(1 + e * 0.65);
      });
    } else {
      // Sweeping diagonal cleave anticipation
      boss.root.position.z = boss.homePos.z + e * 1.85;
      boss.torso.rotation.y = swingSide * 0.72 * e;
      boss.rightArm.rotation.set(-0.95 * e, swingSide * 1.25 * e, swingSide * 0.4 * e);
    }

    // Aurelia anticipates with matching stance!
    if (beatType === 'dodge') {
      hero.torso.rotation.y = -0.42 * e * swingSide;
      hero.bodyPivot.position.y = -0.18 * e;
    } else if (beatType === 'jump') {
      hero.bodyPivot.position.y = -0.24 * e; // crouch to spring!
      hero.torso.rotation.x = 0.28 * e;
    } else {
      hero.rightArm.rotation.set(-0.95 * e, 0.45 * e, 0.35 * e);
      hero.leftArm.rotation.set(-0.85 * e, -0.35 * e, -0.2 * e);
      hero.bodyPivot.position.y = -0.14 * e;
    }
  }

  async _executeBossBeatImpact(move, beatIdx, result, beatType, wrongInput, onBeatResolved) {
    const { hero, vfx, cameraRig, audio, env, fx, state } = this.ctx;
    const boss = this.boss;
    const clashPos = new THREE.Vector3(0, 1.85, hero.homePos.z - 0.55);
    const swingSign = beatIdx % 2 === 0 ? 1 : -1;

    boss.parts.obelisks.forEach((ob) => ob.mesh.scale.setScalar(1));

    // Unique boss strike visual effect per move / prompt type!
    if (beatType === 'jump' || move.id === 'bell_slam' || move.id === 'fissure_ash' || (move.id === 'crescendo_vespers' && beatIdx === 3)) {
      audio.playBossHeavyWhoosh(true);
      boss.bodyPivot.position.y = 0;
      boss.rightArm.rotation.set(1.05, 0, 0);
      vfx.spawnCrackDecal(new THREE.Vector3(0, 0, 0.8), 6.8, move.color, 2.5);
      vfx.spawnRing(new THREE.Vector3(0, 0.14, 0.8), move.color, 8.8, 0.52, false);
      vfx.spawnPillar(new THREE.Vector3(0, 0, 0.8), move.color, 1.05, 11, 0.42);
    } else if (move.id === 'eclipse_spears' || move.id === 'obelisk_judgement' || move.id === 'ash_curtain') {
      audio.playBossHeavyWhoosh(false);
      const from = move.id === 'eclipse_spears'
        ? new THREE.Vector3(swingSign * 1.4, 6.2, -0.8)
        : new THREE.Vector3(swingSign * 2.8, 3.8, boss.homePos.z);
      vfx.spawnBeam(from, clashPos, move.color, 0.34, 0.36);
      vfx.spawnRing(clashPos, move.color, 4.5, 0.42, true, [0, 0, 0]);
    } else if (beatType === 'dodge') {
      audio.playBossHeavyWhoosh(false);
      vfx.spawnSlashArc(new THREE.Vector3(0, 1.5, hero.homePos.z - 0.1), 4.2, Math.PI * 1.45, move.color, 0xffffff, [Math.PI * 0.45, 0, swingSign * 0.25], 0.34);
    } else if (move.id === 'cross_scythe') {
      audio.playBossHeavyWhoosh(false);
      vfx.spawnSlashArc(clashPos, 3.6, Math.PI * 1.25, move.color, 0xffffff, [0.15, 0, swingSign * 0.78], 0.36);
    } else {
      audio.playBossHeavyWhoosh(false);
      vfx.spawnSlashArc(clashPos, 3.3, Math.PI * 1.2, move.color, 0xffeed2, [0.22, 0.1, swingSign * 0.45], 0.34);
    }

    if (result === 'perfect') {
      if (beatType === 'dodge') {
        cameraRig.setShot('dodgeSide');
        audio.playDodge(true);
        fx.showJudgement('PERFECT DODGE!', 'perfect');
        vfx.spawnAfterimage(hero.root, 0x5be2ff, 0.42);
        hero.root.position.x = swingSign * 1.9;
        vfx.spawnRing(clashPos, 0x62e3ff, 6.2, 0.44, true, [0, 0.4, 0]);
        vfx.burstParticles(clashPos, 34, { color: 0x62e3ff, speedMin: 6, speedMax: 15, scale: 1.2 });
        fx.hitStop(0.085, 0.05);
        fx.flashScreen('#4fd1e8', 0.18);
        hero.flash(0x7beeff, 0.9);
        vfx.spawnFloatingNumber(clashPos, 'EVADED!', 'parried', 'PERFECT');
      } else if (beatType === 'jump') {
        cameraRig.setShot('jumpLow');
        audio.playJump(true);
        fx.showJudgement('PERFECT LEAP!', 'perfect');
        hero.bodyPivot.position.y = 2.05;
        hero.torso.rotation.x = -0.25;
        vfx.spawnRing(new THREE.Vector3(0, 0.25, hero.homePos.z), 0x8ff5c8, 6.4, 0.46, false);
        vfx.burstParticles(new THREE.Vector3(0, 0.4, hero.homePos.z), 36, { color: 0x8ff5c8, speedMin: 5, speedMax: 13, upBias: 4.5 });
        fx.hitStop(0.085, 0.05);
        fx.flashScreen('#69e8aa', 0.18);
        hero.flash(0x8ff5c8, 0.9);
        vfx.spawnFloatingNumber(clashPos, 'VAULTED!', 'heal', 'PERFECT');
      } else {
        cameraRig.setShot('parryClash');
        const nextStreak = state.stats.currentStreak + 1;
        audio.playParry(true, nextStreak);
        fx.showJudgement('PERFECT PARRY!', 'perfect');
        vfx.spawnRing(clashPos, 0xfff0b2, 6.8, 0.46, true, [0, 0.25, 0]);
        vfx.spawnRing(new THREE.Vector3(0, 0.12, hero.homePos.z - 0.3), 0xffdf7a, 6.2, 0.52, false);
        vfx.burstParticles(clashPos, 46, { color: 0xfff0aa, speedMin: 7, speedMax: 18, scale: 1.35, gravity: 6 });
        vfx.burstParticles(clashPos, 22, { color: 0xffa64a, speedMin: 5, speedMax: 14, scale: 1.0 });
        env.triggerSigilPulse(1.05, 0.0);
        fx.hitStop(0.11, 0.03);
        fx.triggerImpact(0.52, 0, 0.09);
        fx.triggerChroma(0.55, 0.22);
        fx.flashScreen('#dfb456', 0.22);
        fx.triggerSpeedlines(0.28);
        hero.flash(0xfff1c4, 1.0);
        boss.torso.rotation.x = -0.35;
        vfx.spawnFloatingNumber(clashPos, 'PARRY!', 'parried', 'DEFLECTED');
      }
      cameraRig.addTrauma(0.72);
      cameraRig.punchFov(-7);
    } else if (result === 'good') {
      if (beatType === 'dodge') {
        audio.playDodge(false);
        hero.root.position.x = swingSign * 1.15;
        fx.showJudgement('SLIP!', 'good');
        vfx.spawnFloatingNumber(clashPos, 'GLANCE', 'parried', 'REDUCED');
      } else if (beatType === 'jump') {
        audio.playJump(false);
        hero.bodyPivot.position.y = 1.15;
        fx.showJudgement('HOP!', 'good');
        vfx.spawnFloatingNumber(clashPos, 'GRAZE', 'parried', 'REDUCED');
      } else {
        audio.playParry(false, state.stats.currentStreak + 1);
        fx.showJudgement('GUARD!', 'good');
        vfx.spawnRing(clashPos, 0xf2be5c, 4.0, 0.36, true, [0, 0, 0]);
        vfx.burstParticles(clashPos, 22, { color: 0xf2be5c, speedMin: 4, speedMax: 11, scale: 0.95 });
        vfx.spawnFloatingNumber(clashPos, 'GUARD', 'parried', 'REDUCED');
      }
      fx.hitStop(0.055, 0.1);
      cameraRig.addTrauma(0.38);
      hero.flash(0xf2be5c, 0.55);
    } else {
      audio.playBossHit();
      fx.showJudgement(wrongInput ? 'WRONG KEY!' : 'HIT!', 'miss');
      vfx.burstParticles(clashPos, 30, { color: 0xff335c, speedMin: 5, speedMax: 13, scale: 1.15 });
      fx.hitStop(0.075, 0.08);
      fx.triggerChroma(0.48, 0.2);
      fx.flashScreen('#b81e3c', 0.22);
      cameraRig.addTrauma(0.68);
      cameraRig.punchFov(5);
      hero.flash(0xff335c, 1.0);
      hero.bodyPivot.position.z = 0.55;
    }

    onBeatResolved(move.damage[beatIdx], result, beatIdx, beatType);
    await waitReal(result === 'perfect' ? 230 : 185);
    hero.root.position.x = 0;
    hero.bodyPivot.position.set(0, 0, 0);
    hero.torso.rotation.x = 0;
  }

  async playPhaseTransition(bossDef) {
    const { vfx, cameraRig, audio, env, fx } = this.ctx;
    document.body.classList.add('cinematic');
    fx.showBanner(`${bossDef.shortName} AWAKENS`, 'PHASE II UNLEASHED', true);
    cameraRig.setShot('bossClose');
    audio.playPhaseShift();
    audio.setIntensity(bossDef.id === 'malakor' ? 3 : 2);

    this.boss.setPhase2();
    const bp = new THREE.Vector3(0, 2.5, this.boss.homePos.z);
    vfx.spawnPillar(this.boss.homePos, bossDef.palette.accentHex, 2.4, 24, 1.0);
    vfx.spawnRing(new THREE.Vector3(0, 0.14, this.boss.homePos.z), bossDef.palette.accentHex, 10.5, 0.78, false);
    vfx.burstParticles(bp, 68, { color: bossDef.palette.accentHex, speedMin: 6, speedMax: 17, scale: 1.4 });
    env.triggerSigilPulse(1.2, 0.9);
    fx.triggerImpact(0.58, 1, 0.12);
    fx.triggerChroma(0.65, 0.32);
    fx.flashScreen('#c22e4a', 0.24);
    cameraRig.addTrauma(0.9);

    await waitReal(950);
    document.body.classList.remove('cinematic');
    cameraRig.setShot('idle');
    fx.hideBanner();
  }
}
