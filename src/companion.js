import * as THREE from 'three';

/**
 * LYRA — Aurelia's floating Choir Wisp spirit companion!
 * Orbits beside Aurelia, flares brighter as Spirit Sync charges to 100%,
 * and swoops forward to unleash synchronized Duo Bursts & shatter sigils.
 */
export function buildCompanion() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xeafff6,
    emissive: 0x62f0d0,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.25,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe490,
    emissive: 0xa67420,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.9,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), coreMat);
  body.add(core);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 8, 28), goldMat);
  body.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.018, 8, 28), coreMat);
  ringB.rotation.x = Math.PI * 0.45;
  body.add(ringB);

  // Two tiny floating wing-shards
  const wingGeo = new THREE.ConeGeometry(0.08, 0.46, 4);
  const wingL = new THREE.Mesh(wingGeo, goldMat);
  wingL.position.set(-0.42, 0.08, 0.04);
  wingL.rotation.z = Math.PI * 0.36;
  body.add(wingL);

  const wingR = new THREE.Mesh(wingGeo, goldMat);
  wingR.position.set(0.42, 0.08, 0.04);
  wingR.rotation.z = -Math.PI * 0.36;
  body.add(wingR);

  // Subtle glow aura sphere
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x7ef2d4,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aura = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), auraMat);
  body.add(aura);

  const homePos = new THREE.Vector3(-1.35, 2.35, 2.55);
  root.position.copy(homePos);

  let animOverride = false;

  return {
    root,
    body,
    homePos,
    setOverride(flag) {
      animOverride = flag;
    },
    resetPose() {
      animOverride = false;
      root.position.copy(homePos);
      body.scale.setScalar(1);
    },
    updateIdle(dt, elapsed, syncRatio) {
      ringA.rotation.z = elapsed * (1.2 + syncRatio * 2.2);
      ringA.rotation.x = Math.sin(elapsed * 1.1) * 0.5;
      ringB.rotation.y = -elapsed * (1.5 + syncRatio * 2.6);
      wingL.rotation.z = Math.PI * 0.34 + Math.sin(elapsed * 5.2) * 0.18;
      wingR.rotation.z = -Math.PI * 0.34 - Math.sin(elapsed * 5.2) * 0.18;

      const ready = syncRatio >= 1.0;
      coreMat.emissiveIntensity = ready ? 2.4 + Math.sin(elapsed * 8) * 0.65 : 1.0 + syncRatio * 1.1;
      auraMat.opacity = ready ? 0.34 + Math.sin(elapsed * 6) * 0.1 : 0.12 + syncRatio * 0.12;
      core.scale.setScalar(ready ? 1.18 + Math.sin(elapsed * 7) * 0.12 : 1.0);

      if (!animOverride) {
        const targetX = homePos.x + Math.sin(elapsed * 1.35) * 0.18;
        const targetY = homePos.y + Math.sin(elapsed * 2.2) * 0.16;
        const targetZ = homePos.z + Math.cos(elapsed * 1.05) * 0.14;
        root.position.x += (targetX - root.position.x) * Math.min(1, dt * 6);
        root.position.y += (targetY - root.position.y) * Math.min(1, dt * 6);
        root.position.z += (targetZ - root.position.z) * Math.min(1, dt * 6);
      }
    },
  };
}
