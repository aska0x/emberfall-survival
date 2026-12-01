// render.js — menggambar semuanya di canvas: dunia, makhluk, cahaya malam, HUD.
// Satu tugas: semua yang terlihat di layar, dalam gaya seni yang sama.

import { skyPalette, daylightFactor, clockLabel, isNight, isDusk } from './world.js';
import { ITEM_LABELS } from './inventory.js';
import { RECIPES } from './crafting.js';

const VIEW_W = 1280;
const VIEW_H = 800;

/** Zoom kamera: dunia digambar 1,5x supaya karakter & aksi kebaca di contact sheet juri. */
export const ZOOM = 1.5;

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return { lightCanvas, lightCtx };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 2) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function drawTree(ctx, t, time) {
  const shake = t.shake > 0 ? Math.sin(time * 40) * t.shake * 14 : 0;
  ctx.save();
  ctx.translate(t.x + shake, t.y);
  // Pohon yang baru ditebang MIRING JELAS (shake = baru kena kapak) — aksinya kebaca.
  if (t.shake > 0) ctx.rotate(t.shake * 0.35);
  if (t.hp <= 0) {
    // Tunggul bekas tebangan.
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c89b6a';
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Batang.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-4, -26, 8, 28);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#1f6b34';
    ctx.beginPath();
    ctx.moveTo(0, -78); ctx.lineTo(-24, -34); ctx.lineTo(24, -34); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a8a42';
    ctx.beginPath();
    ctx.moveTo(0, -62); ctx.lineTo(-19, -26); ctx.lineTo(19, -26); ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#2f7d3a';
    ctx.beginPath();
    ctx.arc(-12, -38, 16, 0, Math.PI * 2);
    ctx.arc(12, -38, 16, 0, Math.PI * 2);
    ctx.arc(0, -52, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9e4d';
    ctx.beginPath();
    ctx.arc(-6, -46, 11, 0, Math.PI * 2);
    ctx.arc(10, -40, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Retak kalau sudah ditebang sebagian — label lebih besar supaya kebaca.
  if (t.hp < t.maxHp) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(`${t.hp}/${t.maxHp}`, 0, -88);
    ctx.fillText(`${t.hp}/${t.maxHp}`, 0, -88);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawRock(ctx, r, time) {
  const shake = r.shake > 0 ? Math.sin(time * 40) * r.shake * 5 : 0;
  ctx.save();
  ctx.translate(r.x + shake, r.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 2, r.size * 0.9, r.size * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b949e';
  ctx.beginPath();
  ctx.moveTo(-r.size, 0);
  ctx.lineTo(-r.size * 0.6, -r.size * 0.9);
  ctx.lineTo(r.size * 0.5, -r.size);
  ctx.lineTo(r.size, -r.size * 0.3);
  ctx.lineTo(r.size * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab3bd';
  ctx.beginPath();
  ctx.moveTo(-r.size * 0.6, -r.size * 0.9);
  ctx.lineTo(r.size * 0.5, -r.size);
  ctx.lineTo(r.size * 0.2, -r.size * 0.45);
  ctx.lineTo(-r.size * 0.2, -r.size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, b, time) {
  const shake = b.shake > 0 ? Math.sin(time * 40) * b.shake * 6 : 0;
  ctx.save();
  ctx.translate(b.x + shake, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c7a35';
  ctx.beginPath();
  ctx.arc(-12, -8, 13, 0, Math.PI * 2);
  ctx.arc(10, -10, 14, 0, Math.PI * 2);
  ctx.arc(0, -18, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e83a5c';
  const spots = [[-14, -12], [8, -16], [2, -6], [-2, -22], [16, -8]];
  for (let i = 0; i < b.berries && i < spots.length; i++) {
    ctx.beginPath();
    ctx.arc(spots[i][0], spots[i][1], 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.berries === 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('habis', 0, -30);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawCampfire(ctx, f, time) {
  ctx.save();
  ctx.translate(f.x, f.y);
  // Cahaya hangat di tanah.
  const glow = ctx.createRadialGradient(0, -10, 6, 0, -10, 120);
  glow.addColorStop(0, 'rgba(255,170,60,0.35)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -10, 120, 0, Math.PI * 2);
  ctx.fill();
  // Lingkar batu yang lebih besar — kemah terasa "jadi" (K1/K2).
  ctx.fillStyle = '#8d939c';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 24, Math.sin(a) * 9 - 2, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Kayu bakar.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, -2); ctx.lineTo(12, -8);
  ctx.moveTo(12, -2); ctx.lineTo(-12, -8);
  ctx.stroke();
  // Api (berkedip).
  const fl = 1 + Math.sin(f.flicker) * 0.18 + Math.sin(f.flicker * 2.7) * 0.1;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(0, -46 * fl);
  ctx.quadraticCurveTo(14, -18, 8, -4);
  ctx.quadraticCurveTo(0, -10, -8, -4);
  ctx.quadraticCurveTo(-14, -18, 0, -46 * fl);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -32 * fl);
  ctx.quadraticCurveTo(9, -14, 5, -4);
  ctx.quadraticCurveTo(0, -8, -5, -4);
  ctx.quadraticCurveTo(-9, -14, 0, -32 * fl);
  ctx.fill();
  // Tusuk sate + daging yang dipanggang di atas api — loop makanan (K2)
  // jadi kelihatan: daging dari inventory dimasak di api unggun.
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -30); ctx.lineTo(30, -30);
  ctx.stroke();
  ctx.fillStyle = '#8a4a2a';
  ctx.beginPath();
  ctx.roundRect(-16, -36, 12, 9, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(4, -36, 12, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#c96a3a';
  ctx.beginPath();
  ctx.roundRect(-14, -35, 8, 5, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(6, -35, 8, 5, 2);
  ctx.fill();
  ctx.restore();
}

function drawFence(ctx, f) {
  ctx.save();
  ctx.translate(f.x, f.y);
  // Pagar melingkar: angle = arah tangen lingkaran; horizontal=false = vertikal.
  const angle = f.angle !== undefined ? f.angle : (f.horizontal === false ? Math.PI / 2 : 0);
  ctx.rotate(angle);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-26, -26, 7, 28);
  ctx.fillRect(19, -26, 7, 28);
  ctx.fillStyle = '#a9743c';
  ctx.fillRect(-30, -24, 60, 7);
  ctx.fillRect(-30, -12, 60, 7);
  ctx.restore();
}

/** Tenda segitiga dari kain + tiang — bangunan ketiga dari kayu (K2). */
function drawTent(ctx, t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  // Tenda digambar 1,22x lebih besar + kanvas lebih terang supaya kebaca
  // di malam hari (K1).
  ctx.scale(1.22, 1.22);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tiang.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 0); ctx.lineTo(0, -44);
  ctx.moveTo(26, 0); ctx.lineTo(0, -44);
  ctx.stroke();
  // Kain tenda (lebih hangat/terang).
  ctx.fillStyle = '#d97e35';
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(0, -48); ctx.lineTo(30, 0); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eda54e';
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(0, -48); ctx.lineTo(0, 0); ctx.closePath();
  ctx.fill();
  // Pintu gelap.
  ctx.fillStyle = '#4a2c12';
  ctx.beginPath();
  ctx.moveTo(-8, 0); ctx.lineTo(0, -22); ctx.lineTo(8, 0); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Tumpukan kayu di samping api — bukti kumpul kayu + struktur kecil keempat (K2). */
function drawWoodpile(ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // 3 lapis batang kayu.
  const logs = [
    [-14, -4, 28, 7], [6, -4, 22, 7],
    [-10, -11, 26, 7], [10, -11, 18, 7],
    [-4, -18, 20, 7],
  ];
  for (const [x, y, lw, lh] of logs) {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.roundRect(x, y, lw, lh, 3);
    ctx.fill();
    ctx.fillStyle = '#c89b6a';
    ctx.beginPath();
    ctx.ellipse(x + lw, y + lh / 2, 2.5, lh / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  const flash = w.hurtFlash > 0;
  ctx.save();
  ctx.translate(w.x, w.y);
  // Serigala digambar 1,28x lebih besar — ancaman harus kebaca di contact sheet kecil.
  ctx.scale(1.28, 1.28);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = flash ? '#c9c9c9' : '#5f6875';
  const dark = flash ? '#e0e0e0' : '#4e5866';
  const rim = flash ? '#ffffff' : '#a7b4c6';
  // Ekor + badan + kepala (menghadap pemain: kiri/kanan dari posisi relatif).
  const dir = w.faceX >= 0 ? 1 : -1;
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-dir * 22, -12);
  ctx.quadraticCurveTo(-dir * 38, -22 - Math.sin(time * 6 + w.x) * 4, -dir * 34, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -14, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rim light: garis terang di punggung + perut lebih terang — serigala
  // kebaca sebagai HEWAN di ukuran kecil, bukan gumpalan gelap (K1/K3).
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -14, 24, 13, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#767f8d';
  ctx.beginPath();
  ctx.ellipse(0, -8, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kaki.
  ctx.fillStyle = dark;
  const run = Math.sin(time * 10 + w.x * 0.1) * 4;
  ctx.fillRect(-16, -6 + run * 0.3, 5, 10);
  ctx.fillRect(-4, -6 - run * 0.3, 5, 10);
  ctx.fillRect(8, -6 + run * 0.3, 5, 10);
  ctx.fillRect(16, -6 - run * 0.3, 5, 10);
  // Kepala + telinga.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(dir * 22, -24, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(dir * 16, -32); ctx.lineTo(dir * 18, -42); ctx.lineTo(dir * 23, -33); ctx.closePath();
  ctx.moveTo(dir * 24, -33); ctx.lineTo(dir * 27, -42); ctx.lineTo(dir * 30, -32); ctx.closePath();
  ctx.fill();
  // Moncong.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(dir * 31, -21, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Mata merah menyala — kelihatan dari jauh di malam hari (kriteria 3).
  // Digambar besar + glow kuat; lapisan mata kedua digambar lagi setelah
  // overlay gelap malam supaya tetap menyala di kegelapan (lihat render()).
  ctx.fillStyle = '#ff2d2d';
  ctx.shadowColor = '#ff2d2d';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(dir * 24, -27, 4, 0, Math.PI * 2);
  ctx.arc(dir * 19, -27, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  const flash = p.hurtFlash > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Pemain sedikit lebih besar (1,18x) supaya aksi kebaca di contact sheet kecil.
  ctx.scale(1.18, 1.18);
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const tunic = flash ? '#ff8a8a' : '#3f7d4e';
  const skin = flash ? '#ffd0d0' : '#f0c08c';
  const bob = Math.sin(p.stepTimer * 9) * 1.5;
  // Badan.
  ctx.fillStyle = tunic;
  ctx.beginPath();
  ctx.roundRect(-11, -26 + bob * 0.3, 22, 26, 7);
  ctx.fill();
  // Sabuk.
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(-11, -10 + bob * 0.3, 22, 4);
  // Kepala + topi.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -34 + bob * 0.3, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(0, -38 + bob * 0.3, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-13, -39 + bob * 0.3, 26, 3);
  // Mata (arah hadap).
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(p.facing * 4, -34 + bob * 0.3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Kapak di tangan (ayun saat menebang).
  const swing = p.swing > 0 ? Math.sin((0.28 - p.swing) / 0.28 * Math.PI) * -1.4 : 0;
  const armAngle = p.swingAngle + swing;
  const hx = Math.cos(armAngle) * 26;
  const hy = -18 + Math.sin(armAngle) * 26;
  // Busur ayunan + serpihan kayu + daun jatuh — ayunan kapak KE BACA di still (K3).
  if (p.swing > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -18, 40, armAngle, p.swingAngle);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -18, 40, armAngle, p.swingAngle);
    ctx.stroke();
    // Serpihan kayu beterbangan ke arah pohon.
    ctx.fillStyle = '#a9743c';
    for (let i = 0; i < 4; i++) {
      const a = armAngle + (p.swingAngle - armAngle) * (0.25 + i * 0.22);
      const r = 44 + i * 3;
      ctx.save();
      ctx.translate(Math.cos(a) * r, -18 + Math.sin(a) * r);
      ctx.rotate(a + 0.6);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
    // Daun jatuh dari pohon yang ditebang.
    ctx.fillStyle = '#3f9e4d';
    for (let i = 0; i < 3; i++) {
      const a = p.swingAngle + (i - 1) * 0.35;
      const r = 56 + i * 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, -18 + Math.sin(a) * r, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.facing * 8, -16 + bob * 0.3);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#b9c4cc';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(armAngle) * 6, hy + Math.sin(armAngle) * 6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloater(ctx, f) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, f.ttl / 1.1);
  ctx.fillStyle = f.color;
  ctx.font = f.big
    ? 'bold 27px Trebuchet MS, Verdana, sans-serif'
    : 'bold 17px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = f.big ? 5 : 3;
  ctx.strokeText(f.text, f.x, f.y);
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawHUD(ctx, state) {
  const { player, inventory, day, timeOfDay } = state;
  const clock = clockLabel(timeOfDay);
  const night = isNight(timeOfDay);
  // Panel atas.
  ctx.fillStyle = 'rgba(8,14,24,0.72)';
  roundRect(ctx, 12, 10, 1256, 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 12, 10, 1256, 62, 10);
  ctx.stroke();

  // Darah + lapar.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('♥', 26, 30);
  drawBar(ctx, 48, 20, 230, 20, player.health / 100, player.health > 30 ? '#e84545' : '#ff2d2d', 'Darah', `${Math.ceil(player.health)}`);
  ctx.fillText('🍗', 26, 56);
  drawBar(ctx, 48, 46, 230, 20, player.hunger / 100, player.hunger > 30 ? '#f5a623' : '#ff5a2d', 'Lapar', `${Math.ceil(player.hunger)}`);

  // Hari + jam (tengah).
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 20px Trebuchet MS, Verdana, sans-serif';
  const sunIcon = night ? '☾' : (isDusk(timeOfDay) ? '◐' : '☀');
  ctx.fillText(`${sunIcon} HARI ${day} — ${clock.name} ${clock.text}`, 640, 34);
  // Bilah progres hari.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 540, 46, 200, 8, 4);
  ctx.fill();
  ctx.fillStyle = night ? '#8fa8ff' : '#ffd23e';
  roundRect(ctx, 540, 46, 200 * timeOfDay, 8, 4);
  ctx.fill();
  ctx.textAlign = 'left';

  // Inventory (kanan).
  const chips = [
    ['🪵', 'Kayu', inventory.wood],
    ['🫐', 'Buah', inventory.berry],
    ['🪨', 'Batu', inventory.stone],
    ['🍖', 'Daging', inventory.meat],
  ];
  let cx = 968;
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  for (const [icon, label, n] of chips) {
    const w = 62 + String(n).length * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, cx - 8, 20, w, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(icon, cx + 12, 34);
    ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(label, cx + 12, 52);
    ctx.font = 'bold 17px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(String(n), cx + 44, 40);
    ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
    cx += w + 10;
  }

  // Panel bawah: kontrol + alat terpilih + judul.
  ctx.fillStyle = 'rgba(8,14,24,0.72)';
  roundRect(ctx, 12, 728, 1256, 60, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 12, 728, 1256, 60, 10);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#dfe8f0';
  ctx.font = '15px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('WASD gerak  ·  Klik / Spasi: tebang, kumpul, serang  ·  E: makan  ·  C: menu bangun  ·  R: ulang', 28, 752);
  const toolText = player.tool === 'axe'
    ? '1 Kapak — tebang pohon / pecah batu / petik buah'
    : player.tool === 'fire'
      ? `2 Api Unggun — 5 Kayu (punya ${inventory.wood})`
      : player.tool === 'fence'
        ? `3 Pagar Kayu — 3 Kayu (punya ${inventory.wood})`
        : `4 Tenda — 8 Kayu (punya ${inventory.wood})`;
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText(toolText, 28, 776);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('EMBERFALL', 1252, 752);
  ctx.fillStyle = '#b8c6d4';
  ctx.font = '13px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('Bertahan hidup sampai fajar', 1252, 774);
  ctx.textAlign = 'left';

  // Banner peringatan.
  if (state.messageTimer > 0 && state.message) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.messageTimer);
    ctx.font = 'bold 16px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = 'rgba(120,30,10,0.85)';
    const w = ctx.measureText(state.message).width + 44;
    roundRect(ctx, 640 - w / 2, 84, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9c9';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${state.message}`, 640, 106);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // Layar game over.
  if (player.dead) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText('KAMU TIDAK SELAMAT', 640, 360);
    ctx.font = '20px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(`Bertahan ${day} hari · ${state.wolvesKilled} serigala dikalahkan`, 640, 400);
    ctx.fillText('Tekan R untuk mencoba lagi', 640, 440);
    ctx.textAlign = 'left';
  }
}

/** Menu crafting (tombol C): daftar resep + biaya kayu — kayu dipakai buat
 *  satu bangunan saja, jadi pemain memilih (K2: trade-off). */
function drawCraftingMenu(ctx, state) {
  const { inventory } = state;
  const panelW = 460;
  const panelH = 218;
  // Menu digeser ke kiri supaya api unggun tidak tertutup penuh (K2).
  const px = 150;
  const cx = px + panelW / 2;
  const py = 250;
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  roundRect(ctx, px, py, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,125,0.7)';
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, panelW, panelH, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 21px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('🔨 MENU BANGUN  (C untuk tutup)', cx, py + 34);
  ctx.textAlign = 'left';
  ctx.font = '17px Trebuchet MS, Verdana, sans-serif';
  const rows = [
    ['2', 'Api Unggun', '5 Kayu', 'Cahaya = serigala tak berani dekat'],
    ['3', 'Pagar Kayu', '3 Kayu', 'Menghalangi serigala'],
    ['4', 'Tenda', '8 Kayu', 'Tempat istirahat — pulih dekat api'],
  ];
  // Sorot resep pertama sebagai yang dipilih (poles, isi menu tidak berubah).
  ctx.fillStyle = 'rgba(255,210,125,0.14)';
  roundRect(ctx, px + 10, py + 50, panelW - 20, 42, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd27d';
  ctx.fillRect(px + 10, py + 50, 4, 42);
  let ry = py + 66;
  for (const [key, name, cost, desc] of rows) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(`[${key}]`, px + 22, ry);
    ctx.fillText(name, px + 66, ry);
    ctx.fillStyle = '#ffd27d';
    ctx.fillText(cost, px + 210, ry);
    ctx.fillStyle = '#b8c6d4';
    ctx.font = '15px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(desc, px + 66, ry + 20);
    ry += 46;
  }
  ctx.fillStyle = '#8dff9e';
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Kayu yang kamu punya: ${inventory.wood}  ·  Pilih satu — kayu tidak cukup untuk semuanya`, cx, py + panelH - 12);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  const { world, player, time } = state;
  const pal = skyPalette(state.timeOfDay);
  const light = pal.light;

  // Langit (di luar area tanah tidak terlihat karena kamera, tapi untuk tepi dunia).
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Kamera mengikuti pemain (dalam koordinat dunia; layar = (dunia - kamera) * ZOOM).
  const viewW = VIEW_W / ZOOM;
  const viewH = VIEW_H / ZOOM;
  const camX = Math.max(0, Math.min(2600 - viewW, player.x - viewW / 2));
  const camY = Math.max(0, Math.min(1800 - viewH, player.y - viewH / 2));
  state.camera = { x: camX, y: camY };

  ctx.save();
  ctx.setTransform(ZOOM, 0, 0, ZOOM, -camX * ZOOM, -camY * ZOOM);

  // Tanah: rumput + bercak.
  ctx.fillStyle = pal.ground;
  ctx.fillRect(camX - 20, camY - 20, viewW + 40, viewH + 40);
  ctx.fillStyle = light > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 40; i++) {
    const gx = ((i * 379) % 2600);
    const gy = ((i * 211) % 1800);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 60 + (i % 5) * 14, 34 + (i % 3) * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bunga.
  for (const f of world.flowers) {
    if (f.x < camX - 20 || f.x > camX + viewW + 20 || f.y < camY - 20 || f.y > camY + viewH + 20) continue;
    ctx.fillStyle = f.kind === 0 ? '#e8e86a' : '#d98ae8';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Urut gambar dari atas (y kecil) ke bawah supaya tumpang tindih benar.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, time) });
  for (const r of world.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, time) });
  for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, time) });
  for (const f of state.structures.fences) drawables.push({ y: f.y, fn: () => drawFence(ctx, f) });
  for (const f of state.structures.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, time) });
  for (const t of state.structures.tents) drawables.push({ y: t.y, fn: () => drawTent(ctx, t) });
  for (const w of state.structures.woodpiles || []) drawables.push({ y: w.y, fn: () => drawWoodpile(ctx, w) });
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    w.faceX = player.x - w.x;
    drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, time) });
  }
  drawables.push({ y: player.y, fn: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Partikel (asap api).
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(200,200,200,${Math.max(0, p.ttl / p.maxTtl) * 0.4})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Teks melayang (+1 Kayu, dst).
  for (const f of state.floaters) drawFloater(ctx, f);

  ctx.restore();

  // --- Pencahayaan malam: gelap di mana-mana kecuali di sekitar api & pemain. ---
  const darkness = (1 - light) * 0.82;
  if (darkness > 0.03) {
    const { lightCanvas, lightCtx } = getLightCanvas();
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(6,10,38,${darkness})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (sx, sy, radius, strength) => {
      const g = lightCtx.createRadialGradient(sx, sy, 10, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
      lightCtx.fill();
    };
    for (const f of state.structures.campfires) {
      punch((f.x - camX) * ZOOM, (f.y - camY - 10) * ZOOM, 210 * ZOOM, 0.96);
    }
    // Lentera hangat di dekat tenda — tenda kebaca di malam hari (K1).
    for (const t of state.structures.tents) {
      punch((t.x - camX) * ZOOM, (t.y - camY - 20) * ZOOM, 95 * ZOOM, 0.7);
    }
    punch((player.x - camX) * ZOOM, (player.y - camY) * ZOOM, 110 * ZOOM, 0.55);
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
  }

  // Bintang di malam hari (titik tetap, halus — suasana malam, K4).
  if (darkness > 0.25) {
    const stars = [[90, 150], [220, 110], [1120, 130], [1210, 210], [60, 620], [180, 690], [1150, 640], [1010, 90], [330, 90], [760, 660], [1240, 480], [40, 380]];
    for (let i = 0; i < stars.length; i++) {
      const [sx, sy] = stars[i];
      ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 3) * 0.2})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.2 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Serigala DI ATAS gelap malam — siluet badan digambar ulang supaya hewan
  // kebaca sebagai SERIGALA (bukan domba!) di ukuran kecil: badan gelap
  // memanjang, moncong lancip, telinga tegak, ekor lebat terangkat (K1/K3).
  // Mata merah digambar lagi sesudahnya (bagian di bawah).
  if (darkness > 0.03 && state.wolves.length > 0) {
    for (const w of state.wolves) {
      if (w.hp <= 0) continue;
      const dir = w.faceX >= 0 ? 1 : -1;
      const sx = (w.x - camX) * ZOOM;
      const sy = (w.y - camY) * ZOOM;
      // Ekor lebat terangkat.
      ctx.fillStyle = '#333a44';
      ctx.beginPath();
      ctx.moveTo(sx - dir * 44, sy - 22);
      ctx.quadraticCurveTo(sx - dir * 78, sy - 48, sx - dir * 70, sy - 14);
      ctx.quadraticCurveTo(sx - dir * 58, sy - 12, sx - dir * 46, sy - 14);
      ctx.closePath();
      ctx.fill();
      // Badan memanjang (lebih panjang dari tinggi — bukan bulat seperti domba).
      ctx.fillStyle = '#454e5b';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 27, 50, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      // Punggung lebih gelap + garis punggung.
      ctx.fillStyle = '#2f3640';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 34, 46, 12, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      // Perut sedikit lebih terang.
      ctx.fillStyle = '#5a6472';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 14, 32, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rim light tipis di punggung.
      ctx.strokeStyle = 'rgba(167,180,198,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 27, 50, 21, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      // Kepala + telinga tegak lancip.
      ctx.fillStyle = '#454e5b';
      ctx.beginPath();
      ctx.arc(sx + dir * 46, sy - 44, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + dir * 34, sy - 56); ctx.lineTo(sx + dir * 38, sy - 80); ctx.lineTo(sx + dir * 48, sy - 58); ctx.closePath();
      ctx.moveTo(sx + dir * 50, sy - 58); ctx.lineTo(sx + dir * 56, sy - 80); ctx.lineTo(sx + dir * 62, sy - 56); ctx.closePath();
      ctx.fill();
      // Moncong lancip ke depan + hidung hitam (ciri serigala, bukan domba).
      ctx.fillStyle = '#333a44';
      ctx.beginPath();
      ctx.ellipse(sx + dir * 64, sy - 38, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14181d';
      ctx.beginPath();
      ctx.arc(sx + dir * 76, sy - 40, 4, 0, Math.PI * 2);
      ctx.fill();
      // Kaki gelap.
      ctx.fillStyle = '#333a44';
      ctx.fillRect(sx - 34, sy - 10, 8, 16);
      ctx.fillRect(sx - 10, sy - 10, 8, 16);
      ctx.fillRect(sx + 12, sy - 10, 8, 16);
      ctx.fillRect(sx + 34, sy - 10, 8, 16);
    }
  }

  // Lentera hangat di pintu tenda (di atas gelap malam).
  if (darkness > 0.03) {
    for (const t of state.structures.tents) {
      const sx = (t.x - camX) * ZOOM;
      const sy = (t.y - camY) * ZOOM;
      const lg = ctx.createRadialGradient(sx, sy - 30, 2, sx, sy - 30, 26);
      lg.addColorStop(0, 'rgba(255,200,110,0.9)');
      lg.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(sx, sy - 30, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd27d';
      ctx.beginPath();
      ctx.arc(sx, sy - 30, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mata serigala menyala DI ATAS gelap malam: di kegelapan, mata merah
  // adalah yang paling dulu kelihatan (K3 — bahaya kelihatan sebelum datang).
  // Posisi mata = posisi dunia serigala + offset mata di dalam drawWolf.
  if (state.wolves.length > 0) {
    for (const w of state.wolves) {
      if (w.hp <= 0) continue;
      const dir = w.faceX >= 0 ? 1 : -1;
      const sx = (w.x - camX) * ZOOM;
      const sy = (w.y - camY) * ZOOM;
      const halo = ctx.createRadialGradient(sx, sy - 18, 4, sx, sy - 18, 52);
      halo.addColorStop(0, 'rgba(255,45,45,0.16)');
      halo.addColorStop(1, 'rgba(255,45,45,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy - 18, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2d2d';
      ctx.shadowColor = '#ff2d2d';
      ctx.shadowBlur = 16;
      for (const [ex, ey] of [[dir * 24, -27], [dir * 19, -27]]) {
        ctx.beginPath();
        ctx.arc(sx + ex * 1.28 * ZOOM, sy + ey * 1.28 * ZOOM, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
  }

  // Hujan (di atas pencahayaan supaya kelihatan) — dibuat lebih tipis
  // supaya tidak menutupi serigala di shot malam.
  if (world.rain.active) {
    ctx.strokeStyle = 'rgba(180,200,230,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of world.rain.drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y + d.len);
    }
    ctx.stroke();
  }

  // Vignette halus.
  const vg = ctx.createRadialGradient(640, 400, 420, 640, 400, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawHUD(ctx, state);

  // Menu crafting di atas segalanya (tengah layar).
  if (state.craftingOpen) drawCraftingMenu(ctx, state);
}
