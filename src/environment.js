import * as THREE from 'three';
import {
  createMarbleTextures,
  createRoseWindowTexture,
  createStonePillarTexture,
} from './textures.js';
import {
  createGodRayMaterial,
  createSigilFloorMaterial,
  createSkyDomeMaterial,
} from './shaders.js';

export class CathedralEnvironment {
  constructor(scene, initialPalette) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.monoliths = [];
    this.braziers = [];
    this.godRays = [];
    this.pulsePos = -1;
    this.pulseAmp = 0;

    this.skyMat = createSkyDomeMaterial(initialPalette.skyTop, initialPalette.skyHorizon);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20), this.skyMat);
    scene.add(sky);

    scene.fog = new THREE.FogExp2(initialPalette.fog, 0.022);

    this.hemi = new THREE.HemisphereLight(initialPalette.fillSky, initialPalette.fillGround, 1.15);
    scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(initialPalette.keyLight, 2.8);
    this.keyLight.position.set(8, 15, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -14;
    this.keyLight.shadow.camera.right = 14;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(initialPalette.rimLight, 1.65);
    this.rimLight.position.set(-7, 9, -12);
    scene.add(this.rimLight);

    this.brazierLight = new THREE.PointLight(0xffa852, 26, 22, 1.8);
    this.brazierLight.position.set(0, 3.2, -4.5);
    scene.add(this.brazierLight);

    this._buildArenaFloor(initialPalette);
    this._buildColonnade();
    this._buildRoseWindow(initialPalette);
    this._buildBraziers();
    this._buildFloatingMonoliths();
    this._buildGodRays(initialPalette);
    this._buildAmbientParticles(initialPalette);
  }

  _buildArenaFloor(palette) {
    const marble = createMarbleTextures();
    this.floorMat = new THREE.MeshStandardMaterial({
      map: marble.map,
      roughnessMap: marble.roughnessMap,
      bumpMap: marble.bumpMap,
      bumpScale: 0.04,
      roughness: 0.42,
      metalness: 0.22,
    });

    const dais = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 0.9, 64), this.floorMat);
    dais.position.y = -0.45;
    dais.receiveShadow = true;
    this.group.add(dais);

    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84a,
      roughness: 0.26,
      metalness: 0.88,
      emissive: 0x3b2608,
      emissiveIntensity: 0.35,
    });
    const trim = new THREE.Mesh(new THREE.TorusGeometry(9.65, 0.14, 14, 72), this.goldMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.02;
    this.group.add(trim);

    const innerTrim = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.05, 10, 64), this.goldMat);
    innerTrim.rotation.x = Math.PI / 2;
    innerTrim.position.y = 0.015;
    this.group.add(innerTrim);

    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x16121c, roughness: 0.92, metalness: 0.1 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 5.2, 18, 24), cliffMat);
    base.position.y = -9.9;
    this.group.add(base);

    this.sigilMat = createSigilFloorMaterial(palette.sigilColor);
    const sigilPlane = new THREE.Mesh(new THREE.PlaneGeometry(18.6, 18.6), this.sigilMat);
    sigilPlane.rotation.x = -Math.PI / 2;
    sigilPlane.position.y = 0.025;
    this.group.add(sigilPlane);
  }

  _buildColonnade() {
    const pillarTex = createStonePillarTexture();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: pillarTex,
      roughness: 0.72,
      metalness: 0.14,
      color: 0xbcb0c8,
    });

    const count = 8;
    const radius = 9.0;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.35;
      if (angle > 0.2 && angle < 1.55) continue;

      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const isBroken = i === 1 || i === 4;
      const height = isBroken ? 5.2 + (i % 2) * 1.4 : 11.4;

      const pGroup = new THREE.Group();
      pGroup.position.set(x, 0, z);
      pGroup.lookAt(0, 0, 0);

      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.45), stoneMat);
      ped.position.y = 0.47;
      ped.castShadow = true;
      ped.receiveShadow = true;
      pGroup.add(ped);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, height, 16), stoneMat);
      shaft.position.y = 0.95 + height / 2;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pGroup.add(shaft);

      const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 24), this.goldMat);
      capBand.rotation.x = Math.PI / 2;
      capBand.position.y = isBroken ? 3.5 : height + 0.8;
      pGroup.add(capBand);

      if (!isBroken) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.65, 1.38), stoneMat);
        cap.position.y = height + 1.15;
        cap.castShadow = true;
        pGroup.add(cap);

        const archCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, height + 1.4, 0),
          new THREE.Vector3(0, height + 5.8, 2.2),
          new THREE.Vector3(0, height + 7.2, 6.2)
        );
        const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 20, 0.24, 8, false), stoneMat);
        arch.castShadow = true;
        pGroup.add(arch);
      } else {
        const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), stoneMat);
        rubble.scale.set(1.1, 0.6, 1.0);
        rubble.position.y = height + 0.95;
        pGroup.add(rubble);
      }

      this.group.add(pGroup);
    }

    const backArch = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.68, 12, 48, Math.PI), stoneMat);
    backArch.position.set(0, 5.2, -11.4);
    backArch.scale.set(1.0, 1.25, 1.0);
    backArch.castShadow = true;
    this.group.add(backArch);

    const archTrim = new THREE.Mesh(new THREE.TorusGeometry(7.55, 0.12, 8, 48, Math.PI), this.goldMat);
    archTrim.position.set(0, 5.2, -10.95);
    archTrim.scale.set(1.0, 1.25, 1.0);
    this.group.add(archTrim);
  }

  _buildRoseWindow(palette) {
    this.roseTex = createRoseWindowTexture(palette);
    this.roseMat = new THREE.MeshBasicMaterial({
      map: this.roseTex,
      transparent: true,
      color: new THREE.Color(1.45, 1.35, 1.25),
    });
    this.roseMesh = new THREE.Mesh(new THREE.CircleGeometry(6.3, 48), this.roseMat);
    this.roseMesh.position.set(0, 8.6, -13.6);
    this.group.add(this.roseMesh);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.34, 12, 48), this.goldMat);
    rim.position.set(0, 8.6, -13.5);
    this.group.add(rim);
  }

  _buildBraziers() {
    const positions = [
      [-5.6, 0, 2.2],
      [5.2, 0, -2.8],
      [-4.9, 0, -5.8],
      [4.5, 0, -6.2],
    ];
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e1924, roughness: 0.45, metalness: 0.8 });
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.2, 0.4) });

    positions.forEach(([x, y, z], idx) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 1.85, 8), ironMat);
      stand.position.y = 0.92;
      stand.castShadow = true;
      g.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.22, 0.36, 12), this.goldMat);
      bowl.position.y = 1.92;
      g.add(bowl);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.82, 8), flameMat);
      flame.position.y = 2.42;
      g.add(flame);

      this.braziers.push({ flame, baseY: 2.42, phase: idx * 1.7 });
      this.group.add(g);
    });
  }

  _buildFloatingMonoliths() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x262030,
      roughness: 0.68,
      metalness: 0.25,
    });
    const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.35, 0.65) });

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 14.5 + (i % 3) * 5.2;
      const y = 2.2 + (i % 4) * 3.1;
      const g = new THREE.Group();
      const h = 2.4 + (i % 3) * 1.9;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.1 + (i % 2) * 0.4, h, 0.8), mat);
      g.add(slab);

      const band = new THREE.Mesh(new THREE.BoxGeometry(1.18 + (i % 2) * 0.4, 0.08, 0.86), runeMat);
      band.position.y = i % 2 === 0 ? 0.3 : -0.4;
      g.add(band);

      g.rotation.set((Math.random() - 0.5) * 0.3, angle, (Math.random() - 0.5) * 0.24);
      this.monoliths.push({
        group: g,
        angle,
        dist,
        baseY: y,
        speed: 0.03 + (i % 3) * 0.015,
        bobPhase: Math.random() * Math.PI * 2,
        runeMat,
      });
      this.group.add(g);
    }
  }

  _buildGodRays(palette) {
    const configs = [
      { pos: [0, 7.6, -9.2], rot: [0.42, 0, 0], topR: 2.2, botR: 5.5, h: 16, op: 0.12 },
      { pos: [-5.4, 7.8, -6.5], rot: [0.35, 0.25, -0.35], topR: 1.1, botR: 3.4, h: 15, op: 0.08 },
      { pos: [5.4, 7.8, -6.0], rot: [0.38, -0.25, 0.32], topR: 1.1, botR: 3.4, h: 15, op: 0.08 },
    ];
    configs.forEach((c) => {
      const mat = createGodRayMaterial(palette.keyLight, c.op);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(c.topR, c.botR, c.h, 24, 1, true), mat);
      mesh.position.set(...c.pos);
      mesh.rotation.set(...c.rot);
      this.godRays.push(mat);
      this.group.add(mesh);
    });
  }

  _buildAmbientParticles(palette) {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = Math.random() * 14 - 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28 - 2;
      speeds[i] = 0.25 + Math.random() * 0.65;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.ashSpeeds = speeds;
    this.ashMat = new THREE.PointsMaterial({
      color: new THREE.Color(palette.ashColor).multiplyScalar(1.4),
      size: 0.14,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ashPoints = new THREE.Points(geo, this.ashMat);
    this.group.add(this.ashPoints);
  }

  applyPalette(palette) {
    this.skyMat.uniforms.uTopColor.value.setHex(palette.skyTop);
    this.skyMat.uniforms.uHorizonColor.value.setHex(palette.skyHorizon);
    this.scene.fog.color.setHex(palette.fog);
    this.hemi.color.setHex(palette.fillSky);
    this.hemi.groundColor.setHex(palette.fillGround);
    this.keyLight.color.setHex(palette.keyLight);
    this.rimLight.color.setHex(palette.rimLight);
    this.sigilMat.uniforms.uColor.value.setHex(palette.sigilColor);
    this.ashMat.color.setHex(palette.ashColor).multiplyScalar(1.4);
    this.godRays.forEach((m) => m.uniforms.uColor.value.setHex(palette.keyLight));
    this.monoliths.forEach((m) => m.runeMat.color.setHex(palette.sigilColor).multiplyScalar(1.6));

    if (this.roseTex) this.roseTex.dispose();
    this.roseTex = createRoseWindowTexture(palette);
    this.roseMat.map = this.roseTex;
    this.roseMat.needsUpdate = true;
  }

  triggerSigilPulse(strength = 1.0, danger = 0.0) {
    this.pulsePos = 0.05;
    this.pulseAmp = strength;
    this.sigilMat.uniforms.uDanger.value = danger;
  }

  setDangerLevel(danger) {
    this.sigilMat.uniforms.uDanger.value = danger;
  }

  update(dt, elapsed) {
    this.skyMat.uniforms.uTime.value = elapsed;
    this.sigilMat.uniforms.uTime.value = elapsed;
    this.godRays.forEach((m) => (m.uniforms.uTime.value = elapsed));

    if (this.pulseAmp > 0.005) {
      this.pulsePos += dt * 1.45;
      this.pulseAmp *= Math.exp(-3.1 * dt);
      this.sigilMat.uniforms.uPulsePos.value = this.pulsePos;
      this.sigilMat.uniforms.uPulseAmp.value = this.pulseAmp;
    } else {
      this.sigilMat.uniforms.uPulseAmp.value = 0;
    }

    this.sigilMat.uniforms.uDanger.value *= Math.exp(-1.5 * dt);
    this.roseMesh.rotation.z = elapsed * 0.035;

    this.braziers.forEach((b) => {
      const f = 1 + Math.sin(elapsed * 11 + b.phase) * 0.16 + Math.cos(elapsed * 17 + b.phase) * 0.08;
      b.flame.scale.set(0.95 + f * 0.08, f, 0.95 + f * 0.08);
      b.flame.position.y = b.baseY + (f - 1) * 0.25;
    });
    this.brazierLight.intensity = 22 + Math.sin(elapsed * 8.5) * 4;

    this.monoliths.forEach((m) => {
      const a = m.angle + elapsed * m.speed;
      m.group.position.set(
        Math.cos(a) * m.dist,
        m.baseY + Math.sin(elapsed * 0.9 + m.bobPhase) * 0.65,
        Math.sin(a) * m.dist - 2.0
      );
      m.group.rotation.y = a + Math.PI * 0.5;
    });

    const posAttr = this.ashPoints.geometry.getAttribute('position');
    const arr = posAttr.array;
    for (let i = 0; i < this.ashSpeeds.length; i++) {
      arr[i * 3 + 1] += this.ashSpeeds[i] * dt * (i % 3 === 0 ? -0.9 : 0.75);
      arr[i * 3] += Math.sin(elapsed * 0.7 + i) * dt * 0.22;
      if (arr[i * 3 + 1] > 14) arr[i * 3 + 1] = -0.3;
      if (arr[i * 3 + 1] < -0.5) arr[i * 3 + 1] = 13.5;
    }
    posAttr.needsUpdate = true;
  }
}
