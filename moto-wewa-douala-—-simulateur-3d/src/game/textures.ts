import * as THREE from 'three';

function applyTextureQuality(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich matte dark Douala asphalt (no over-bright glare)
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 20 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle multi-lane tire tracks
  ctx.fillStyle = 'rgba(10, 11, 14, 0.28)';
  ctx.fillRect(58, 0, 48, 512);
  ctx.fillRect(160, 0, 48, 512);
  ctx.fillRect(304, 0, 48, 512);
  ctx.fillRect(406, 0, 48, 512);

  // Clean edge markings
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(491, 0, 7, 512);

  // Double yellow median line
  ctx.fillStyle = 'rgba(234, 179, 8, 0.85)';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);

  // Dashed lane lines
  ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(132, y, 5, 70);
    ctx.fillRect(375, y, 5, 70);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 260);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createAsphaltNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(256, 256);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const nx = 128 + Math.floor((Math.random() - 0.5) * 34);
    const ny = 128 + Math.floor((Math.random() - 0.5) * 34);
    data[i] = nx;
    data[i + 1] = ny;
    data[i + 2] = 245;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 520);
  return applyTextureQuality(tex, maxAnisotropy, false);
}

export function createSideRoadDirtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#573623';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 74 + Math.floor(Math.random() * 40);
    const g = 42 + Math.floor(Math.random() * 28);
    const b = 26 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = 'rgba(38, 22, 14, 0.35)';
  ctx.fillRect(110, 0, 75, 512);
  ctx.fillRect(327, 0, 75, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createUrbanGrassGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#33422c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 38 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 15},${v - 3})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(95, 95);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createChauffeurShirtTexture(
  baseColor: string,
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle collar & pocket detail
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 0, 256, 22);

  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 118);
    ctx.fillText(label, 192, 118);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createChicFabricTexture(
  style: 'pagne_gold' | 'pagne_emerald' | 'pagne_royal' | 'blazer_navy' | 'polo_stripe' | 'boubou_white',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (style === 'pagne_gold' || style === 'pagne_emerald' || style === 'pagne_royal') {
    const bg =
      style === 'pagne_gold'
        ? '#9a3412'
        : style === 'pagne_emerald'
          ? '#065f46'
          : '#312e81';
    const acc1 =
      style === 'pagne_gold'
        ? '#facc15'
        : style === 'pagne_emerald'
          ? '#fbbf24'
          : '#ec4899';
    const acc2 = '#f8fafc';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.strokeStyle = acc1;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 11, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = acc2;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'blazer_navy') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);
    // Crisp white dress shirt V-neck & tie
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(146, 0);
    ctx.lineTo(128, 95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(124, 16, 8, 72);
  } else if (style === 'polo_stripe') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f8fafc';
    for (let y = 24; y < 256; y += 36) {
      ctx.fillRect(0, y, 256, 8);
    }
  } else {
    // boubou_white with gold embroidery
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.strokeRect(110, 12, 36, 95);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createBusAgencyTexture(
  bodyColor: string,
  stripeColor: string,
  agencyName: string,
  isVip: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 148, 512, 36);

  ctx.fillStyle = isVip ? '#090d16' : '#1e293b';
  for (let x = 22; x < 470; x += 64) {
    ctx.fillRect(x, 38, 54, 72);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(agencyName, 256, 166);

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createSpeedometerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#0d0f14';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.stroke();

  const startAngle = (135 * Math.PI) / 180;
  const endAngle = (405 * Math.PI) / 180;
  const maxSpeed = 140;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let spd = 0; spd <= maxSpeed; spd += 10) {
    const t = spd / maxSpeed;
    const ang = startAngle + t * (endAngle - startAngle);
    const isMajor = spd % 20 === 0;
    const rOut = 208;
    const rIn = isMajor ? 174 : 188;

    ctx.strokeStyle = spd >= 100 ? '#f59e0b' : '#f8fafc';
    ctx.lineWidth = isMajor ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();

    if (isMajor) {
      const rTxt = 142;
      ctx.fillStyle = spd >= 100 ? '#fbbf24' : '#f1f5f9';
      ctx.font = 'bold 28px "Chakra Petch", sans-serif';
      ctx.fillText(String(spd), cx + Math.cos(ang) * rTxt, cy + Math.sin(ang) * rTxt);
    }
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px "Chakra Petch", sans-serif';
  ctx.fillText('KM/H', cx, cy + 78);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MOTOMAN CMR', cx, cy - 52);

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createTachometerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#0d0f14';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.stroke();

  const startAngle = (135 * Math.PI) / 180;
  const endAngle = (405 * Math.PI) / 180;
  const maxRpm = 11;

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 196, startAngle + (8.5 / maxRpm) * (endAngle - startAngle), endAngle);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let rpm = 0; rpm <= maxRpm; rpm += 0.5) {
    const t = rpm / maxRpm;
    const ang = startAngle + t * (endAngle - startAngle);
    const isMajor = rpm % 1 === 0;
    const rOut = 208;
    const rIn = isMajor ? 174 : 188;

    ctx.strokeStyle = rpm >= 8.5 ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = isMajor ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();

    if (isMajor) {
      const rTxt = 142;
      ctx.fillStyle = rpm >= 8.5 ? '#ef4444' : '#f1f5f9';
      ctx.font = 'bold 28px "Chakra Petch", sans-serif';
      ctx.fillText(String(rpm), cx + Math.cos(ang) * rTxt, cy + Math.sin(ang) * rTxt);
    }
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  ctx.fillText('x1000 TR/MIN', cx, cy + 78);

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createBuildingFacadeTexture(
  baseHex: string,
  accentHex: string,
  signLabel: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 34 + col * 118;
      const wy = 32 + row * 102;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx, wy, 74, 62);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, wy, 74, 62);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fillRect(wx + 6, wy + 6, 26, 48);
    }
  }

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 344, 512, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(signLabel, 256, 371);

  for (let i = 0; i < 3; i++) {
    const sx = 28 + i * 164;
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx, 404, 128, 108);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSpeedBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#18181b';
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return applyTextureQuality(tex, maxAnisotropy, true);
}
