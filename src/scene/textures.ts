import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFootballFieldTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 1536);

  // Lush mowed grass stripes
  const stripeCount = 14;
  const stripeH = canvas.height / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4ea843' : '#5bb94c';
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH + 1);
  }

  // Subtle organic turf speckles
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(20,60,15,0.05)';
    ctx.fillRect(x, y, 4, 4);
  }

  // White pitch markings
  const padX = 74;
  const padY = 92;
  const pw = canvas.width - padX * 2;
  const ph = canvas.height - padY * 2;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 10;
  ctx.strokeRect(padX, padY, pw, ph);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(padX + pw, cy);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  // Penalty & goal boxes (Top = North)
  const penW = pw * 0.56;
  const penH = ph * 0.16;
  const goalW = pw * 0.28;
  const goalH = ph * 0.062;

  ctx.strokeRect(cx - penW / 2, padY, penW, penH);
  ctx.strokeRect(cx - goalW / 2, padY, goalW, goalH);
  ctx.beginPath();
  ctx.arc(cx, padY + penH * 0.72, 92, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, padY + penH * 0.68, 8, 0, Math.PI * 2);
  ctx.fill();

  // Bottom = South
  ctx.strokeRect(cx - penW / 2, padY + ph - penH, penW, penH);
  ctx.strokeRect(cx - goalW / 2, padY + ph - goalH, goalW, goalH);
  ctx.beginPath();
  ctx.arc(cx, padY + ph - penH * 0.72, 92, 1.2 * Math.PI, 1.8 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, padY + ph - penH * 0.68, 8, 0, Math.PI * 2);
  ctx.fill();

  // Corner arcs
  const cornerR = 32;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY, cornerR, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY + ph, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + ph, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  return finalizeTexture(canvas, anisotropy, true);
}

export function createRunningTrackTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 1536);

  // Subtle green surround underneath corners
  ctx.fillStyle = '#5bb055';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const drawStadiumPath = (inset: number) => {
    const x = inset;
    const y = inset;
    const w = canvas.width - inset * 2;
    const h = canvas.height - inset * 2;
    const r = w / 2;
    ctx.beginPath();
    ctx.arc(x + r, y + r, r, Math.PI, 0, false);
    ctx.lineTo(x + w, y + h - r);
    ctx.arc(x + r, y + h - r, r, 0, Math.PI, false);
    ctx.closePath();
  };

  // Outer white curb
  drawStadiumPath(16);
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();

  // Brick-red terracotta running track surface
  drawStadiumPath(28);
  ctx.fillStyle = '#c85a3d';
  ctx.fill();

  // Subtle track grit texture
  ctx.save();
  drawStadiumPath(28);
  ctx.clip();
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,190,0.09)' : 'rgba(90,25,15,0.09)';
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.restore();

  // White lane lines (5 lanes)
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    drawStadiumPath(38 + i * 24);
    ctx.stroke();
  }

  // Inner white curb
  drawStadiumPath(162);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  // Inner grass base
  drawStadiumPath(172);
  ctx.fillStyle = '#4ea843';
  ctx.fill();

  return finalizeTexture(canvas, anisotropy, true);
}

export function createRoadTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 2500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Shoulder white lines
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(14, 0, 6, 512);
  ctx.fillRect(236, 0, 6, 512);

  // Center yellow dashed divider
  ctx.fillStyle = '#fbbf24';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }

  const tex = finalizeTexture(canvas, anisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createDomeCourtTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 640);
  // Smooth warm concrete / teal court deck
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Main indoor court surface (terracotta & sky-blue sports court)
  ctx.fillStyle = '#3b82a6';
  ctx.fillRect(72, 64, 880, 512);

  ctx.fillStyle = '#d96b43';
  ctx.fillRect(112, 100, 800, 440);

  // Court markings
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(112, 100, 800, 440);

  // Half court
  ctx.beginPath();
  ctx.moveTo(512, 100);
  ctx.lineTo(512, 540);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 320, 68, 0, Math.PI * 2);
  ctx.stroke();

  // Key areas
  ctx.fillStyle = '#2e6f91';
  ctx.fillRect(112, 232, 130, 176);
  ctx.strokeRect(112, 232, 130, 176);
  ctx.beginPath();
  ctx.arc(242, 320, 60, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.fillRect(782, 232, 130, 176);
  ctx.strokeRect(782, 232, 130, 176);
  ctx.beginPath();
  ctx.arc(782, 320, 60, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();

  return finalizeTexture(canvas, anisotropy, true);
}

export function createSignTexture(
  title: string,
  subtitle: string | undefined,
  bgColor: string,
  textColor: string,
  borderColor: string,
  anisotropy: number,
  width = 1024,
  height = 256
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitle) {
    ctx.font = '700 68px "Prompt", sans-serif';
    ctx.fillText(title, width / 2, height * 0.41);
    ctx.font = '500 34px "IBM Plex Sans Thai", "Prompt", sans-serif';
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.85;
    ctx.fillText(subtitle, width / 2, height * 0.72);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = '700 76px "Prompt", sans-serif';
    ctx.fillText(title, width / 2, height * 0.52);
  }

  return finalizeTexture(canvas, anisotropy, true);
}

export function createRoofTileTexture(
  baseHex: string,
  stripeHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Low-poly subtle ribbed tile grooves
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, y, 256, 4);
  }
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, 0, 3, 256);
  }

  const tex = finalizeTexture(canvas, anisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

export function createParkingLotTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 320);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle concrete noise
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(51,65,85,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 320, 4, 4);
  }

  // White parking bay lines
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const bays = 4;
  const bayW = 460 / bays;
  for (let i = 0; i <= bays; i++) {
    ctx.fillRect(26 + i * bayW - 3, 26, 6, 175);
  }
  ctx.fillRect(26, 26, 460, 6);

  // Subtle P marking
  ctx.fillStyle = 'rgba(71,85,105,0.35)';
  ctx.font = '700 44px "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P', 256, 275);

  return finalizeTexture(canvas, anisotropy, true);
}

export function createThaiFlagTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 170);
  const h = 170 / 6;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, h, 256, h);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, h * 2, 256, h * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, h * 4, 256, h);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, h * 5, 256, h);
  return finalizeTexture(canvas, anisotropy, true);
}

export function createContactShadowTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas, anisotropy, true);
}

export function createWindowGlowTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 234, 168, 0.92)');
  grad.addColorStop(0.4, 'rgba(253, 186, 116, 0.42)');
  grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas, anisotropy, true);
}

/**
 * Soft pastel brick wall texture (e.g., light blue brick facade for Building 3).
 */
export function createBrickWallTexture(
  baseHex: string,
  shadeHexA: string,
  shadeHexB: string,
  mortarHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 6;
  const brickH = 256 / rows;
  const brickW = 256 / cols;
  const gap = 2.5;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : brickW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const pick = (r * 7 + c * 13) & 3;
      ctx.fillStyle = pick === 0 ? shadeHexA : pick === 1 ? shadeHexB : baseHex;
      ctx.fillRect(
        c * brickW + offset + gap * 0.5,
        r * brickH + gap * 0.5,
        brickW - gap,
        brickH - gap
      );
    }
  }

  const tex = finalizeTexture(canvas, anisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}
