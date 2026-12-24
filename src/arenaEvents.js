import * as THREE from 'three';

/**
 * Interactive 3D Arena Sigils & Boss Gimmick Props:
 * - Eclipse Feathers (Seraiah): empower boss +15% dmg each until shattered
 * - Void Curse Sigils (Malakor): inflict Ash Curse until shattered
 * - Golden Hymn Crystals (Random arena event): bonus +1 AP +25% Res when clicked
 * Players can click them directly in 3D space (raycasted during playerTurn) OR shatter them with AoE/Lyra!
 */
export class ArenaEventManager {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.items = []; // { id, kind, mesh, hitMesh, hp, angle, radius, height, phase, createdTurn }
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._nextId = 1;
    this._hoveredId = null;
  }

  clearAll() {
    this.items.forEach((it) => this._disposeItem(it));
    this.items = [];
    this._hoveredId = null;
  }

  _disposeItem(it) {
    this.group.remove(it.mesh);
    it.mesh.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose();
        if (o.material && !Array.isArray(o.material)) o.material.dispose();
      }
    });
  }

  spawn(kind, count = 1, currentTurn = 1) {
    const existingOfKind = this.items.filter((i) => i.kind === kind).length;
    const maxOfKind = kind === 'hymn' ? 1 : 3;
    const toAdd = Math.min(count, maxOfKind - existingOfKind);
    const spawned = [];

    for (let i = 0; i < toAdd; i++) {
      const id = this._nextId++;
      const holder = new THREE.Group();
      const angleBase =
        kind === 'hymn'
          ? (Math.random() > 0.5 ? 1 : -1) * (0.72 + Math.random() * 0.45)
          : -Math.PI * 0.5 + (existingOfKind + i - 1) * 0.95;
      const radius = kind === 'hymn' ? 3.2 : 2.95;
      const height = kind === 'hymn' ? 2.55 : kind === 'feather' ? 3.15 : 2.35;

      const color = kind === 'feather' ? 0xff4264 : kind === 'curse' ? 0xb47dff : 0xffe485;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.45,
        roughness: 0.16,
        metalness: 0.65,
      });

      let core;
      if (kind === 'feather') {
        core = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 4), mat);
        core.scale.set(1, 1, 0.35);
      } else if (kind === 'curse') {
        core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat);
      } else {
        core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), mat);
      }
      holder.add(core);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.032, 8, 28),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      holder.add(halo);

      // Generous invisible pick hitbox so clicking feels snappy and fair!
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.sigilId = id;
      holder.add(hitMesh);

      const centerZ = kind === 'hymn' ? 0.6 : -2.6;
      holder.position.set(Math.sin(angleBase) * radius, height, centerZ + Math.cos(angleBase) * (radius * 0.55));
      this.group.add(holder);

      const item = {
        id,
        kind,
        mesh: holder,
        core,
        halo,
        hitMesh,
        centerZ,
        angle: angleBase,
        radius,
        height,
        phase: Math.random() * Math.PI * 2,
        createdTurn: currentTurn,
      };
      this.items.push(item);
      spawned.push(item);
    }
    return spawned;
  }

  countByKind(kind) {
    return this.items.filter((i) => i.kind === kind).length;
  }

  getAll() {
    return [...this.items];
  }

  getWorldPositionById(id) {
    const it = this.items.find((x) => x.id === id);
    return it ? it.mesh.position.clone() : null;
  }

  removeById(id) {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const [removed] = this.items.splice(idx, 1);
    const info = { id: removed.id, kind: removed.kind, pos: removed.mesh.position.clone() };
    this._disposeItem(removed);
    if (this._hoveredId === id) this._hoveredId = null;
    return info;
  }

  removeFirst(predicate = () => true) {
    const it = this.items.find(predicate);
    return it ? this.removeById(it.id) : null;
  }

  removeAll(predicate = () => true) {
    const targets = this.items.filter(predicate);
    return targets.map((t) => this.removeById(t.id)).filter(Boolean);
  }

  pickAtClientXY(clientX, clientY, width, height) {
    if (this.items.length === 0) return null;
    this._ndc.x = (clientX / width) * 2 - 1;
    this._ndc.y = -(clientY / height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hitMeshes = this.items.map((it) => it.hitMesh);
    const hits = this._raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.sigilId;
    return this.items.find((it) => it.id === id) || null;
  }

  setHovered(id) {
    this._hoveredId = id;
  }

  update(dt, elapsed) {
    this.items.forEach((it) => {
      it.phase += dt;
      const orbSpeed = it.kind === 'hymn' ? 0.55 : 0.72;
      it.angle += dt * orbSpeed * (it.kind === 'curse' ? -0.8 : 1);
      it.mesh.position.set(
        Math.sin(it.angle) * it.radius,
        it.height + Math.sin(elapsed * 2.8 + it.phase) * 0.24,
        it.centerZ + Math.cos(it.angle) * (it.radius * 0.48)
      );
      it.core.rotation.y += dt * (it.kind === 'feather' ? 1.4 : 2.1);
      it.core.rotation.z = Math.sin(elapsed * 3 + it.phase) * 0.25;
      it.halo.rotation.x = Math.sin(elapsed * 1.8 + it.phase) * 0.6;
      it.halo.rotation.y = elapsed * 2.2;
      const hovered = this._hoveredId === it.id;
      const targetScale = hovered ? 1.32 : 1.0 + Math.sin(elapsed * 4.5 + it.phase) * 0.06;
      it.mesh.scale.setScalar(it.mesh.scale.x + (targetScale - it.mesh.scale.x) * Math.min(1, dt * 12));
    });
  }
}
