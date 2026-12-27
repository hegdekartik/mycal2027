import type { MonthData, PhotoItem } from '../types';
import { hexToRgba } from './colorExtract';

export interface NatureSceneMeta {
  monthIndex: number;
  id: string;
  title: string;
  caption: string;
  palette: [string, string, string];
}

export const NATURE_SCENES: readonly NatureSceneMeta[] = [
  { monthIndex: 0, id: 'nature-jan', title: 'Misty Winter Peaks', caption: 'Quiet frost & first light', palette: ['#5B7A96', '#9AB4CB', '#D9A77C'] },
  { monthIndex: 1, id: 'nature-feb', title: 'Lavender Twilight', caption: 'Soft dusk on winter hills', palette: ['#6E5A8A', '#C494A8', '#E9C4A4'] },
  { monthIndex: 2, id: 'nature-mar', title: 'Spring Valley Mist', caption: 'First green in the valley', palette: ['#527A5F', '#9EC09A', '#E2D4A6'] },
  { monthIndex: 3, id: 'nature-apr', title: 'Blossom Breeze', caption: 'Petals on a warm breeze', palette: ['#CE7D90', '#F0C7CF', '#6F8F77'] },
  { monthIndex: 4, id: 'nature-may', title: 'Emerald Lake', caption: 'Still water at daybreak', palette: ['#2E6F6B', '#7BA8A0', '#D9B684'] },
  { monthIndex: 5, id: 'nature-jun', title: 'Coastal Horizon', caption: 'Salt air & open horizons', palette: ['#2B7C9D', '#80C4D4', '#EFCFA4'] },
  { monthIndex: 6, id: 'nature-jul', title: 'Golden Dunes', caption: 'Warm winds & long light', palette: ['#C87E40', '#E8B77A', '#7A9CB2'] },
  { monthIndex: 7, id: 'nature-aug', title: 'Sunlit Meadow', caption: 'High summer in full bloom', palette: ['#C69630', '#638E5F', '#8FB8D9'] },
  { monthIndex: 8, id: 'nature-sep', title: 'Red Canyon Mesa', caption: 'Terracotta shadows at dusk', palette: ['#A64D38', '#D88559', '#567084'] },
  { monthIndex: 9, id: 'nature-oct', title: 'Autumn Maple Ridge', caption: 'Amber ridges & crisp air', palette: ['#B84D27', '#DE9241', '#6D5868'] },
  { monthIndex: 10, id: 'nature-nov', title: 'Pine Fog & Dusk', caption: 'Cedar mist at twilight', palette: ['#395248', '#7C948A', '#D9AA8B'] },
  { monthIndex: 11, id: 'nature-dec', title: 'Northern Aurora', caption: 'Quiet stars & winter glow', palette: ['#1E3A52', '#35A88C', '#7D68C4'] },
];

// Deterministic seeded PRNG so each scene renders identically every time
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawRidge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  freq: number,
  seed: number,
  fill: string | CanvasGradient
) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * w;
    const y =
      baseY +
      Math.sin(t * Math.PI * freq + seed) * amp +
      Math.sin(t * Math.PI * freq * 2.3 + seed * 1.7) * (amp * 0.42) +
      Math.cos(t * Math.PI * freq * 4.7 + seed * 0.9) * (amp * 0.16);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSunGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  coreColor: string,
  haloColor: string
) {
  const glow = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 4.2);
  glow.addColorStop(0, hexToRgba(haloColor, 0.55));
  glow.addColorStop(0.38, hexToRgba(haloColor, 0.2));
  glow.addColorStop(1, hexToRgba(haloColor, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = coreColor;
  ctx.fill();
}

function drawPineRow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  count: number,
  minH: number,
  maxH: number,
  color: string,
  rand: () => number
) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = (i / Math.max(1, count - 1)) * w + (rand() - 0.5) * (w / count) * 0.9;
    const th = minH + rand() * (maxH - minH);
    const tw = th * (0.34 + rand() * 0.16);
    const y = baseY + (rand() - 0.5) * 18;
    ctx.beginPath();
    ctx.moveTo(x, y - th);
    ctx.lineTo(x - tw / 2, y);
    ctx.lineTo(x + tw / 2, y);
    ctx.closePath();
    ctx.fill();
    // second wider tier
    ctx.beginPath();
    ctx.moveTo(x, y - th * 0.68);
    ctx.lineTo(x - tw * 0.68, y + 8);
    ctx.lineTo(x + tw * 0.68, y + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, baseY + 6, w, h - baseY);
}

function applyPaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const rand = mulberry32(seed + 999);
  ctx.save();
  ctx.globalAlpha = 0.045;
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? '#FFFFFF' : '#18181B';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function renderNatureScene(monthIndex: number, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32((monthIndex + 1) * 7919);

  switch (monthIndex) {
    case 0: {
      // January — Misty Winter Peaks
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#4E6B8A');
      sky.addColorStop(0.52, '#A7BFD3');
      sky.addColorStop(1, '#E8EFF5');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.72, h * 0.28, w * 0.055, '#FFF8EE', '#F0D7BC');
      drawRidge(ctx, w, h, h * 0.56, h * 0.09, 2.4, 1.2, '#7E98B0');
      drawRidge(ctx, w, h, h * 0.65, h * 0.075, 2.8, 3.4, '#5B7894');
      // Soft valley fog band
      const fog = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.76);
      fog.addColorStop(0, 'rgba(235,242,248,0)');
      fog.addColorStop(0.5, 'rgba(235,242,248,0.48)');
      fog.addColorStop(1, 'rgba(235,242,248,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, h * 0.58, w, h * 0.2);

      drawRidge(ctx, w, h, h * 0.76, h * 0.06, 2.1, 5.1, '#3D5770');
      drawRidge(ctx, w, h, h * 0.87, h * 0.035, 1.8, 2.2, '#283B4E');

      // Gentle falling snow
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      for (let i = 0; i < 85; i++) {
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 1.5 + rand() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 1: {
      // February — Lavender Twilight
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#50426D');
      sky.addColorStop(0.45, '#9F7D9E');
      sky.addColorStop(0.75, '#E4B8A8');
      sky.addColorStop(1, '#F6DEC8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Crescent moon
      ctx.save();
      ctx.fillStyle = '#FFF5E8';
      ctx.beginPath();
      ctx.arc(w * 0.26, h * 0.26, w * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#715984';
      ctx.beginPath();
      ctx.arc(w * 0.278, h * 0.248, w * 0.042, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle twilight stars
      ctx.fillStyle = 'rgba(255,250,240,0.65)';
      for (let i = 0; i < 42; i++) {
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h * 0.45, 1 + rand() * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawRidge(ctx, w, h, h * 0.62, h * 0.075, 1.9, 0.7, '#8E6D8E');
      drawRidge(ctx, w, h, h * 0.73, h * 0.06, 2.2, 2.9, '#614A6B');
      drawRidge(ctx, w, h, h * 0.84, h * 0.045, 1.5, 4.4, '#3D2F47');
      drawPineRow(ctx, w, h, h * 0.91, 22, h * 0.06, h * 0.14, '#2A2033', rand);
      break;
    }

    case 2: {
      // March — Spring Valley Mist
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#96B8AA');
      sky.addColorStop(0.5, '#D4E4D1');
      sky.addColorStop(1, '#F3EEDB');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.5, h * 0.34, w * 0.06, '#FFFBF0', '#F0E3BC');
      drawRidge(ctx, w, h, h * 0.56, h * 0.06, 1.8, 1.9, '#95B594');
      drawRidge(ctx, w, h, h * 0.67, h * 0.055, 2.2, 4.2, '#6E9670');
      const mist = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.78);
      mist.addColorStop(0, 'rgba(244,244,230,0)');
      mist.addColorStop(0.5, 'rgba(244,244,230,0.45)');
      mist.addColorStop(1, 'rgba(244,244,230,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.62, w, h * 0.18);
      drawRidge(ctx, w, h, h * 0.77, h * 0.05, 1.6, 2.7, '#4B7451');
      drawRidge(ctx, w, h, h * 0.87, h * 0.03, 1.3, 5.5, '#33523A');
      break;
    }

    case 3: {
      // April — Blossom Breeze
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#9EB8CC');
      sky.addColorStop(0.45, '#E9CFD6');
      sky.addColorStop(1, '#FBF0EE');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.3, h * 0.32, w * 0.06, '#FFF8F4', '#F5CBD4');
      drawRidge(ctx, w, h, h * 0.68, h * 0.06, 2.1, 3.1, '#B3BEC9');
      drawRidge(ctx, w, h, h * 0.78, h * 0.045, 1.7, 1.4, '#8A9FA3');
      drawRidge(ctx, w, h, h * 0.88, h * 0.03, 1.5, 4.9, '#6C8A75');

      // Arching sakura branch from top-right
      ctx.save();
      ctx.strokeStyle = '#4B3A3D';
      ctx.lineWidth = Math.max(8, w * 0.011);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 1.02, h * 0.18);
      ctx.quadraticCurveTo(w * 0.74, h * 0.24, w * 0.5, h * 0.38);
      ctx.stroke();

      ctx.lineWidth = Math.max(5, w * 0.006);
      ctx.beginPath();
      ctx.moveTo(w * 0.79, h * 0.23);
      ctx.quadraticCurveTo(w * 0.68, h * 0.16, w * 0.58, h * 0.13);
      ctx.stroke();

      const clusters = [
        [0.52, 0.37], [0.58, 0.32], [0.65, 0.28], [0.73, 0.23], [0.82, 0.21],
        [0.9, 0.18], [0.64, 0.15], [0.58, 0.13], [0.71, 0.19], [0.76, 0.29],
      ];
      for (const [cx, cy] of clusters) {
        for (let b = 0; b < 9; b++) {
          const px = cx * w + (rand() - 0.5) * w * 0.085;
          const py = cy * h + (rand() - 0.5) * h * 0.065;
          const rad = w * (0.01 + rand() * 0.018);
          ctx.fillStyle = rand() > 0.35 ? 'rgba(244,193,205,0.88)' : 'rgba(218,136,156,0.78)';
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Drifting petals
      for (let i = 0; i < 36; i++) {
        ctx.save();
        ctx.translate(rand() * w, rand() * h * 0.85);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(245,198,209,0.85)' : 'rgba(255,235,238,0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7 + rand() * 6, 3.5 + rand() * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 4: {
      // May — Emerald Lake
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.58);
      sky.addColorStop(0, '#7AA8A5');
      sky.addColorStop(0.58, '#C8DFD8');
      sky.addColorStop(1, '#F3E5C8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.52, h * 0.42, w * 0.055, '#FFF8E8', '#E9CFA0');
      drawRidge(ctx, w, h * 0.58, h * 0.46, h * 0.08, 2.3, 1.1, '#58827D');
      drawRidge(ctx, w, h * 0.58, h * 0.51, h * 0.05, 3.1, 4.3, '#2F5C58');

      // Mirror lake below horizon
      const water = ctx.createLinearGradient(0, h * 0.58, 0, h);
      water.addColorStop(0, '#96BBB3');
      water.addColorStop(0.5, '#3F7D78');
      water.addColorStop(1, '#1E4A47');
      ctx.fillStyle = water;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);

      // Soft sun shimmer lines
      ctx.fillStyle = 'rgba(255,244,218,0.45)';
      for (let i = 0; i < 24; i++) {
        const y = h * 0.6 + (i / 24) * h * 0.36;
        const rw = (1 - i / 28) * w * 0.24 * (0.6 + rand() * 0.6);
        ctx.fillRect(w * 0.52 - rw / 2, y, rw, 2 + rand() * 2);
      }

      drawPineRow(ctx, w * 0.32, h, h * 0.9, 10, h * 0.08, h * 0.22, '#1A3835', rand);
      break;
    }

    case 5: {
      // June — Coastal Horizon
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      sky.addColorStop(0, '#448FB2');
      sky.addColorStop(0.65, '#9BD1DE');
      sky.addColorStop(1, '#F6E7CF');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.66, h * 0.33, w * 0.06, '#FFFDF4', '#F8DFB4');

      // Soft horizon clouds
      ctx.fillStyle = 'rgba(255,252,246,0.52)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(w * (0.1 + i * 0.14), h * (0.24 + (i % 2) * 0.07), w * 0.09, h * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layered ocean waves
      drawRidge(ctx, w, h, h * 0.54, h * 0.014, 3.0, 0.4, '#2E7FA0');
      drawRidge(ctx, w, h, h * 0.65, h * 0.022, 2.4, 2.1, '#2B8EB0');
      drawRidge(ctx, w, h, h * 0.77, h * 0.028, 1.9, 4.7, '#64B2C7');
      drawRidge(ctx, w, h, h * 0.87, h * 0.025, 1.6, 1.3, '#E8F3F5');
      drawRidge(ctx, w, h, h * 0.91, h * 0.022, 1.5, 1.5, '#EBD1AA');
      break;
    }

    case 6: {
      // July — Golden Dunes
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#5E8CA8');
      sky.addColorStop(0.55, '#BFD3D6');
      sky.addColorStop(1, '#F6DFC0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.25, h * 0.29, w * 0.062, '#FFF8E5', '#F7D099');

      // Sculpted dune layers
      drawRidge(ctx, w, h, h * 0.56, h * 0.075, 1.5, 0.9, '#E4BA82');
      drawRidge(ctx, w, h, h * 0.66, h * 0.085, 1.8, 2.7, '#D49856');
      const d3 = ctx.createLinearGradient(0, h * 0.68, w, h);
      d3.addColorStop(0, '#C57B3E');
      d3.addColorStop(1, '#A65B28');
      drawRidge(ctx, w, h, h * 0.78, h * 0.07, 1.4, 5.1, d3);
      drawRidge(ctx, w, h, h * 0.88, h * 0.045, 1.2, 3.6, '#7E421B');
      break;
    }

    case 7: {
      // August — Sunlit Meadow
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#6B9CC4');
      sky.addColorStop(0.65, '#B7D4E8');
      sky.addColorStop(1, '#F2EBD5');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.78, h * 0.24, w * 0.058, '#FFFDF0', '#F5DF9E');

      // Rolling hills
      drawRidge(ctx, w, h, h * 0.58, h * 0.055, 1.8, 0.5, '#99B886');
      drawRidge(ctx, w, h, h * 0.69, h * 0.06, 1.4, 3.2, '#6C9467');
      drawRidge(ctx, w, h, h * 0.8, h * 0.05, 1.7, 5.8, '#C9A23E');
      drawRidge(ctx, w, h, h * 0.9, h * 0.035, 1.2, 2.1, '#9E7B26');

      // Tiny sunlit wildflower flecks
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = rand() > 0.35 ? 'rgba(255,244,196,0.78)' : 'rgba(240,185,68,0.85)';
        ctx.beginPath();
        ctx.arc(rand() * w, h * 0.78 + rand() * h * 0.2, 2 + rand() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 8: {
      // September — Red Canyon Mesa
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#445C73');
      sky.addColorStop(0.55, '#9A8890');
      sky.addColorStop(1, '#EBB894');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.5, h * 0.45, w * 0.075, '#FFF0DC', '#F09F6D');

      // Flat-topped mesas
      ctx.fillStyle = '#B8694B';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.62);
      ctx.lineTo(w * 0.14, h * 0.62);
      ctx.lineTo(w * 0.22, h * 0.46);
      ctx.lineTo(w * 0.38, h * 0.46);
      ctx.lineTo(w * 0.44, h * 0.66);
      ctx.lineTo(w * 0.62, h * 0.66);
      ctx.lineTo(w * 0.69, h * 0.49);
      ctx.lineTo(w * 0.87, h * 0.49);
      ctx.lineTo(w * 0.94, h * 0.64);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      drawRidge(ctx, w, h, h * 0.72, h * 0.045, 2.0, 2.2, '#994732');
      drawRidge(ctx, w, h, h * 0.84, h * 0.035, 1.5, 4.9, '#6B2F21');
      break;
    }

    case 9: {
      // October — Autumn Maple Ridge
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#5E5368');
      sky.addColorStop(0.55, '#BD8B84');
      sky.addColorStop(1, '#F2CCA3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.34, h * 0.36, w * 0.06, '#FFF6E8', '#F2B87D');
      drawRidge(ctx, w, h, h * 0.56, h * 0.07, 2.2, 1.7, '#CE8248');
      drawRidge(ctx, w, h, h * 0.67, h * 0.065, 2.5, 4.1, '#B84D27');
      drawRidge(ctx, w, h, h * 0.78, h * 0.055, 2.0, 0.8, '#8E371C');
      drawRidge(ctx, w, h, h * 0.88, h * 0.04, 1.7, 3.3, '#542115');

      // Floating autumn leaves
      for (let i = 0; i < 30; i++) {
        ctx.save();
        ctx.translate(rand() * w, rand() * h * 0.8);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(222,146,65,0.75)' : 'rgba(184,77,39,0.75)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7 + rand() * 5, 3 + rand() * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 10: {
      // November — Pine Fog & Dusk
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      sky.addColorStop(0, '#4E6263');
      sky.addColorStop(0.55, '#A9B2AC');
      sky.addColorStop(1, '#E6C3AA');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawSunGlow(ctx, w * 0.62, h * 0.44, w * 0.055, '#FFF3E6', '#E3B496');
      drawPineRow(ctx, w, h, h * 0.64, 34, h * 0.08, h * 0.16, '#647A72', rand);
      const haze = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.78);
      haze.addColorStop(0, 'rgba(232,226,216,0)');
      haze.addColorStop(0.55, 'rgba(232,226,216,0.45)');
      haze.addColorStop(1, 'rgba(232,226,216,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, h * 0.56, w, h * 0.24);
      drawPineRow(ctx, w, h, h * 0.79, 26, h * 0.1, h * 0.2, '#395248', rand);
      drawPineRow(ctx, w, h, h * 0.93, 18, h * 0.12, h * 0.24, '#1F302A', rand);
      break;
    }

    default: {
      // December — Northern Aurora
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0E1B2B');
      sky.addColorStop(0.58, '#1E3A52');
      sky.addColorStop(1, '#2B4C5E');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Crisp stars
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = `rgba(255,252,245,${(0.3 + rand() * 0.7).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h * 0.68, 1 + rand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing aurora ribbons
      const ribbon1 = ctx.createLinearGradient(0, h * 0.14, w, h * 0.55);
      ribbon1.addColorStop(0, 'rgba(53,168,140,0)');
      ribbon1.addColorStop(0.35, 'rgba(53,168,140,0.52)');
      ribbon1.addColorStop(0.7, 'rgba(125,104,196,0.45)');
      ribbon1.addColorStop(1, 'rgba(125,104,196,0)');
      ctx.save();
      ctx.filter = 'blur(26px)';
      ctx.strokeStyle = ribbon1;
      ctx.lineWidth = h * 0.14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-w * 0.1, h * 0.42);
      ctx.bezierCurveTo(w * 0.25, h * 0.14, w * 0.65, h * 0.5, w * 1.1, h * 0.2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(104,224,186,0.34)';
      ctx.lineWidth = h * 0.08;
      ctx.beginPath();
      ctx.moveTo(-w * 0.05, h * 0.34);
      ctx.bezierCurveTo(w * 0.35, h * 0.48, w * 0.7, h * 0.14, w * 1.05, h * 0.32);
      ctx.stroke();
      ctx.restore();

      // Snow-dusted pine peaks
      drawRidge(ctx, w, h, h * 0.72, h * 0.08, 2.4, 2.6, '#142636');
      drawPineRow(ctx, w, h, h * 0.87, 28, h * 0.07, h * 0.17, '#0B1621', rand);
      break;
    }
  }

  applyPaperGrain(ctx, w, h, monthIndex * 101);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Could not render nature artwork.'));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Generates all 12 seasonal Nature 2027 fine-art scenes on-device as PhotoItems
 * plus matching minimal captions. 100% private and offline-capable.
 */
export async function generateNatureCalendar(): Promise<{
  photos: PhotoItem[];
  monthCaptions: Record<number, string>;
}> {
  const MAIN_W = 1440;
  const MAIN_H = 1200;
  const THUMB_W = 560;
  const THUMB_H = Math.round((THUMB_W * MAIN_H) / MAIN_W);

  const photos: PhotoItem[] = [];
  const monthCaptions: Record<number, string> = {};

  for (const scene of NATURE_SCENES) {
    const mainCanvas = renderNatureScene(scene.monthIndex, MAIN_W, MAIN_H);
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = THUMB_W;
    thumbCanvas.height = THUMB_H;
    const tCtx = thumbCanvas.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = 'high';
      tCtx.drawImage(mainCanvas, 0, 0, THUMB_W, THUMB_H);
    }

    const [blob, thumbBlob] = await Promise.all([
      canvasToBlob(mainCanvas, 0.9),
      canvasToBlob(thumbCanvas, 0.84),
    ]);

    photos.push({
      id: `${scene.id}-${Date.now()}`,
      monthIndex: scene.monthIndex,
      order: 0,
      fileName: `${scene.title}.jpg`,
      mimeType: 'image/jpeg',
      width: MAIN_W,
      height: MAIN_H,
      blob,
      thumbBlob,
      url: URL.createObjectURL(blob),
      thumbUrl: URL.createObjectURL(thumbBlob),
      crop: {
        cx: 0.5,
        cy: 0.5,
        zoom: 1,
        rotation: 0,
        source: 'center',
        faceCount: 0,
      },
      createdAt: Date.now() + scene.monthIndex,
      palette: scene.palette,
      isPreset: true,
      presetId: scene.id,
    });

    monthCaptions[scene.monthIndex] = scene.caption;
  }

  return { photos, monthCaptions };
}

/**
 * Helper to apply Nature captions cleanly without wiping user-authored special dates.
 */
export function mergeNatureCaptions(months: MonthData[], captions: Record<number, string>): MonthData[] {
  return months.map((m) => ({
    ...m,
    layoutId: undefined,
    caption: captions[m.monthIndex] ?? m.caption,
  }));
}
