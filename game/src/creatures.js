// creatures.js — serigala. Satu tugas: ancaman malam hari.
// Serigala datang saat malam, mengejar pemain, TAPI tidak berani masuk cahaya api unggun.

import { WORLD_W, WORLD_H, edgeSpawn, isNight } from './world.js';
import { nearFire, hurtPlayer } from './player.js';
import { playGrowl, playWolfDie } from './audio.js';

export const WOLF_SPEED = 165;

export function createWolf(x, y) {
  return {
    x, y,
    hp: 2,
    speed: WOLF_SPEED * (0.9 + Math.random() * 0.25),
    attackCooldown: 0,
    hurtFlash: 0,
    growled: false,
    paceDir: 1,
    paceTimer: 0,
  };
}

/** Jumlah serigala yang boleh ada malam ini (makin malam makin banyak). */
export function wolvesTonight(day) {
  return Math.min(5, 2 + Math.floor(day / 2));
}

export function updateWolves(state, dt) {
  const { player } = state;
  // Spawn saat malam, dari tepi peta, jauh dari pemain.
  if (isNight(state.timeOfDay) && !player.dead) {
    const want = wolvesTonight(state.day);
    const alive = state.wolves.filter((w) => w.hp > 0).length;
    state.spawnTimer -= dt;
    if (alive < want && state.spawnTimer <= 0) {
      state.spawnTimer = 4;
      let p;
      let tries = 0;
      do {
        p = edgeSpawn(state.rand, 60);
        tries++;
      } while (Math.hypot(p.x - player.x, p.y - player.y) < 520 && tries < 12);
      const wolf = createWolf(p.x, p.y);
      state.wolves.push(wolf);
      if (!wolf.growled) { playGrowl(state.audio); wolf.growled = true; }
      state.message = 'Serigala mendekat! Dekat api unggun = aman.';
      state.messageTimer = 3;
    }
  }

  for (const wolf of state.wolves) {
    if (wolf.hp <= 0) continue;
    if (wolf.attackCooldown > 0) wolf.attackCooldown -= dt;
    if (wolf.hurtFlash > 0) wolf.hurtFlash -= dt;

    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;

    // Di dalam cahaya api = aman: serigala berhenti di tepi cahaya, mondar-mandir.
    const playerSafe = nearFire(state, player.x, player.y);
    const wolfInLight = nearFire(state, wolf.x, wolf.y);
    if (playerSafe && dist < 200) {
      wolf.paceTimer -= dt;
      if (wolf.paceTimer <= 0) { wolf.paceDir *= -1; wolf.paceTimer = 1.2 + Math.random(); }
      const px = -dy / dist;
      const py = dx / dist;
      wolf.x += px * wolf.paceDir * wolf.speed * 0.5 * dt;
      wolf.y += py * wolf.paceDir * wolf.speed * 0.5 * dt;
      continue;
    }
    if (wolfInLight && dist > 90) {
      // Mundur keluar dari cahaya, lalu mengintai dari luar.
      wolf.x -= (dx / dist) * wolf.speed * 0.6 * dt;
      wolf.y -= (dy / dist) * wolf.speed * 0.6 * dt;
      continue;
    }

    if (player.dead) continue;
    // Kejar pemain.
    wolf.x += (dx / dist) * wolf.speed * dt;
    wolf.y += (dy / dist) * wolf.speed * dt;
    // Jangan tabrak pagar: geser menyamping kalau ada pagar di depan.
    for (const fence of state.structures.fences) {
      if (Math.abs(wolf.x - fence.x) < 46 && Math.abs(wolf.y - fence.y) < 26) {
        wolf.x += (dx >= 0 ? -1 : 1) * wolf.speed * 0.7 * dt;
      }
    }
    wolf.x = Math.max(20, Math.min(WORLD_W - 20, wolf.x));
    wolf.y = Math.max(20, Math.min(WORLD_H - 20, wolf.y));

    // Gigit kalau sudah dekat.
    if (dist < 40 && wolf.attackCooldown <= 0) {
      wolf.attackCooldown = 0.9;
      hurtPlayer(state, 8, wolf.x, wolf.y);
    }
  }

  // Bersihkan serigala mati + yang sudah jauh saat pagi.
  const before = state.wolves.length;
  state.wolves = state.wolves.filter((w) => {
    if (w.hp <= 0) { playWolfDie(state.audio); return false; }
    return true;
  });
  if (state.wolves.length !== before) state.wolvesKilled += before - state.wolves.length;
  if (!isNight(state.timeOfDay)) {
    // Pagi: serigala yang tersisa kabur ke tepi dan hilang.
    for (const w of state.wolves) {
      const cx = WORLD_W / 2;
      const cy = WORLD_H / 2;
      const dx = w.x - cx;
      const dy = w.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      w.x += (dx / len) * w.speed * 1.4 * dt;
      w.y += (dy / len) * w.speed * 1.4 * dt;
    }
    state.wolves = state.wolves.filter((w) => w.x > 30 && w.x < WORLD_W - 30 && w.y > 30 && w.y < WORLD_H - 30);
  }
}
