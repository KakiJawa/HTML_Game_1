import * as THREE from 'three';

export const CAMERA_SHOTS = {
  title: { pos: [7.8, 4.4, 12.2], look: [0, 2.2, -1.2], fov: 46, rate: 2.2 },
  idle: { pos: [5.6, 3.05, 8.8], look: [-0.2, 2.15, -1.6], fov: 45, rate: 4.5 },
  heroClose: { pos: [3.2, 2.2, 5.2], look: [-0.8, 1.6, 0.8], fov: 42, rate: 7.5 },
  heroSide: { pos: [6.8, 2.0, 2.6], look: [0.0, 2.0, -0.6], fov: 48, rate: 8.0 },
  heroSanctum: { pos: [4.2, 2.6, 6.8], look: [-0.9, 1.8, 2.1], fov: 44, rate: 6.2 },
  ultimateSky: { pos: [2.8, 1.35, 6.2], look: [-0.2, 2.9, -0.4], fov: 56, rate: 7.2 },
  ultimateOverhead: { pos: [6.2, 7.2, 7.6], look: [0.0, 1.8, -1.8], fov: 52, rate: 6.5 },
  bossTelegraph: { pos: [3.8, 2.3, 6.2], look: [0.1, 2.75, -2.5], fov: 42, rate: 7.8 },
  bossClose: { pos: [2.6, 2.8, 3.8], look: [0.0, 3.1, -2.8], fov: 48, rate: 8.8 },
  bossIntroLow: { pos: [4.1, 1.15, 2.9], look: [0.0, 2.4, -3.0], fov: 50, rate: 5.5 },
  bossIntroSky: { pos: [4.8, 1.8, 6.0], look: [0.0, 5.6, -3.0], fov: 54, rate: 6.8 },
  bossIntroWide: { pos: [6.9, 2.5, 6.2], look: [0.0, 2.3, -2.8], fov: 52, rate: 6.0 },
  parryClash: { pos: [4.9, 1.85, 3.2], look: [-0.3, 1.9, -0.1], fov: 39, rate: 12.0 },
  riposteX: { pos: [-4.6, 2.1, 4.6], look: [0.0, 2.2, -1.8], fov: 42, rate: 10.5 },
  breakFocus: { pos: [4.2, 2.2, 3.4], look: [0.0, 2.4, -2.7], fov: 36, rate: 9.5 },
  dodgeSide: { pos: [-5.4, 1.9, 3.6], look: [0.0, 1.8, 0.4], fov: 44, rate: 11.0 },
  jumpLow: { pos: [4.4, 0.95, 5.4], look: [0.0, 2.35, 0.6], fov: 48, rate: 10.5 },
  duoBurst: { pos: [-4.9, 2.35, 5.8], look: [-0.2, 2.2, -1.6], fov: 46, rate: 9.2 },
  channelZoom: { pos: [2.2, 2.4, 3.6], look: [0.0, 2.5, -2.9], fov: 38, rate: 7.0 },
  gimmickBreak: { pos: [5.4, 3.4, 6.2], look: [0.0, 2.6, -1.4], fov: 46, rate: 9.5 },
  overkillSlowMo: { pos: [4.8, 1.55, 2.8], look: [0.0, 2.4, -2.6], fov: 34, rate: 3.4 },
  victory: { pos: [6.4, 3.3, 8.6], look: [0, 2.0, 1.2], fov: 44, rate: 2.8 },
};

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this._targetPos = new THREE.Vector3(...CAMERA_SHOTS.title.pos);
    this._targetLook = new THREE.Vector3(...CAMERA_SHOTS.title.look);
    this._currentPos = this._targetPos.clone();
    this._currentLook = this._targetLook.clone();
    this._goalPos = new THREE.Vector3();
    this._projVec = new THREE.Vector3();
    this._targetFov = CAMERA_SHOTS.title.fov;
    this._currentFov = CAMERA_SHOTS.title.fov;
    this._rate = CAMERA_SHOTS.title.rate;
    this._fovPunch = 0;

    this.trauma = 0;
    this.traumaDecay = 2.1;
    this.maxOffset = new THREE.Vector3(0.55, 0.42, 0.25);
    this.maxRoll = 0.045;
    this._shakeClock = 0;
    this._orbitTime = 0;
    this.mode = 'title';
    this.shakeStrength = 1.0;
    this.reduceMotion = false;
  }

  setShot(name, instant = false) {
    const shot = CAMERA_SHOTS[name] || CAMERA_SHOTS.idle;
    this.mode = name;
    this._targetPos.set(...shot.pos);
    this._targetLook.set(...shot.look);
    this._targetFov = shot.fov;
    this._rate = shot.rate;
    if (instant) {
      this._currentPos.copy(this._targetPos);
      this._currentLook.copy(this._targetLook);
      this._currentFov = this._targetFov;
      this.camera.position.copy(this._currentPos);
      this.camera.lookAt(this._currentLook);
      this.camera.fov = this._currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  addTrauma(amount) {
    this.trauma = Math.min(1.0, this.trauma + Math.max(0, amount));
  }

  punchFov(deltaFov) {
    this._fovPunch += deltaFov;
  }

  update(realDt) {
    const dt = Math.min(Math.max(realDt, 0), 0.08);
    this._orbitTime += dt;

    let swayX = 0;
    let swayY = 0;
    if (!this.reduceMotion) {
      if (this.mode === 'title') {
        swayX = Math.sin(this._orbitTime * 0.28) * 3.4;
        swayY = Math.sin(this._orbitTime * 0.19) * 0.45;
      } else if (this.mode === 'idle') {
        swayX = Math.sin(this._orbitTime * 0.45) * 0.45;
        swayY = Math.cos(this._orbitTime * 0.36) * 0.16;
      } else if (this.mode === 'victory' || this.mode === 'overkillSlowMo') {
        swayX = Math.sin(this._orbitTime * (this.mode === 'overkillSlowMo' ? 1.15 : 0.45)) * (this.mode === 'overkillSlowMo' ? 2.4 : 3.8);
        swayY = this.mode === 'overkillSlowMo' ? 0.18 : 0.25;
      }
    }

    const rate = this.reduceMotion ? this._rate * 0.7 : this._rate;
    const t = 1 - Math.exp(-rate * dt);

    this._goalPos.copy(this._targetPos);
    this._goalPos.x += swayX;
    this._goalPos.y += swayY;

    this._currentPos.lerp(this._goalPos, t);
    this._currentLook.lerp(this._targetLook, t);
    this._fovPunch *= Math.exp(-9.0 * dt);
    this._currentFov += (this._targetFov + this._fovPunch - this._currentFov) * t;

    let ox = 0;
    let oy = 0;
    let oz = 0;
    let roll = 0;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
      const s = this.trauma * this.trauma * this.shakeStrength;
      this._shakeClock += dt * 42.0;
      ox = Math.sin(this._shakeClock * 1.7) * this.maxOffset.x * s;
      oy = Math.sin(this._shakeClock * 2.3 + 1.1) * this.maxOffset.y * s;
      oz = Math.cos(this._shakeClock * 1.3 + 0.5) * this.maxOffset.z * s;
      roll = Math.sin(this._shakeClock * 1.9) * this.maxRoll * s;
    }

    this.camera.position.set(
      this._currentPos.x + ox,
      this._currentPos.y + oy,
      this._currentPos.z + oz
    );
    this.camera.lookAt(this._currentLook);
    this.camera.rotateZ(roll);

    if (Math.abs(this.camera.fov - this._currentFov) > 0.01) {
      this.camera.fov = this._currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  projectToScreen(worldPos, width, height) {
    this._projVec.copy(worldPos).project(this.camera);
    return {
      x: (this._projVec.x * 0.5 + 0.5) * width,
      y: (-this._projVec.y * 0.5 + 0.5) * height,
      visible: this._projVec.z >= -1 && this._projVec.z <= 1,
    };
  }
}
