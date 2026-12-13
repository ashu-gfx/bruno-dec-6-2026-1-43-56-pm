import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vertical ribbed fisherman knit texture + bump map
 */
export function getRibKnitTextures(baseHex: string, maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const key = `rib-${baseHex}`;
  const bumpKey = 'rib-bump';
  if (textureCache.has(key) && textureCache.has(bumpKey)) {
    return {
      map: textureCache.get(key)!,
      bumpMap: textureCache.get(bumpKey)!,
    };
  }

  const size = 256;
  const [cColor, ctxC] = createCanvas(size, size);
  const [cBump, ctxB] = createCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const dark = base.clone().multiplyScalar(0.76);
  const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.14);

  const ribs = 32;
  const ribW = size / ribs;

  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctxC.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, `#${dark.getHexString()}`);
    grad.addColorStop(0.35, `#${base.getHexString()}`);
    grad.addColorStop(0.55, `#${light.getHexString()}`);
    grad.addColorStop(0.85, `#${base.getHexString()}`);
    grad.addColorStop(1, `#${dark.getHexString()}`);
    ctxC.fillStyle = grad;
    ctxC.fillRect(x, 0, ribW + 0.5, size);

    const bGrad = ctxB.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#222222');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1, '#222222');
    ctxB.fillStyle = bGrad;
    ctxB.fillRect(x, 0, ribW + 0.5, size);
  }

  // Subtle knit stitch V-chevrons
  ctxC.strokeStyle = 'rgba(255,255,255,0.08)';
  ctxC.lineWidth = 1;
  ctxB.strokeStyle = 'rgba(0,0,0,0.22)';
  ctxB.lineWidth = 1;
  for (let y = 0; y < size; y += 8) {
    for (let i = 0; i < ribs; i++) {
      const cx = i * ribW + ribW * 0.5;
      ctxC.beginPath();
      ctxC.moveTo(cx - ribW * 0.35, y);
      ctxC.lineTo(cx, y + 4);
      ctxC.lineTo(cx + ribW * 0.35, y);
      ctxC.stroke();

      ctxB.beginPath();
      ctxB.moveTo(cx - ribW * 0.35, y);
      ctxB.lineTo(cx, y + 4);
      ctxB.lineTo(cx + ribW * 0.35, y);
      ctxB.stroke();
    }
  }

  const map = configureTexture(cColor, 2.5, 2.5, true);
  const bumpMap = configureTexture(cBump, 2.5, 2.5, false);
  map.anisotropy = maxAnisotropy;
  bumpMap.anisotropy = maxAnisotropy;

  textureCache.set(key, map);
  textureCache.set(bumpKey, bumpMap);
  return { map, bumpMap };
}

/**
 * Diagonal denim / cotton twill texture + bump map
 */
export function getDenimTextures(baseHex: string, maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const key = `denim-${baseHex}`;
  const bumpKey = 'denim-bump';
  if (textureCache.has(key) && textureCache.has(bumpKey)) {
    return {
      map: textureCache.get(key)!,
      bumpMap: textureCache.get(bumpKey)!,
    };
  }

  const size = 256;
  const [cColor, ctxC] = createCanvas(size, size);
  const [cBump, ctxB] = createCanvas(size, size);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, size, size);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  const base = new THREE.Color(baseHex);
  const isLight = base.r * 0.3 + base.g * 0.59 + base.b * 0.11 > 0.55;

  // Subtle diagonal twill weave lines
  ctxC.strokeStyle = isLight ? 'rgba(130, 118, 98, 0.12)' : 'rgba(255, 255, 255, 0.08)';
  ctxC.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 4) {
    ctxC.beginPath();
    ctxC.moveTo(i, 0);
    ctxC.lineTo(i + size, size);
    ctxC.stroke();
  }

  // Organic cotton grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctxC.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctxC.fillRect(x, y, 2, 1);

    ctxB.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#666666';
    ctxB.fillRect(x, y, 2, 2);
  }

  const map = configureTexture(cColor, 3, 3, true);
  const bumpMap = configureTexture(cBump, 3, 3, false);
  map.anisotropy = maxAnisotropy;
  bumpMap.anisotropy = maxAnisotropy;

  textureCache.set(key, map);
  textureCache.set(bumpKey, bumpMap);
  return { map, bumpMap };
}

/**
 * Heavy fleece / wool texture
 */
export function getFabricTexture(baseHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `fabric-${baseHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 128;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = configureTexture(canvas, 3, 3, true);
  tex.anisotropy = maxAnisotropy;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Giant 3D studio cyclorama wordmark banner texture (e.g., "cobalt", "denim", "knit")
 */
export function getBackdropWordTexture(word: string, colorHex: string): THREE.CanvasTexture {
  const key = `word-${word}-${colorHex}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const w = 1024;
  const h = 384;
  const [canvas, ctx] = createCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = colorHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 250px "Plus Jakarta Sans", "DM Sans", sans-serif';
  ctx.fillText(word, w / 2, h / 2 + 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Soft radial contact shadow under each model's feet
 */
export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact-shadow';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(38, 32, 26, 0.42)');
  grad.addColorStop(0.45, 'rgba(46, 39, 31, 0.18)');
  grad.addColorStop(1, 'rgba(46, 39, 31, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Studio sky-blue to warm-sand cyclorama gradient texture
 */
export function getStudioCycloramaTexture(): THREE.CanvasTexture {
  const key = 'studio-cyc';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = createCanvas(64, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#cfdcf2');
  grad.addColorStop(0.38, '#dae5f5');
  grad.addColorStop(0.58, '#e3e4eb');
  grad.addColorStop(0.75, '#e5ddd0');
  grad.addColorStop(0.9, '#dfd1be');
  grad.addColorStop(1, '#d8c8b3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export type FabricWeaveKind = 'twill' | 'knit' | 'technical' | 'leather' | 'skin';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates seamless tangent-space normal map & micro-roughness map
 * for realistic close-up cloth weaves, pebbled leather, and skin pores.
 */
export function getFabricDetailTextures(
  kind: FabricWeaveKind,
  maxAnisotropy = 4
): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const nKey = `fabric-norm-${kind}`;
  const rKey = `fabric-rough-${kind}`;
  if (textureCache.has(nKey) && textureCache.has(rKey)) {
    return {
      normalMap: textureCache.get(nKey)!,
      roughnessMap: textureCache.get(rKey)!,
    };
  }

  const size = 256;
  const height = new Float32Array(size * size);
  const roughArr = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const u = x / size;
      const v = y / size;
      const noise = hash2D(x, y);

      let h = 0.5;
      let r = 0.8;

      if (kind === 'twill') {
        // 2x1 diagonal denim/cotton twill weave + slub yarn variation
        const diag = Math.sin((u * 32 + v * 32) * Math.PI * 2);
        const cross = Math.sin((u * 64 - v * 16) * Math.PI * 2) * 0.35;
        const slub = (hash2D(Math.floor(x / 3), y) - 0.5) * 0.16;
        h = 0.5 + diag * 0.24 + cross * 0.12 + slub;
        r = 0.78 + diag * 0.09 + (noise - 0.5) * 0.08;
      } else if (kind === 'knit') {
        // Vertical fisherman rib columns + V-chevron stitch loops
        const col = Math.cos(u * 24 * Math.PI * 2);
        const stitch = Math.sin((v * 24 + Math.abs((u * 24) % 1 - 0.5) * 1.4) * Math.PI * 2);
        h = 0.5 + col * 0.26 + stitch * 0.16 + (noise - 0.5) * 0.08;
        r = 0.84 - col * 0.06 + (noise - 0.5) * 0.08;
      } else if (kind === 'technical') {
        // Crisp ripstop grid + high-density tricot cross-hatch
        const gx = Math.pow(Math.abs(Math.sin(u * 16 * Math.PI)), 10);
        const gy = Math.pow(Math.abs(Math.sin(v * 16 * Math.PI)), 10);
        const micro = Math.sin(u * 64 * Math.PI) * Math.sin(v * 64 * Math.PI) * 0.15;
        h = 0.45 + Math.max(gx, gy) * 0.35 + micro;
        r = 0.54 - Math.max(gx, gy) * 0.1 + (noise - 0.5) * 0.05;
      } else if (kind === 'leather') {
        // Supple pebbled grain cells
        const cellX = u * 18;
        const cellY = v * 18;
        const ix = Math.floor(cellX);
        const iy = Math.floor(cellY);
        let minDist = 10;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = (ix + ox + 18) % 18;
            const ny = (iy + oy + 18) % 18;
            const px = ix + ox + 0.2 + hash2D(nx, ny) * 0.6;
            const py = iy + oy + 0.2 + hash2D(ny + 19, nx + 7) * 0.6;
            const d = Math.hypot(cellX - px, cellY - py);
            if (d < minDist) minDist = d;
          }
        }
        const pebble = Math.max(0, 1 - minDist * 1.45);
        h = 0.3 + pebble * 0.55 + (noise - 0.5) * 0.04;
        r = 0.42 + (1 - pebble) * 0.18 + (noise - 0.5) * 0.04;
      } else {
        // Fine skin micro-pore variation
        const pore = Math.sin(u * 38 * Math.PI) * Math.cos(v * 38 * Math.PI) * 0.12;
        h = 0.5 + pore + (noise - 0.5) * 0.18;
        r = 0.5 + (noise - 0.5) * 0.08;
      }

      height[idx] = h;
      roughArr[idx] = Math.min(1, Math.max(0.05, r));
    }
  }

  const [cNorm, ctxN] = createCanvas(size, size);
  const [cRough, ctxR] = createCanvas(size, size);
  const imgN = ctxN.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);

  const strength = kind === 'skin' ? 1.2 : kind === 'technical' ? 2.4 : 3.2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const p = (y * size + x) * 4;
      imgN.data[p] = Math.round((nx * 0.5 + 0.5) * 255);
      imgN.data[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      imgN.data[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      imgN.data[p + 3] = 255;

      const rv = Math.round(roughArr[y * size + x] * 255);
      imgR.data[p] = rv;
      imgR.data[p + 1] = rv;
      imgR.data[p + 2] = rv;
      imgR.data[p + 3] = 255;
    }
  }

  ctxN.putImageData(imgN, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  const repeat = kind === 'leather' ? 20 : kind === 'skin' ? 16 : 26;
  const normalMap = configureTexture(cNorm, repeat, repeat, false);
  const roughnessMap = configureTexture(cRough, repeat, repeat, false);
  normalMap.anisotropy = maxAnisotropy;
  roughnessMap.anisotropy = maxAnisotropy;

  textureCache.set(nKey, normalMap);
  textureCache.set(rKey, roughnessMap);
  return { normalMap, roughnessMap };
}

