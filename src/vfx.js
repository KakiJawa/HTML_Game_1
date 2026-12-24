import * as THREE from 'three';
import { createCrackTexture } from './textures.js';
import { createSlashArcMaterial } from './shaders.js';

/**
 * Dopamine VFX engine:
 * - Pooled InstancedMesh spark/ember/shard particles (fast on CPU/GPU!)
 * - Expanding 3D shockwave rings & ground crack decals
 * - Sweeping GLSL crescent slash arcs
 * - Cathedral light pillars & lightning chains
 * - Ghost afterimage clones
 * - Floating 3D-to-2D projected spring damage numbers with CRIT/PARRY/BREAK badges
 */
export class VFXManager {
  constructor(scene, cameraRig, floatingContainer) {
    this.scene = scene;
    this.cameraRig = cameraRig;
    this.floatingContainer = floatingContainer;

    this.activeEffects = [];
    this.crackTex = createCrackTexture();

    // Pooled InstancedMesh particle system (up to 450 glowing diamond shards/sparks)
    this.maxParticles = 450;
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    scene.add(this.particleMesh);

    this.particles = [];
    this._dummy = new THREE.Object3D();
    this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, scale: 1, grav: 0, rot: new THREE.Vector3() });
      this.particleMesh.setMatrixAt(i, this._zeroMatrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this._cursor = 0;
  }

  burstParticles(origin, count, opts = {}) {
    const {
      color = 0xffd978,
      speedMin = 3,
      speedMax = 11,
      life = 0.72,
      scale = 1.0,
      gravity = 9.5,
      spread = 1.0,
      upBias = 2.6,
    } = opts;
    const c = new THREE.Color(color).multiplyScalar(1.9);

    for (let i = 0; i < count; i++) {
      const idx = this._cursor++ % this.maxParticles;
      const p = this.particles[idx];
      p.alive = true;
      p.pos.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.vel.set(
        Math.sin(phi) * Math.cos(theta) * spd * spread,
        Math.abs(Math.cos(phi)) * spd * 0.8 + upBias,
        Math.sin(phi) * Math.sin(theta) * spd * spread
      );
      p.life = life * (0.65 + Math.random() * 0.55);
      p.maxLife = p.life;
      p.scale = scale * (0.55 + Math.random() * 0.9);
      p.grav = gravity;
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.particleMesh.setColorAt(idx, c);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  spawnRing(origin, color = 0xffdf7a, endScale = 6.2, duration = 0.48, vertical = false, tilt = [0, 0, 0]) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(2.2),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.0, 48), mat);
    mesh.position.copy(origin);
    if (vertical) mesh.rotation.set(tilt[0], tilt[1], tilt[2]);
    else mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        const e = 1 - Math.pow(1 - t, 3);
        const s = 0.4 + e * endScale;
        mesh.scale.setScalar(s);
        mat.opacity = (1 - t) * 0.92;
      },
      dispose: () => {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        mat.dispose();
      },
    });
  }

  spawnSlashArc(origin, radius = 2.8, arcLen = Math.PI * 1.15, color = 0xffdf7a, accent = 0xffffff, rotation = [0, 0, 0], duration = 0.36) {
    const mat = createSlashArcMaterial(color, accent);
    const geo = new THREE.RingGeometry(radius * 0.56, radius, 40, 1, -arcLen / 2, arcLen);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    mesh.rotation.set(...rotation);
    this.scene.add(mesh);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        mat.uniforms.uProgress.value = t;
        mat.uniforms.uOpacity.value = 1 - Math.pow(t, 2.2);
        mesh.scale.setScalar(0.9 + t * 0.25);
      },
      dispose: () => {
        this.scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  spawnPillar(origin, color = 0xffe490, radius = 1.65, height = 22, duration = 0.85) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(2.6),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.65, radius, height, 24, 1, true), mat);
    core.position.set(origin.x, height * 0.5, origin.z);
    this.scene.add(core);

    const outerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.4, radius * 1.85, height, 24, 1, true), outerMat);
    outer.position.copy(core.position);
    this.scene.add(outer);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        const w = 1 - Math.pow(t, 1.8);
        core.scale.set(0.7 + (1 - w) * 0.85, 1, 0.7 + (1 - w) * 0.85);
        outer.scale.set(0.85 + t * 1.15, 1, 0.85 + t * 1.15);
        mat.opacity = w * 0.95;
        outerMat.opacity = w * 0.45;
      },
      dispose: () => {
        this.scene.remove(core);
        this.scene.remove(outer);
        core.geometry.dispose();
        outer.geometry.dispose();
        mat.dispose();
        outerMat.dispose();
      },
    });
  }

  spawnBeam(from, to, color = 0xe63956, radius = 0.28, duration = 0.42) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.38),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.CylinderGeometry(radius, radius * 0.65, len, 10);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    this.scene.add(mesh);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        const shrink = 1 - t;
        mesh.scale.set(0.25 + shrink * 1.15, 1, 0.25 + shrink * 1.15);
        mat.opacity = Math.pow(shrink, 1.4) * 0.78;
      },
      dispose: () => {
        this.scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  spawnCrackDecal(origin, size = 5.4, color = 0xffcf6e, duration = 2.6) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.crackTex,
      color: new THREE.Color(color).multiplyScalar(1.18),
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(origin.x, 0.045, origin.z);
    this.scene.add(mesh);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        mat.opacity = t < 0.2 ? 0.75 : (1 - (t - 0.2) / 0.8) * 0.75;
      },
      dispose: () => {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        mat.dispose();
      },
    });
  }

  spawnAstrolabe(origin, color = 0x7be8c4, accent = 0xffe490, duration = 1.2) {
    const group = new THREE.Group();
    group.position.copy(origin);
    const mat1 = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.22), transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending });
    const mat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.22), transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending });
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.045, 8, 48), mat1);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.035, 8, 48), mat2);
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.025, 8, 48), mat2);
    r1.rotation.x = Math.PI / 2;
    r2.rotation.y = Math.PI / 2;
    group.add(r1, r2, r3);
    this.scene.add(group);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        const pop = t < 0.2 ? t / 0.2 : 1;
        group.scale.setScalar(0.35 + pop * 0.85 + t * 0.35);
        r1.rotation.z += 0.1;
        r2.rotation.x += 0.12;
        r3.rotation.y -= 0.08;
        const fade = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
        mat1.opacity = fade * 0.9;
        mat2.opacity = fade * 0.9;
      },
      dispose: () => {
        this.scene.remove(group);
        [r1, r2, r3].forEach((m) => m.geometry.dispose());
        mat1.dispose();
        mat2.dispose();
      },
    });
  }

  spawnAfterimage(sourceGroup, color = 0xe63956, duration = 0.4) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.15, 6, 10), mat);
    ghost.position.copy(sourceGroup.position);
    ghost.position.y += 1.05;
    this.scene.add(ghost);

    this.activeEffects.push({
      age: 0,
      duration,
      update: (t) => {
        mat.opacity = (1 - t) * 0.55;
        ghost.scale.set(1 + t * 0.25, 1 + t * 0.12, 1 + t * 0.25);
      },
      dispose: () => {
        this.scene.remove(ghost);
        ghost.geometry.dispose();
        mat.dispose();
      },
    });
  }

  spawnSummonSword(pos, targetPos, color = 0xffdf7a, delay = 0.25, duration = 0.85) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.32),
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sword = new THREE.Mesh(new THREE.ConeGeometry(0.14, 2.5, 4), mat);
    sword.position.copy(pos);
    const dir = new THREE.Vector3().subVectors(targetPos, pos).normalize();
    sword.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.scene.add(sword);
    const start = pos.clone();

    this.activeEffects.push({
      age: 0,
      duration: delay + duration,
      update: (t, rawAge) => {
        if (rawAge < delay) {
          sword.scale.setScalar(0.1 + (rawAge / delay) * 0.95);
        } else {
          const ft = Math.min(1, (rawAge - delay) / Math.max(0.08, duration * 0.42));
          sword.position.lerpVectors(start, targetPos, ft * ft);
          mat.opacity = ft >= 0.98 ? 0 : 1;
        }
      },
      dispose: () => {
        this.scene.remove(sword);
        sword.geometry.dispose();
        mat.dispose();
      },
    });
  }

  spawnFloatingNumber(worldPos, text, cssClass = 'hero-hit', tag = '') {
    const p = this.cameraRig.projectToScreen(worldPos, window.innerWidth, window.innerHeight);
    if (!p.visible) return;
    const el = document.createElement('div');
    el.className = `dmg-pop ${cssClass}`;
    el.style.left = `${p.x + (Math.random() - 0.5) * 46}px`;
    el.style.top = `${p.y + (Math.random() - 0.5) * 28}px`;
    el.innerHTML = tag ? `<span class="dmg-tag">${tag}</span>${text}` : `${text}`;
    this.floatingContainer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  update(dt) {
    // Update active mesh effects
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.update(t, fx.age);
      if (fx.age >= fx.duration) {
        fx.dispose();
        this.activeEffects.splice(i, 1);
      }
    }

    // Update pooled particles
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.particleMesh.setMatrixAt(i, this._zeroMatrix);
        continue;
      }
      p.vel.y -= p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += dt * 7;
      p.rot.y += dt * 9;
      const s = p.scale * (p.life / p.maxLife);
      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;
  }
}
