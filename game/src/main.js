// main.js — loop utama + state game. Satu tugas: jalankan Emberfall.
// Memulai state, membaca input, menggerakkan dunia, lalu menggambar tiap frame.

import { createWorld, updateRain, DAY_LENGTH, mulberry32, isDusk, isNight } from './world.js';
import { createPlayer, updatePlayer, useTool, tryEat, nearFire } from './player.js';
import { updateWolves } from './creatures.js';
import { createStructures, buildCampfire, buildFence, buildTent, updateCampfires, RECIPES } from './crafting.js';
import { createInventory } from './inventory.js';
import { createInput, isDown, consumePress, endFrame } from './input.js';
import { render, ZOOM } from './render.js';
import { createAudio, unlockAudio, updateFireSound } from './audio.js';
import { applyShotPreset } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot'); // day | night | build (mode screenshot)
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (shotName ? 20261201 : (Date.now() % 2147483647));

const rand = mulberry32(seed);

const state = {
  time: 0,
  timeOfDay: shotName ? 0.3 : 0.12, // mulai pagi; shot diatur preset
  day: 1,
  rand,
  world: createWorld(seed),
  player: createPlayer(1300, 900),
  wolves: [],
  structures: createStructures(),
  inventory: createInventory(),
  floaters: [],
  particles: [],
  message: shotName ? '' : 'Selamat datang di Emberfall! Tebang pohon (klik) untuk kayu.',
  messageTimer: shotName ? 0 : 6,
  spawnTimer: 3,
  wolvesKilled: 0,
  craftingOpen: false, // menu bangun (tombol C)
  audio: createAudio(),
  camera: { x: 0, y: 0 },
  warnedDusk: false,
  warnedNight: false,
};

if (shotName) {
  applyShotPreset(state, shotName);
  state.time = 4; // jam sudah berjalan sedikit supaya api berkedip & asap naik
}

const input = createInput(canvas);

function restart() {
  const fresh = {
    time: 0,
    timeOfDay: 0.12,
    day: 1,
    world: createWorld((Date.now() % 2147483647) || 1),
    player: createPlayer(1300, 900),
    wolves: [],
    structures: createStructures(),
    inventory: createInventory(),
    floaters: [],
    particles: [],
    message: 'Hari baru — kumpulkan kayu sebelum malam!',
    messageTimer: 4,
    spawnTimer: 3,
    wolvesKilled: 0,
    craftingOpen: false,
    warnedDusk: false,
    warnedNight: false,
  };
  Object.assign(state, fresh);
  state.rand = mulberry32((Date.now() % 2147483647) || 1);
}

function update(dt) {
  state.time += dt;

  // Jam berjalan; ganti hari saat melewati tengah malam.
  const prev = state.timeOfDay;
  state.timeOfDay = (state.timeOfDay + dt / DAY_LENGTH) % 1;
  if (prev > state.timeOfDay) state.day += 1;

  // Peringatan senja & malam (supaya bahaya kelihatan sebelum datang).
  if (isDusk(state.timeOfDay) && !state.warnedDusk) {
    state.warnedDusk = true;
    state.message = 'Senja — malam segera tiba. Nyalakan api unggun (tombol 2)!';
    state.messageTimer = 4;
  }
  if (isNight(state.timeOfDay) && !state.warnedNight) {
    state.warnedNight = true;
    state.message = 'Malam tiba — serigala keluar berburu!';
    state.messageTimer = 4;
  }
  if (!isDusk(state.timeOfDay) && !isNight(state.timeOfDay)) {
    state.warnedDusk = false;
    state.warnedNight = false;
  }

  updatePlayer(state, input, dt);
  updateWolves(state, dt);
  updateCampfires(state, dt);
  updateRain(state.world, dt, state.rand);

  // Partikel + teks melayang.
  for (const p of state.particles) {
    p.ttl -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.ttl > 0);
  for (const f of state.floaters) {
    f.ttl -= dt;
    f.y -= 34 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.ttl > 0);
  if (state.messageTimer > 0 && state.messageTimer < 900) state.messageTimer -= dt;

  // Input: pilih alat, makan, bangun, serang.
  if (consumePress(input, '1')) state.player.tool = 'axe';
  if (consumePress(input, '2')) state.player.tool = 'fire';
  if (consumePress(input, '3')) state.player.tool = 'fence';
  if (consumePress(input, '4')) state.player.tool = 'tent';
  if (consumePress(input, 'c')) state.craftingOpen = !state.craftingOpen;
  if (consumePress(input, 'e')) tryEat(state);
  if (consumePress(input, 'r') && state.player.dead) restart();
  if (consumePress(input, ' ') || input.clicked) {
    unlockAudio(state.audio);
    if (state.player.tool === 'fire') buildCampfire(state);
    else if (state.player.tool === 'fence') buildFence(state);
    else if (state.player.tool === 'tent') buildTent(state);
    else if (input.clicked) useTool(state, state.camera.x + input.mouse.x / ZOOM, state.camera.y + input.mouse.y / ZOOM);
    else useTool(state, state.player.x + state.player.facing * 60, state.player.y);
  }
  if (input.clicked) unlockAudio(state.audio);

  // Suara api kalau ada api di dekat pemain.
  const firesNear = state.structures.campfires.filter((f) => Math.hypot(f.x - state.player.x, f.y - state.player.y) < 400).length;
  updateFireSound(state.audio, firesNear, dt);

  endFrame(input);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Mode screenshot: dunia diam (tidak ada update waktu) supaya hasil deterministik:
  // api tidak berkedip mengikuti jumlah frame, asap tidak muncul acak.
  if (!shotName) update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}

// Judul game di status bar (screen reader).
document.getElementById('status').textContent =
  'Emberfall: kumpulkan kayu dan buah di siang hari, bangun api unggun dan pagar, bertahan dari serigala di malam hari.';

// Untuk debug dari konsol browser.
window.__emberfall = state;

requestAnimationFrame(frame);
