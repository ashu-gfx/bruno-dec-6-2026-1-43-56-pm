import type { GarmentPiece, LookItem } from '../data/lookbook';

const thumbCache = new Map<string, string>();

function shadeColor(hex: string, pct: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round(255 * pct)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round(255 * pct)));
  const b = Math.min(255, Math.max(0, (num & 255) + Math.round(255 * pct)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Renders crisp studio flat-lay product thumbnail onto #f3f4f6 neutral background
 * for every garment in the lookbook, matching the video's right-panel thumbnails.
 */
export function getGarmentThumbnail(piece: GarmentPiece): string {
  const key = `piece-${piece.id}`;
  if (thumbCache.has(key)) return thumbCache.get(key)!;

  const size = 240;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Clean light studio product square backdrop
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, size, size);

  // Subtle floor shadow under garment
  const shadow = ctx.createRadialGradient(120, 198, 12, 120, 198, 72);
  shadow.addColorStop(0, 'rgba(0,0,0,0.12)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(40, 160, 160, 60);

  const main = piece.color;
  const light = shadeColor(main, 0.14);
  const dark = shadeColor(main, -0.16);
  const accent = piece.accentColor || light;

  ctx.save();
  switch (piece.visualKind) {
    case 'rib-knit':
    case 'waffle-knit':
    case 'merino-crew':
    case 'heavy-fleece':
    case 'boxy-hoodie': {
      const grad = ctx.createLinearGradient(70, 50, 175, 190);
      grad.addColorStop(0, light);
      grad.addColorStop(0.55, main);
      grad.addColorStop(1, dark);

      // Left & right sleeves
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(78, 56);
      ctx.lineTo(36, 126);
      ctx.lineTo(54, 138);
      ctx.lineTo(78, 96);
      ctx.lineTo(78, 184);
      ctx.lineTo(162, 184);
      ctx.lineTo(162, 96);
      ctx.lineTo(186, 138);
      ctx.lineTo(204, 126);
      ctx.lineTo(162, 56);
      ctx.quadraticCurveTo(120, 44, 78, 56);
      ctx.closePath();
      ctx.fill();

      // Ribbed texture lines for knits
      if (piece.visualKind === 'rib-knit' || piece.visualKind === 'waffle-knit') {
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 1.5;
        for (let x = 84; x <= 156; x += 6) {
          ctx.beginPath();
          ctx.moveTo(x, 62);
          ctx.lineTo(x, 182);
          ctx.stroke();
        }
      }

      // Collar / hood
      if (piece.visualKind === 'boxy-hoodie') {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(120, 55, 24, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        // Kangaroo pocket
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(92, 138, 56, 32);
      } else {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(120, 56, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Hem ribbing
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(78, 174, 84, 10);
      break;
    }

    case 'puffer':
    case 'work-jacket':
    case 'zip-overshirt': {
      const grad = ctx.createLinearGradient(70, 50, 175, 190);
      grad.addColorStop(0, light);
      grad.addColorStop(0.55, main);
      grad.addColorStop(1, dark);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(76, 54);
      ctx.lineTo(38, 130);
      ctx.lineTo(58, 142);
      ctx.lineTo(76, 98);
      ctx.lineTo(76, 186);
      ctx.lineTo(164, 186);
      ctx.lineTo(164, 98);
      ctx.lineTo(182, 142);
      ctx.lineTo(202, 130);
      ctx.lineTo(164, 54);
      ctx.closePath();
      ctx.fill();

      if (piece.visualKind === 'puffer') {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 2;
        for (let y = 78; y < 176; y += 22) {
          ctx.beginPath();
          ctx.moveTo(76, y);
          ctx.lineTo(164, y);
          ctx.stroke();
        }
      }

      // Collar
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(98, 44);
      ctx.lineTo(142, 44);
      ctx.lineTo(146, 60);
      ctx.lineTo(94, 60);
      ctx.closePath();
      ctx.fill();

      // Center zipper line
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(120, 56);
      ctx.lineTo(120, 186);
      ctx.stroke();
      break;
    }

    case 'wide-denim':
    case 'pleated-trousers':
    case 'cargo-trousers': {
      const grad = ctx.createLinearGradient(75, 40, 165, 200);
      grad.addColorStop(0, light);
      grad.addColorStop(0.6, main);
      grad.addColorStop(1, dark);

      ctx.fillStyle = grad;
      // Left leg
      ctx.beginPath();
      ctx.moveTo(84, 44);
      ctx.lineTo(120, 44);
      ctx.lineTo(116, 102);
      ctx.lineTo(106, 198);
      ctx.lineTo(72, 198);
      ctx.closePath();
      ctx.fill();

      // Right leg
      ctx.beginPath();
      ctx.moveTo(120, 44);
      ctx.lineTo(156, 44);
      ctx.lineTo(168, 198);
      ctx.lineTo(134, 198);
      ctx.lineTo(124, 102);
      ctx.closePath();
      ctx.fill();

      // Waistband & fly
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(84, 44, 72, 10);
      ctx.beginPath();
      ctx.moveTo(120, 54);
      ctx.lineTo(120, 92);
      ctx.stroke();

      if (piece.visualKind === 'cargo-trousers') {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(76, 114, 22, 28);
        ctx.fillRect(142, 114, 22, 28);
      }
      break;
    }

    case 'silver-runner':
    case 'court-sneaker':
    case 'suede-trainer':
    case 'leather-derby': {
      // Sculpted sneaker/shoe side profile
      // Midsole
      ctx.fillStyle = piece.visualKind === 'leather-derby' ? '#1c1d21' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(46, 152);
      ctx.quadraticCurveTo(120, 162, 196, 148);
      ctx.lineTo(194, 164);
      ctx.quadraticCurveTo(120, 172, 48, 164);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Upper body
      const uGrad = ctx.createLinearGradient(50, 90, 190, 155);
      uGrad.addColorStop(0, light);
      uGrad.addColorStop(0.5, main);
      uGrad.addColorStop(1, dark);
      ctx.fillStyle = uGrad;
      ctx.beginPath();
      ctx.moveTo(48, 152);
      ctx.lineTo(56, 108);
      ctx.quadraticCurveTo(78, 122, 100, 102);
      ctx.lineTo(146, 124);
      ctx.quadraticCurveTo(188, 126, 196, 148);
      ctx.closePath();
      ctx.fill();

      // Metallic / suede overlay stripes for runners
      if (piece.visualKind === 'silver-runner') {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(86, 144);
        ctx.lineTo(106, 112);
        ctx.moveTo(100, 146);
        ctx.lineTo(120, 118);
        ctx.moveTo(116, 146);
        ctx.lineTo(132, 124);
        ctx.stroke();
      }

      // Laces
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(105 + i * 10, 108 + i * 5);
        ctx.lineTo(114 + i * 10, 104 + i * 5);
        ctx.stroke();
      }
      break;
    }

    case 'sunglasses': {
      ctx.fillStyle = main;
      ctx.strokeStyle = main;
      ctx.lineWidth = 6;
      // Left & right frames
      ctx.beginPath();
      ctx.roundRect(52, 98, 56, 38, 8);
      ctx.roundRect(132, 98, 56, 38, 8);
      ctx.fill();
      // Bridge
      ctx.fillRect(104, 106, 32, 8);
      // Lens glare
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(60, 104, 16, 26);
      ctx.fillRect(140, 104, 16, 26);
      break;
    }

    case 'beanie': {
      const grad = ctx.createLinearGradient(65, 65, 175, 175);
      grad.addColorStop(0, light);
      grad.addColorStop(1, dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(120, 130, 56, Math.PI, 0);
      ctx.lineTo(176, 166);
      ctx.lineTo(64, 166);
      ctx.closePath();
      ctx.fill();
      // Folded cuff
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.roundRect(60, 136, 120, 34, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      for (let x = 70; x <= 170; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 138);
        ctx.lineTo(x, 168);
        ctx.stroke();
      }
      break;
    }

    case 'cap': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.arc(114, 128, 48, Math.PI, 0);
      ctx.lineTo(162, 136);
      ctx.lineTo(66, 136);
      ctx.closePath();
      ctx.fill();
      // Brim
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(116, 132);
      ctx.quadraticCurveTo(172, 128, 198, 144);
      ctx.quadraticCurveTo(160, 148, 114, 138);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();

  const url = canvas.toDataURL('image/png');
  thumbCache.set(key, url);
  return url;
}

/**
 * Generates clean portrait lookbook thumbnails for the bottom 9-look selector strip
 */
export function getLookPortraitThumbnail(look: LookItem): string {
  const key = `look-thumb-${look.id}`;
  if (thumbCache.has(key)) return thumbCache.get(key)!;

  const w = 112;
  const h = 152;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Studio sky-to-sand gradient matching the floor
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#d8e3f4');
  bg.addColorStop(0.65, '#e2e5ed');
  bg.addColorStop(1, '#dfd1be');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle floor shadow
  const sh = ctx.createRadialGradient(w / 2, 136, 4, w / 2, 136, 26);
  sh.addColorStop(0, 'rgba(30,25,20,0.28)');
  sh.addColorStop(1, 'rgba(30,25,20,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(20, 124, 72, 24);

  const m = look.model;

  // Shoes
  ctx.fillStyle = m.shoeColor;
  ctx.beginPath();
  ctx.roundRect(38, 130, 14, 8, 3);
  ctx.roundRect(60, 130, 14, 8, 3);
  ctx.fill();

  // Legs / trousers
  ctx.fillStyle = m.bottomColor;
  ctx.beginPath();
  ctx.moveTo(41, 78);
  ctx.lineTo(55, 78);
  ctx.lineTo(52, 132);
  ctx.lineTo(38, 132);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(57, 78);
  ctx.lineTo(71, 78);
  ctx.lineTo(74, 132);
  ctx.lineTo(60, 132);
  ctx.closePath();
  ctx.fill();

  // Torso / Jacket / Knit
  ctx.fillStyle = m.topColor;
  ctx.beginPath();
  ctx.moveTo(39, 42);
  ctx.lineTo(73, 42);
  ctx.lineTo(82, 76);
  ctx.lineTo(74, 78);
  ctx.lineTo(70, 58);
  ctx.lineTo(71, 82);
  ctx.lineTo(41, 82);
  ctx.lineTo(42, 58);
  ctx.lineTo(38, 78);
  ctx.lineTo(30, 76);
  ctx.closePath();
  ctx.fill();

  // Under tee peek
  if (m.underTeeColor) {
    ctx.fillStyle = m.underTeeColor;
    ctx.fillRect(46, 80, 20, 3);
  }

  // Hands
  ctx.fillStyle = m.skinTone;
  ctx.beginPath();
  ctx.arc(34, 79, 3.2, 0, Math.PI * 2);
  ctx.arc(78, 79, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Neck + Head
  ctx.fillStyle = m.skinTone;
  ctx.fillRect(52, 34, 8, 10);
  ctx.beginPath();
  ctx.ellipse(56, 27, 7.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair or headwear
  if (m.headwear === 'beanie') {
    ctx.fillStyle = m.headwearColor || '#333';
    ctx.beginPath();
    ctx.arc(56, 23, 8.2, Math.PI, 0);
    ctx.fill();
  } else if (m.headwear === 'cap') {
    ctx.fillStyle = m.headwearColor || '#333';
    ctx.beginPath();
    ctx.arc(56, 23, 8.2, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(54, 21, 13, 2.5);
  } else {
    ctx.fillStyle = m.hairColor;
    ctx.beginPath();
    ctx.arc(56, 23, 7.8, Math.PI, 0);
    ctx.fill();
  }

  // Sunglasses
  if (m.eyewear) {
    ctx.fillStyle = m.eyewearColor || '#111';
    ctx.fillRect(49, 24, 14, 3.2);
  }

  const url = canvas.toDataURL('image/png');
  thumbCache.set(key, url);
  return url;
}
