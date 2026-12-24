import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export function createMarbleTextures() {
  const size = 512;
  const colorC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);

  const cCtx = colorC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const warp = fbm(nx * 6, ny * 6, 4);
      const vein = Math.abs(Math.sin((nx * 5.0 + ny * 3.0 + warp * 2.8) * Math.PI));
      const goldVein = Math.pow(Math.max(0, 1 - vein * 7.5), 2.5);
      const darkBase = fbm(nx * 12 + 4, ny * 12 + 9, 3);

      // Checkered dark obsidian-ivory cathedral marble tile seams
      const gx = (nx * 4) % 1;
      const gy = (ny * 4) % 1;
      const tileId = (Math.floor(nx * 4) + Math.floor(ny * 4)) & 1;
      const seam = gx < 0.018 || gx > 0.982 || gy < 0.018 || gy > 0.982 ? 1 : 0;

      const idx = (y * size + x) * 4;
      let r = tileId ? 30 + darkBase * 24 : 58 + darkBase * 34;
      let g = tileId ? 26 + darkBase * 20 : 50 + darkBase * 28;
      let b = tileId ? 38 + darkBase * 26 : 60 + darkBase * 30;

      // Subtle gilded veins
      r = r * (1 - goldVein * 0.85) + 225 * goldVein;
      g = g * (1 - goldVein * 0.85) + 175 * goldVein;
      b = b * (1 - goldVein * 0.85) + 78 * goldVein;

      if (seam) {
        r = 160;
        g = 122;
        b = 52;
      }

      cImg.data[idx] = Math.min(255, r);
      cImg.data[idx + 1] = Math.min(255, g);
      cImg.data[idx + 2] = Math.min(255, b);
      cImg.data[idx + 3] = 255;

      const rough = seam ? 75 : goldVein > 0.2 ? 60 : tileId ? 72 + darkBase * 45 : 95 + darkBase * 50;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rough);
      rImg.data[idx + 3] = 255;

      const bump = seam ? 40 : 140 + goldVein * 80 + darkBase * 35;
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = Math.min(255, bump);
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, roughnessMap, bumpMap };
}

export function createStonePillarTexture() {
  const w = 256;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d2834';
  ctx.fillRect(0, 0, w, h);

  // Fluted vertical carving channels
  for (let i = 0; i < 12; i++) {
    const x = (i / 12) * w;
    const g = ctx.createLinearGradient(x, 0, x + w / 12, 0);
    g.addColorStop(0, '#14111a');
    g.addColorStop(0.28, '#413a4b');
    g.addColorStop(0.55, '#52495b');
    g.addColorStop(0.85, '#221d2a');
    g.addColorStop(1, '#120f17');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w / 12 + 1, h);
  }

  // Gold horizontal inlay bands
  ctx.fillStyle = 'rgba(222, 174, 72, 0.45)';
  [0.12, 0.5, 0.88].forEach((r) => ctx.fillRect(0, h * r, w, 6));

  // Weathering specks
  for (let i = 0; i < 1800; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,210,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(px, py, 2 + Math.random() * 3, 2 + Math.random() * 6);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoseWindowTexture(palette) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, cx - 8);
  bg.addColorStop(0, palette.roseCore);
  bg.addColorStop(0.32, palette.roseColor);
  bg.addColorStop(0.75, palette.roseEdge);
  bg.addColorStop(1, '#0c0810');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 8, 0, Math.PI * 2);
  ctx.fill();

  // Gothic tracery petals
  const petals = 12;
  ctx.strokeStyle = '#120d16';
  ctx.lineWidth = 10;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.quadraticCurveTo(140, 42, 224, 0);
    ctx.quadraticCurveTo(140, -42, 40, 0);
    ctx.stroke();

    // Inner bright stained pane diamond
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,210,0.4)' : 'rgba(255,100,130,0.22)';
    ctx.beginPath();
    ctx.arc(165, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Concentric iron lead rings
  [48, 108, 198, 244].forEach((r, idx) => {
    ctx.strokeStyle = idx === 3 ? '#1a141f' : '#241a29';
    ctx.lineWidth = idx === 3 ? 16 : 9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Glowing center sun-cross
  ctx.fillStyle = palette.roseCore;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture(innerColor = '#ffffff', outerColor = 'rgba(255,210,120,0)') {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.28, 'rgba(255,240,190,0.75)');
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrackTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);

  for (let i = 0; i < 11; i++) {
    const baseAngle = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    let r = 0;
    let a = baseAngle;
    while (r < 230) {
      r += 22 + Math.random() * 26;
      a += (Math.random() - 0.5) * 0.28;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = 'rgba(255, 198, 92, 0.95)';
    ctx.lineWidth = 4 + Math.random() * 4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 224, 1)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 75);
  grad.addColorStop(0, 'rgba(255, 240, 180, 0.9)');
  grad.addColorStop(0.5, 'rgba(235, 110, 62, 0.45)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 75, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
