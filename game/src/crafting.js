// crafting.js — membangun: api unggun & pagar dari kayu.
// Satu tugas: resep + menaruh bangunan di dunia. Kayu dipakai buat api ATAU pagar:
// itu pilihan yang mengorbankan satu pertahanan demi pertahanan lain (kriteria 2).

import { spendItems } from './inventory.js';
import { playBuild } from './audio.js';
import { addFloater } from './player.js';

export const RECIPES = {
  campfire: { name: 'Api Unggun', cost: { wood: 5 }, key: '2', light: 175 },
  fence: { name: 'Pagar Kayu', cost: { wood: 3 }, key: '3' },
  tent: { name: 'Tenda', cost: { wood: 8 }, key: '4' },
};

export function createStructures() {
  return { campfires: [], fences: [], tents: [], woodpiles: [] };
}

/** Bangun api unggun di depan pemain (cahaya = aman dari serigala). */
export function buildCampfire(state) {
  const { player, inventory } = state;
  if (!spendItems(inventory, RECIPES.campfire.cost)) {
    state.message = 'Butuh 5 Kayu untuk api unggun — tebang pohon dulu!';
    state.messageTimer = 2;
    return false;
  }
  const x = player.x + player.facing * 56;
  const y = player.y + 30;
  state.structures.campfires.push({ x, y, flicker: Math.random() * 10, smokeTimer: 0 });
  addFloater(state, x, y - 40, 'Api Unggun menyala!', '#ffb347');
  state.message = 'Api unggun menyala — serigala tidak berani mendekat.';
  state.messageTimer = 2.5;
  playBuild(state.audio);
  return true;
}

/** Bangun pagar kayu di depan pemain (menghalangi serigala). */
export function buildFence(state) {
  const { player, inventory } = state;
  if (!spendItems(inventory, RECIPES.fence.cost)) {
    state.message = 'Butuh 3 Kayu untuk pagar — tebang pohon dulu!';
    state.messageTimer = 2;
    return false;
  }
  const x = player.x + player.facing * 56;
  const y = player.y + 10;
  state.structures.fences.push({ x, y, horizontal: player.facing !== 0 });
  addFloater(state, x, y - 34, 'Pagar dibangun!', '#d8a35f');
  playBuild(state.audio);
  return true;
}

/** Bangun tenda di depan pemain (tempat istirahat — pulih dekat api). */
export function buildTent(state) {
  const { player, inventory } = state;
  if (!spendItems(inventory, RECIPES.tent.cost)) {
    state.message = 'Butuh 8 Kayu untuk tenda — tebang pohon dulu!';
    state.messageTimer = 2;
    return false;
  }
  const x = player.x + player.facing * 56;
  const y = player.y + 30;
  state.structures.tents.push({ x, y });
  addFloater(state, x, y - 52, 'Tenda berdiri!', '#e08a3e');
  state.message = 'Tenda berdiri — kemahmu makin lengkap.';
  state.messageTimer = 2.5;
  playBuild(state.audio);
  return true;
}

/** Api berkedip + asap naik; hujan rintik bikin api sedikit redup (visual saja). */
export function updateCampfires(state, dt) {
  for (const f of state.structures.campfires) {
    f.flicker += dt * 9;
    f.smokeTimer -= dt;
    if (f.smokeTimer <= 0) {
      f.smokeTimer = 0.4 + Math.random() * 0.5;
      state.particles.push({
        kind: 'smoke', x: f.x + (Math.random() - 0.5) * 10, y: f.y - 26,
        vy: -28 - Math.random() * 14, vx: (Math.random() - 0.5) * 8,
        ttl: 1.6, maxTtl: 1.6, size: 5 + Math.random() * 5,
      });
    }
  }
}
