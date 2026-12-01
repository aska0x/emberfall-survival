// player.js — si penyintas: gerak, darah, lapar, tebang, kumpul, serang.
// Satu tugas: semua yang menyangkut pemain.

import { WORLD_W, WORLD_H } from './world.js';
import { addItem, eatFood } from './inventory.js';
import { playChop, playPickup, playEat, playHit, playHurt } from './audio.js';

export const PLAYER_SPEED = 210;
export const REACH = 78;

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 1, // 1 kanan, -1 kiri
    health: 100,
    hunger: 100,
    tool: 'axe', // axe | fire | fence | tent
    swing: 0, // timer animasi ayun kapak (detik)
    swingAngle: 0,
    hurtFlash: 0,
    stepTimer: 0,
    dead: false,
  };
}

function nearestOf(list, x, y, maxDist, alive) {
  let best = null;
  let bestD = maxDist;
  for (const o of list) {
    if (alive && !alive(o)) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

/** Ayun kapak / pakai alat ke arah titik dunia (klik mouse atau tombol Spasi). */
export function useTool(state, targetX, targetY) {
  const { player, world, audio } = state;
  if (player.dead || player.swing > 0) return;
  player.swing = 0.28;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  player.facing = dx >= 0 ? 1 : -1;
  player.swingAngle = Math.atan2(dy, dx);

  const tree = nearestOf(world.trees, targetX, targetY, REACH + 30, (t) => t.hp > 0);
  const rock = nearestOf(world.rocks, targetX, targetY, REACH + 30, (r) => r.hp > 0);
  const bush = nearestOf(world.bushes, targetX, targetY, REACH + 30, (b) => b.berries > 0);
  const wolf = nearestOf(state.wolves, targetX, targetY, REACH + 26, (w) => w.hp > 0);

  // Target harus dalam jangkauan pemain — klik pohon jauh tidak bisa dipanen dari seberang peta.
  const pick = wolf || tree || rock || bush;
  if (pick && Math.hypot(pick.x - player.x, pick.y - player.y) > 170) {
    state.message = 'Terlalu jauh — dekati dulu!';
    state.messageTimer = 1.5;
    return;
  }

  // Serang serigala dulu kalau ada yang kena ayunan.
  if (wolf) {
    wolf.hp -= 1;
    wolf.hurtFlash = 0.25;
    wolf.x += Math.cos(player.swingAngle) * 26;
    wolf.y += Math.sin(player.swingAngle) * 26;
    playHit(audio);
    addFloater(state, wolf.x, wolf.y - 30, '-1 ♥', '#ff5a5a');
    if (wolf.hp <= 0) {
      addItem(state.inventory, 'meat', 2);
      addFloater(state, wolf.x, wolf.y - 52, '+2 Daging', '#ffb347');
      playPickup(audio);
    }
    return;
  }
  if (tree) {
    tree.hp -= 1;
    tree.shake = 0.25;
    addItem(state.inventory, 'wood', 1);
    addFloater(state, tree.x, tree.y - 46, '+1 Kayu', '#ffd27d');
    playChop(audio);
    return;
  }
  if (rock) {
    rock.hp -= 1;
    rock.shake = 0.25;
    addItem(state.inventory, 'stone', 1);
    addFloater(state, rock.x, rock.y - 30, '+1 Batu', '#cfd6dd');
    playChop(audio);
    return;
  }
  if (bush) {
    bush.berries -= 1;
    bush.shake = 0.25;
    addItem(state.inventory, 'berry', 1);
    addFloater(state, bush.x, bush.y - 30, '+1 Buah', '#ff7b9c');
    playPickup(audio);
  }
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, ttl: 1.1 });
}

/** Gerak + lapar + darah. Dipanggil tiap frame. */
export function updatePlayer(state, input, dt) {
  const { player, world } = state;
  if (player.dead) return;

  // Gerak WASD / panah.
  let mx = 0;
  let my = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) mx += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    player.facing = mx !== 0 ? Math.sign(mx) : player.facing;
    player.stepTimer += dt;
  }
  const speed = PLAYER_SPEED * (player.hunger <= 0 ? 0.75 : 1);
  player.x = Math.max(24, Math.min(WORLD_W - 24, player.x + mx * speed * dt));
  player.y = Math.max(24, Math.min(WORLD_H - 24, player.y + my * speed * dt));

  // Lapar turun terus; kalau lapar habis, darah ikut turun.
  player.hunger = Math.max(0, player.hunger - dt * (100 / 260));
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - dt * 2.5);
  } else if (player.hunger > 50 && player.health < 100 && nearFire(state, player.x, player.y)) {
    player.health = Math.min(100, player.health + dt * 1.5); // istirahat dekat api = pulih pelan
  }
  if (player.health <= 0) {
    player.dead = true;
    state.message = 'Kamu tidak selamat... Tekan R untuk mencoba lagi.';
    state.messageTimer = 999;
  }

  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  for (const t of world.trees) if (t.shake > 0) t.shake -= dt;
  for (const r of world.rocks) if (r.shake > 0) r.shake -= dt;
  for (const b of world.bushes) if (b.shake > 0) b.shake -= dt;
}

/** Apakah titik ini di dalam cahaya api unggun (aman dari serigala)? */
export function nearFire(state, x, y) {
  for (const f of state.structures.campfires) {
    if (Math.hypot(f.x - x, f.y - y) < 175) return true;
  }
  return false;
}

/** Makan (tombol E). */
export function tryEat(state) {
  const result = eatFood(state.inventory, state.player);
  if (result) {
    playEat(state.audio);
    const label = result.food === 'berry' ? 'Buah' : 'Daging';
    addFloater(state, state.player.x, state.player.y - 44, `+${result.gained} Lapar (${label})`, '#8dff9e');
  } else {
    state.message = 'Tidak ada makanan — kumpulkan buah dari semak!';
    state.messageTimer = 2;
  }
}

/** Serigala menggigit pemain. */
export function hurtPlayer(state, amount, fromX, fromY) {
  const { player } = state;
  if (player.dead || player.hurtFlash > 0.05) return;
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.5;
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  player.x = Math.max(24, Math.min(WORLD_W - 24, player.x + (dx / len) * 22));
  player.y = Math.max(24, Math.min(WORLD_H - 24, player.y + (dy / len) * 22));
  playHurt(state.audio);
  addFloater(state, player.x, player.y - 44, `-${amount} Darah!`, '#ff5a5a');
}
