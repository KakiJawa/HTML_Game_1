import * as THREE from 'three';

function collectMeshes(root) {
  const list = [];
  root.traverse((o) => {
    if (o.isMesh && o.material && !Array.isArray(o.material)) {
      list.push({ mesh: o, baseEmissive: o.material.emissive ? o.material.emissive.clone() : null, baseEI: o.material.emissiveIntensity ?? 0 });
    }
  });
  return list;
}

/**
 * Helper to apply hit flash / break crack glow safely onto a character's materials.
 */
function createFlashController(root) {
  const items = collectMeshes(root);
  let flashAmt = 0;
  let flashColor = new THREE.Color(0xffffff);
  return {
    flash(hex = 0xffffff, amount = 1.0) {
      flashColor.setHex(hex);
      flashAmt = amount;
    },
    update(dt) {
      if (flashAmt > 0.005) {
        flashAmt = Math.max(0, flashAmt - dt * 5.2);
        items.forEach(({ mesh, baseEmissive, baseEI }) => {
          if (!mesh.material.emissive || !baseEmissive) return;
          mesh.material.emissive.copy(baseEmissive).lerp(flashColor, flashAmt);
          mesh.material.emissiveIntensity = baseEI + flashAmt * 1.9;
        });
      } else if (flashAmt > 0) {
        flashAmt = 0;
        items.forEach(({ mesh, baseEmissive, baseEI }) => {
          if (!mesh.material.emissive || !baseEmissive) return;
          mesh.material.emissive.copy(baseEmissive);
          mesh.material.emissiveIntensity = baseEI;
        });
      }
    },
  };
}

/**
 * Builds AURELIA — The Gilded Duelist (Player Hero).
 * Positioned at home (0, 0, 2.8) facing toward the boss at (0, 0, -2.8).
 */
export function buildHero() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.48, metalness: 0.12 });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1a1524, roughness: 0.36, metalness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8b954,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x452b05,
    emissiveIntensity: 0.4,
  });
  const crimsonCloth = new THREE.MeshStandardMaterial({
    color: 0xa61938,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d8,
    roughness: 0.14,
    metalness: 0.96,
    emissive: 0xffc85a,
    emissiveIntensity: 0.75,
  });

  // Boots & Legs
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.92, 10), obsidianMat);
  leftLeg.position.set(-0.2, 0.46, 0);
  leftLeg.castShadow = true;
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.92, 10), obsidianMat);
  rightLeg.position.set(0.2, 0.46, 0);
  rightLeg.castShadow = true;
  bodyPivot.add(rightLeg);

  // Coat skirt tails
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 0.85, 10, 1, true, Math.PI * 0.15, Math.PI * 1.7), obsidianMat);
  skirt.position.set(0, 0.72, 0.02);
  skirt.castShadow = true;
  bodyPivot.add(skirt);

  // Upper Torso & Corset Plate
  const torso = new THREE.Group();
  torso.position.set(0, 1.05, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.78, 12), ivoryMat);
  chest.position.y = 0.32;
  chest.castShadow = true;
  torso.add(chest);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.4), goldMat);
  sash.position.y = 0.02;
  torso.add(sash);

  // Sculpted shoulder pauldrons
  [-0.36, 0.36].forEach((sx) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), goldMat);
    p.position.set(sx, 0.62, 0);
    p.scale.set(1.15, 0.9, 1.05);
    p.castShadow = true;
    torso.add(p);
  });

  // Head & Gilded Halo Crown
  const head = new THREE.Group();
  head.position.set(0, 0.94, 0);
  torso.add(head);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), ivoryMat);
  helm.castShadow = true;
  head.add(helm);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.18), goldMat);
  visor.position.set(0, 0.01, -0.14);
  head.add(visor);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.026, 8, 36), bladeMat);
  halo.position.set(0, 0.22, 0.16);
  head.add(halo);

  // Crown spikes
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22 - Math.abs(i) * 0.03, 5), goldMat);
    spike.position.set(i * 0.09, 0.23, -0.02);
    spike.rotation.z = -i * 0.22;
    head.add(spike);
  }

  // Flowing multi-segment Crimson Cape
  const capeSegments = [];
  let parentCape = torso;
  for (let i = 0; i < 4; i++) {
    const segPivot = new THREE.Group();
    segPivot.position.set(0, i === 0 ? 0.66 : -0.34, i === 0 ? 0.2 : 0.03);
    const w = 0.56 + i * 0.14;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.38, 0.03), i === 3 ? goldMat : crimsonCloth);
    panel.position.y = -0.19;
    panel.castShadow = true;
    segPivot.add(panel);
    parentCape.add(segPivot);
    capeSegments.push(segPivot);
    parentCape = segPivot;
  }

  // Right Arm + Ornate Rapier-Greatsword
  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 0.58, 0);
  torso.add(rightArm);

  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 8), obsidianMat);
  rUpper.position.set(0, -0.26, 0);
  rUpper.castShadow = true;
  rightArm.add(rUpper);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.52, -0.08);
  swordPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(swordPivot);

  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16), goldMat);
  guard.rotation.y = Math.PI / 2;
  swordPivot.add(guard);

  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.07), goldMat);
  swordPivot.add(cross);

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.068, 2.05, 4), bladeMat);
  blade.scale.set(1.0, 1.0, 0.28);
  blade.position.y = 1.04;
  blade.castShadow = true;
  swordPivot.add(blade);

  const swordTipAnchor = new THREE.Object3D();
  swordTipAnchor.position.set(0, 2.02, 0);
  swordPivot.add(swordTipAnchor);

  // Left Arm + Astrolabe Buckler Gauntlet
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 0.58, 0);
  torso.add(leftArm);

  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 8), obsidianMat);
  lUpper.position.set(0, -0.26, 0);
  lUpper.castShadow = true;
  leftArm.add(lUpper);

  const buckler = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 8, 24), goldMat);
  buckler.position.set(-0.1, -0.45, -0.14);
  leftArm.add(buckler);

  const bucklerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), bladeMat);
  bucklerCore.position.copy(buckler.position);
  leftArm.add(bucklerCore);

  // Sanctuary Aegis dome (visible when shielded!)
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.42, 1),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 1.5, 1.15),
      wireframe: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldDome.position.y = 1.25;
  root.add(shieldDome);

  const homePos = new THREE.Vector3(0, 0, 2.85);
  root.position.copy(homePos);

  const flashCtrl = createFlashController(bodyPivot);

  return {
    root,
    bodyPivot,
    torso,
    head,
    halo,
    rightArm,
    leftArm,
    swordPivot,
    swordTipAnchor,
    buckler,
    shieldDome,
    capeSegments,
    homePos,
    bladeMat,
    flash: (hex, amt) => flashCtrl.flash(hex, amt),
    resetPose() {
      root.position.copy(homePos);
      root.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.scale.set(1, 1, 1);
      torso.rotation.set(0, 0, 0);
      rightArm.rotation.set(-0.22, -0.18, -0.12);
      leftArm.rotation.set(-0.35, 0.25, 0.2);
      swordPivot.rotation.set(Math.PI * 0.42, 0, 0);
    },
    updateIdle(dt, elapsed, hasShield, resonanceRatio) {
      flashCtrl.update(dt);
      torso.position.y = 1.05 + Math.sin(elapsed * 2.4) * 0.04;
      halo.rotation.z = elapsed * (0.6 + resonanceRatio * 1.6);
      bladeMat.emissiveIntensity = 0.65 + resonanceRatio * 1.65;
      buckler.rotation.z = -elapsed * 1.1;

      capeSegments.forEach((seg, idx) => {
        seg.rotation.x = 0.16 + Math.sin(elapsed * 3.1 - idx * 0.7) * (0.09 + idx * 0.04);
      });

      const targetOp = hasShield ? 0.36 + Math.sin(elapsed * 4) * 0.08 : 0.0;
      shieldDome.material.opacity += (targetOp - shieldDome.material.opacity) * Math.min(1, dt * 6);
      shieldDome.rotation.y += dt * 0.55;
      shieldDome.rotation.x = Math.sin(elapsed * 0.8) * 0.18;
    },
  };
}

/**
 * Builds one of the 3 distinct towering gothic bosses:
 *   1. 'vaelor'  — The Sunken Prelate (marble & gilt censer knight)
 *   2. 'seraiah' — Eclipse Seraph (6-winged crimson-gold valkyrie)
 *   3. 'malakor' — Sovereign of Ash (colossal floating cathedral monarch + 4 obelisks)
 */
export function buildBoss(bossId) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const homePos = new THREE.Vector3(0, 0, -2.95);
  root.position.copy(homePos);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b550,
    roughness: 0.24,
    metalness: 0.9,
    emissive: 0x3a2406,
    emissiveIntensity: 0.4,
  });

  const parts = { wings: [], obelisks: [], floaters: [] };
  let rightArm = new THREE.Group();
  let leftArm = new THREE.Group();
  let weaponTipAnchor = new THREE.Object3D();
  let torso = new THREE.Group();
  let halo = new THREE.Mesh();
  let coreMat = null;

  if (bossId === 'vaelor') {
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xcdc1ba, roughness: 0.5, metalness: 0.18 });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x2a1420, roughness: 0.72, metalness: 0.1 });
    coreMat = new THREE.MeshStandardMaterial({
      color: 0xff6b57,
      emissive: 0xff3b3b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Armored towering robe base
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.38, 2.25, 14), robeMat);
    robe.position.y = 1.12;
    robe.castShadow = true;
    bodyPivot.add(robe);

    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.15, 1.25), goldMat);
    stole.position.y = 1.1;
    bodyPivot.add(stole);

    torso.position.set(0, 2.25, 0);
    bodyPivot.add(torso);

    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 1.55, 12), marbleMat);
    cuirass.position.y = 0.65;
    cuirass.castShadow = true;
    torso.add(cuirass);

    // Towering gothic shield-pauldrons
    [-1.12, 1.12].forEach((sx) => {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 0.95, 6), goldMat);
      sp.position.set(sx, 1.15, 0);
      sp.rotation.z = sx > 0 ? -0.35 : 0.35;
      sp.castShadow = true;
      torso.add(sp);
    });

    // Mitre helm
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.35, 6), marbleMat);
    head.position.set(0, 2.02, 0);
    head.castShadow = true;
    torso.add(head);

    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.36), goldMat);
    mask.position.set(0, 1.58, 0.25);
    torso.add(mask);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), coreMat);
    eye.position.set(0, 1.62, 0.44);
    torso.add(eye);

    // Floating rosary halo shards
    halo = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.055, 10, 36), goldMat);
    halo.position.set(0, 2.0, -0.5);
    torso.add(halo);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), coreMat);
      bead.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0);
      halo.add(bead);
    }

    // Arms & giant Censer-Halberd
    rightArm.position.set(1.05, 1.15, 0);
    torso.add(rightArm);
    const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 1.3, 8), marbleMat);
    rMesh.position.y = -0.58;
    rMesh.castShadow = true;
    rightArm.add(rMesh);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), goldMat);
    shaft.position.set(0, -1.0, 1.15);
    shaft.rotation.x = Math.PI * 0.46;
    rightArm.add(shaft);

    const axeHead = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), coreMat);
    axeHead.scale.set(0.32, 1.0, 1.25);
    axeHead.position.set(0, -0.9, 3.05);
    axeHead.rotation.x = Math.PI * 0.48;
    rightArm.add(axeHead);

    weaponTipAnchor.position.set(0, -0.9, 3.4);
    rightArm.add(weaponTipAnchor);

    leftArm.position.set(-1.05, 1.15, 0);
    torso.add(leftArm);
    const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 1.3, 8), marbleMat);
    lMesh.position.y = -0.58;
    lMesh.castShadow = true;
    leftArm.add(lMesh);
  } else if (bossId === 'seraiah') {
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x1e111b, roughness: 0.3, metalness: 0.72 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf4e3e8, roughness: 0.4, metalness: 0.15 });
    coreMat = new THREE.MeshStandardMaterial({
      color: 0xff3b62,
      emissive: 0xff1f52,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });

    torso.position.set(0, 2.55, 0);
    bodyPivot.add(torso);

    const dress = new THREE.Mesh(new THREE.ConeGeometry(1.12, 2.35, 12, 1, true), obsMat);
    dress.position.y = -0.95;
    dress.castShadow = true;
    torso.add(dress);

    const bust = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.42, 1.38, 12), ivoryMat);
    bust.position.y = 0.52;
    bust.castShadow = true;
    torso.add(bust);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 14), ivoryMat);
    head.position.set(0, 1.55, 0);
    head.castShadow = true;
    torso.add(head);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 24), coreMat);
    crown.rotation.x = Math.PI * 0.42;
    crown.position.set(0, 1.92, 0);
    torso.add(crown);

    // 6 Articulated Razor-Feather Gilt Wings
    for (let side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const wPivot = new THREE.Group();
        wPivot.position.set(side * 0.48, 0.95 - tier * 0.34, -0.35);
        const bladeLen = 2.9 - tier * 0.45;
        const wingBlade = new THREE.Mesh(new THREE.ConeGeometry(0.28, bladeLen, 4), tier === 1 ? coreMat : goldMat);
        wingBlade.scale.set(1.0, 1.0, 0.18);
        wingBlade.rotation.z = side * -(1.15 - tier * 0.25);
        wingBlade.position.set(side * bladeLen * 0.44, 0.42 - tier * 0.18, 0);
        wingBlade.castShadow = true;
        wPivot.add(wingBlade);
        torso.add(wPivot);
        parts.wings.push({ pivot: wPivot, side, tier });
      }
    }

    halo = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.075, 10, 48), goldMat);
    halo.position.set(0, 0.95, -0.82);
    torso.add(halo);

    // Twin Molten Spear-Glaives
    rightArm.position.set(0.82, 0.95, 0);
    torso.add(rightArm);
    leftArm.position.set(-0.82, 0.95, 0);
    torso.add(leftArm);

    [rightArm, leftArm].forEach((arm, idx) => {
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 3.6, 5), coreMat);
      spear.rotation.x = Math.PI * 0.48;
      spear.position.set(0, -0.35, 1.35);
      spear.castShadow = true;
      arm.add(spear);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 16), goldMat);
      collar.position.set(0, -0.35, 0.2);
      arm.add(collar);
      if (idx === 0) {
        weaponTipAnchor.position.set(0, -0.35, 3.05);
        arm.add(weaponTipAnchor);
      }
    });
  } else {
    // MALAKOR, Sovereign of Ash
    const monarchMat = new THREE.MeshStandardMaterial({ color: 0x161221, roughness: 0.34, metalness: 0.78 });
    const alabasterMat = new THREE.MeshStandardMaterial({ color: 0xede6dc, roughness: 0.38, metalness: 0.25 });
    coreMat = new THREE.MeshStandardMaterial({
      color: 0xffdf7a,
      emissive: 0xa474ff,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });

    torso.position.set(0, 2.75, 0);
    bodyPivot.add(torso);

    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.72, 2.85, 8, 1, true), monarchMat);
    mantle.position.y = -0.82;
    mantle.castShadow = true;
    torso.add(mantle);

    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(1.08, 1), alabasterMat);
    chest.scale.set(1.05, 1.25, 0.78);
    chest.position.y = 0.58;
    chest.castShadow = true;
    torso.add(chest);

    const heartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
    heartCore.position.set(0, 0.68, 0.72);
    torso.add(heartCore);

    // Fractured Golden Cathedral Crown + Void Head
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), monarchMat);
    head.position.set(0, 1.92, 0);
    torso.add(head);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.78 + (i % 2) * 0.28, 4), goldMat);
      shard.position.set(Math.cos(a) * 0.64, 2.22, Math.sin(a) * 0.64);
      shard.rotation.z = -Math.cos(a) * 0.22;
      shard.rotation.x = Math.sin(a) * 0.22;
      torso.add(shard);
    }

    halo = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.08, 10, 48), goldMat);
    halo.position.set(0, 1.35, -0.75);
    torso.add(halo);

    // 4 Orbiting Monolith Obelisks
    for (let i = 0; i < 4; i++) {
      const ob = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.1, 4), monarchMat);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.54), coreMat);
      band.position.y = -0.15;
      ob.add(band);
      ob.castShadow = true;
      torso.add(ob);
      parts.obelisks.push({ mesh: ob, angle: (i / 4) * Math.PI * 2 });
    }

    // Colossal Runic Greatsword
    rightArm.position.set(1.38, 0.98, 0);
    torso.add(rightArm);
    leftArm.position.set(-1.38, 0.98, 0);
    torso.add(leftArm);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.9, 0.09), alabasterMat);
    blade.position.set(0, -0.6, 2.05);
    blade.rotation.x = Math.PI * 0.44;
    blade.castShadow = true;
    rightArm.add(blade);

    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.3, 0.13), coreMat);
    fuller.position.copy(blade.position);
    fuller.rotation.copy(blade.rotation);
    rightArm.add(fuller);

    weaponTipAnchor.position.set(0, -0.9, 4.15);
    rightArm.add(weaponTipAnchor);
  }

  const flashCtrl = createFlashController(bodyPivot);
  let phaseEnraged = false;

  return {
    id: bossId,
    root,
    bodyPivot,
    torso,
    halo,
    rightArm,
    leftArm,
    weaponTipAnchor,
    coreMat,
    parts,
    homePos,
    flash: (hex, amt) => flashCtrl.flash(hex, amt),
    setPhase2() {
      phaseEnraged = true;
      if (coreMat) {
        coreMat.emissiveIntensity = 3.2;
      }
      flashCtrl.flash(0xff5577, 1.0);
    },
    resetPose() {
      root.position.copy(homePos);
      root.rotation.set(0, 0, 0);
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.scale.set(1, 1, 1);
      torso.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0);
    },
    updateIdle(dt, elapsed, isBroken, animateHeight = true) {
      flashCtrl.update(dt);
      const bobSpeed = isBroken ? 1.0 : phaseEnraged ? 3.2 : 1.85;
      const hover = bossId === 'vaelor' ? 0 : bossId === 'seraiah' ? 0.55 : 0.72;
      if (animateHeight) {
        if (!isBroken) {
          bodyPivot.position.y = hover + Math.sin(elapsed * bobSpeed) * (bossId === 'vaelor' ? 0.06 : 0.24);
        } else {
          bodyPivot.position.y = -0.35 + Math.sin(elapsed * 8) * 0.02;
          torso.rotation.x = 0.34;
        }
      }

      halo.rotation.z = elapsed * (phaseEnraged ? 1.45 : 0.45);
      parts.wings.forEach(({ pivot, side, tier }) => {
        pivot.rotation.y = side * (0.28 + Math.sin(elapsed * (phaseEnraged ? 5.2 : 2.6) - tier * 0.5) * 0.24);
      });
      parts.obelisks.forEach(({ mesh, angle }, i) => {
        const a = angle + elapsed * (phaseEnraged ? 1.8 : 0.75);
        mesh.position.set(Math.cos(a) * 2.55, 0.5 + Math.sin(elapsed * 2.2 + i) * 0.45, Math.sin(a) * 1.45 - 0.5);
        mesh.rotation.y = -a;
      });
    },
  };
}
