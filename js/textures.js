// Procedural High-DPI Canvas Texture Factory for ZOMBORIE

import * as THREE from '../vendor/three.module.min.js';

const textureCache = new Map();

export function createRoadTexture(mapTheme) {
  const key = `road_${mapTheme.id}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base road deck color
  ctx.fillStyle = mapTheme.roadColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete / asphalt surface grain + lane weathering
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 1 + Math.random() * 3;
    const alpha = 0.025 + Math.random() * 0.04;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, w, w * 1.4);
  }

  // Subtle tire track shading in left & right lanes
  const trackGradL = ctx.createLinearGradient(90, 0, 190, 0);
  trackGradL.addColorStop(0, 'rgba(0,0,0,0)');
  trackGradL.addColorStop(0.5, 'rgba(0,0,0,0.055)');
  trackGradL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = trackGradL;
  ctx.fillRect(90, 0, 100, 512);

  const trackGradR = ctx.createLinearGradient(322, 0, 422, 0);
  trackGradR.addColorStop(0, 'rgba(0,0,0,0)');
  trackGradR.addColorStop(0.5, 'rgba(0,0,0,0.055)');
  trackGradR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = trackGradR;
  ctx.fillRect(322, 0, 100, 512);

  // Subtle expansion joint seams across bridge deck
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  ctx.fillRect(0, 128, 512, 3);
  ctx.fillRect(0, 384, 512, 3);

  // Outer shoulder lines
  ctx.fillStyle = mapTheme.roadEdge;
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(488, 0, 10, 512);

  // Crisp dashed white/accent center line (just like Last War bridge!)
  ctx.fillStyle = mapTheme.roadStripe;
  ctx.shadowColor = mapTheme.id === 'neon_overpass' || mapTheme.id === 'volcanic_citadel' ? mapTheme.roadStripe : 'transparent';
  ctx.shadowBlur = mapTheme.id === 'neon_overpass' ? 14 : 0;
  ctx.fillRect(248, 36, 16, 172);
  ctx.fillRect(248, 292, 16, 172);
  ctx.shadowBlur = 0;

  // Inner edge curb darkening for depth
  const leftShade = ctx.createLinearGradient(0, 0, 46, 0);
  leftShade.addColorStop(0, 'rgba(0,0,0,0.22)');
  leftShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(0, 0, 46, 512);

  const rightShade = ctx.createLinearGradient(512, 0, 466, 0);
  rightShade.addColorStop(0, 'rgba(0,0,0,0.22)');
  rightShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightShade;
  ctx.fillRect(466, 0, 46, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSurfaceTexture(waterType) {
  const key = `surface_${waterType}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (waterType === 'ocean' || waterType === 'ice') {
    ctx.fillStyle = waterType === 'ocean' ? '#0a3a66' : '#0b2d47';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const w = 18 + Math.random() * 52;
      const h = 3 + Math.random() * 5;
      ctx.fillStyle = waterType === 'ocean'
        ? `rgba(125, 211, 252, ${0.06 + Math.random() * 0.14})`
        : `rgba(224, 242, 254, ${0.09 + Math.random() * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (waterType === 'lava') {
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(0, 0, 512, 512);
    // Glowing magma veins
    for (let i = 0; i < 65; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 20 + Math.random() * 65;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      grad.addColorStop(0.4, 'rgba(249, 115, 22, 0.65)');
      grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (waterType === 'canyon') {
    ctx.fillStyle = '#8b451c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(217, 119, 6, 0.15)' : 'rgba(69, 26, 3, 0.18)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 80, 10 + Math.random() * 24);
    }
  } else {
    // Cyber city grid below neon overpass
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 2;
    for (let p = 0; p < 512; p += 64) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 63, 94, 0.45)' : 'rgba(34, 211, 238, 0.4)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createBarrelWoodTexture(variant = 'wood') {
  const key = `barrel_wood_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const isExplosive = variant === 'explosive';
  const baseTop = isExplosive ? '#dc2626' : '#e08b28';
  const baseMid = isExplosive ? '#b91c1c' : '#c97118';
  const baseBot = isExplosive ? '#7f1d1d' : '#964f0c';

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, baseTop);
  grad.addColorStop(0.5, baseMid);
  grad.addColorStop(1, baseBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical wooden staves
  const staves = 12;
  const sw = 256 / staves;
  for (let i = 0; i < staves; i++) {
    const x = i * sw;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, 0, sw, 256);
    ctx.fillStyle = 'rgba(40, 18, 4, 0.45)';
    ctx.fillRect(x, 0, 2.5, 256);
  }

  // Dark steel hoops with metallic sheen
  const drawHoop = (y, h) => {
    const hg = ctx.createLinearGradient(0, y, 0, y + h);
    hg.addColorStop(0, '#475569');
    hg.addColorStop(0.45, '#1e293b');
    hg.addColorStop(1, '#0f172a');
    ctx.fillStyle = hg;
    ctx.fillRect(0, y, 256, h);
    // Rivets
    ctx.fillStyle = '#94a3b8';
    for (let rx = 14; rx < 256; rx += 32) {
      ctx.beginPath();
      ctx.arc(rx, y + h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawHoop(26, 24);
  drawHoop(206, 24);
  if (isExplosive) {
    // Hazard stripe in middle
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 108, 256, 40);
    ctx.fillStyle = '#18181b';
    for (let x = -40; x < 300; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 108);
      ctx.lineTo(x + 18, 108);
      ctx.lineTo(x + 4, 148);
      ctx.lineTo(x - 14, 148);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSkyGradientTexture(topColor, bottomColor) {
  const key = `sky_${topColor}_${bottomColor}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.62, bottomColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

// Crisp outlined bold text canvas texture for Gates
export function drawGateCanvas(canvas, label, subLabel, isGood, isSpecial = false) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Translucent glossy energy fill
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isSpecial) {
    grad.addColorStop(0, 'rgba(245, 158, 11, 0.85)');
    grad.addColorStop(0.5, 'rgba(217, 119, 6, 0.62)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0.9)');
  } else if (isGood) {
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.82)');
    grad.addColorStop(0.5, 'rgba(14, 165, 233, 0.56)');
    grad.addColorStop(1, 'rgba(2, 132, 199, 0.88)');
  } else {
    grad.addColorStop(0, 'rgba(248, 113, 113, 0.84)');
    grad.addColorStop(0.5, 'rgba(239, 68, 68, 0.58)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0.88)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal glossy glass highlight streak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.55, 0);
  ctx.lineTo(w * 0.25, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Inner luminous border
  ctx.strokeStyle = isSpecial ? '#fef08a' : isGood ? '#bae6fd' : '#fecaca';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Optional small top sublabel (e.g. "FIRE RATE", "POWER")
  if (subLabel) {
    ctx.font = '900 30px "Russo One", "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeText(subLabel, w / 2, h * 0.23);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(subLabel, w / 2, h * 0.23);
  }

  // Main giant bold number (just like "-38" and "+14" in the reference video!)
  const fontSize = label.length >= 4 ? 76 : 92;
  ctx.font = `900 ${fontSize}px "Russo One", "Impact", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textY = subLabel ? h * 0.62 : h * 0.52;
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.strokeText(label, w / 2, textY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, w / 2, textY);
}

// Crisp bold number plate for Barrels (just like "14" and "60" in the video!)
export function drawBarrelHpCanvas(canvas, hpText, isExplosive = false) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const fontSize = hpText.length >= 4 ? 72 : hpText.length === 3 ? 86 : 102;
  ctx.font = `900 ${fontSize}px "Russo One", "Impact", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.96)';
  ctx.strokeText(hpText, w / 2, h / 2);
  ctx.fillStyle = isExplosive ? '#fef08a' : '#ffffff';
  ctx.fillText(hpText, w / 2, h / 2);
}

export function createGlowSpriteTexture(innerColor = '#ffffff', outerColor = '#38e8ff') {
  const key = `glow_${innerColor}_${outerColor}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}
