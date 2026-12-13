import * as THREE from 'three';

export function createTerrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vibrant Bloons TD 6 sunlit meadow base
  ctx.fillStyle = '#3da34d';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 256;
    const y = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * 256;
    const r = 4 + (i % 10);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(134, 239, 172, 0.16)'
        : i % 2 === 0
          ? 'rgba(21, 128, 61, 0.16)'
          : 'rgba(74, 222, 128, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle stylized meadow blades / clover dots
  for (let i = 0; i < 160; i++) {
    const x = Math.abs((Math.sin(i * 45.123) * 19384.21) % 1) * 256;
    const y = Math.abs((Math.sin(i * 91.771) * 32911.42) % 1) * 256;
    ctx.fillStyle = i % 5 === 0 ? '#fef08a' : '#86efac';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createPathTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Rich darker earthy cobble trail for crisp contrast against bright sunlit meadow
  ctx.fillStyle = '#7c5a35';
  ctx.fillRect(0, 0, 256, 128);

  // Dark soil curbs along top and bottom path edges
  ctx.fillStyle = '#4b3319';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 114, 256, 14);

  // Inner edge shadow rim
  ctx.fillStyle = 'rgba(42, 26, 12, 0.38)';
  ctx.fillRect(0, 14, 256, 5);
  ctx.fillRect(0, 109, 256, 5);

  // Rounded dark-warm stepping stones
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 7; col++) {
      const x = col * 38 + (row % 2) * 16;
      const y = 20 + row * 31;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#8e683f' : '#6c4d2c';
      ctx.beginPath();
      ctx.roundRect(x, y, 27, 21, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 23, 10, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
