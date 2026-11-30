// shots.js — preset screenshot (?shot=day|night|build).
// Satu tugas: atur state awal untuk tiap screenshot. Render tetap dari kode game sendiri,
// bukan gambar tempelan: preset hanya memindah pemain, jam, dan isi dunia.

import { createWolf } from './creatures.js';

function campAt(state, cx, cy) {
  // Api unggun di tengah + pagar melingkar di sekelilingnya.
  state.structures.campfires.push({ x: cx, y: cy, flicker: 2.5, smokeTimer: 0.2 });
  const ring = [
    [cx - 150, cy - 60], [cx, cy - 95], [cx + 150, cy - 60],
    [cx - 150, cy + 70], [cx + 150, cy + 70],
  ];
  for (const [x, y] of ring) state.structures.fences.push({ x, y, horizontal: true });
}

function wolvesAround(state, cx, cy) {
  // Dekat kemah tapi di luar cahaya api — harus kelihatan jelas di layar, tidak ketutup HUD.
  const spots = [
    [cx - 280, cy - 110], [cx + 290, cy - 90], [cx + 180, cy + 190],
  ];
  for (const [x, y] of spots) {
    const w = createWolf(x, y);
    w.faceX = cx - x;
    state.wolves.push(w);
  }
}

/** Terapkan preset shot ke state yang sudah dibuat. */
export function applyShotPreset(state, shot) {
  const { player, world } = state;
  // Cari pohon utuh terdekat dari tengah untuk adegan menebang.
  const tree = world.trees.find((t) => t.hp > 0 && Math.abs(t.x - 1300) < 500 && Math.abs(t.y - 900) < 350)
    || world.trees.find((t) => t.hp > 0);

  if (shot === 'day') {
    state.timeOfDay = 0.30; // siang terang, jam ~12:12
    state.day = 1;
    player.x = tree ? tree.x - 62 : 1300;
    player.y = tree ? tree.y + 8 : 900;
    player.facing = 1;
    player.swing = 0.18;
    player.swingAngle = 0.1;
    player.health = 100;
    player.hunger = 86;
    state.inventory.wood = 6;
    state.inventory.berry = 4;
    state.inventory.stone = 2;
    state.inventory.meat = 0;
    if (tree) {
      tree.hp = 2;
      player.x = tree.x - 62;
      player.y = tree.y + 8;
      player.swingAngle = Math.atan2(tree.y - player.y, tree.x - player.x);
    }
    // Tanam beberapa pohon + semak + batu di dekat pemain supaya shot siang ramai.
    world.trees.push({ x: player.x + 190, y: player.y - 110, kind: 'pine', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x - 280, y: player.y + 150, kind: 'oak', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x + 260, y: player.y + 190, kind: 'pine', hp: 3, maxHp: 3, shake: 0 });
    world.bushes.push({ x: player.x + 170, y: player.y + 150, berries: 3, maxBerries: 3, shake: 0 });
    world.rocks.push({ x: player.x - 200, y: player.y - 170, hp: 2, maxHp: 2, shake: 0, size: 22 });
    world.rain.active = false;
    state.message = '';
    state.messageTimer = 0;
  } else if (shot === 'night') {
    state.timeOfDay = 0.76; // tengah malam, jam ~00:14
    state.day = 1;
    player.x = 1300;
    player.y = 900;
    player.facing = -1;
    player.health = 78;
    player.hunger = 61;
    state.inventory.wood = 9;
    state.inventory.berry = 3;
    state.inventory.stone = 4;
    state.inventory.meat = 2;
    campAt(state, 1300, 900);
    player.x = 1246;
    player.y = 972;
    player.facing = 1;
    wolvesAround(state, 1300, 900);
    world.rain.active = true;
    world.rain.drops = [];
    for (let i = 0; i < 90; i++) {
      world.rain.drops.push({ x: state.rand() * 1280, y: state.rand() * 800, speed: 520 + state.rand() * 260, len: 10 + state.rand() * 12 });
    }
    state.message = 'Serigala mendekat! Dekat api unggun = aman.';
    state.messageTimer = 999;
  } else if (shot === 'build') {
    state.timeOfDay = 0.47; // senja emas, jam ~17:17
    state.day = 2;
    player.x = 1252;
    player.y = 972;
    player.facing = 1;
    player.health = 92;
    player.hunger = 74;
    state.inventory.wood = 12;
    state.inventory.berry = 8;
    state.inventory.stone = 5;
    state.inventory.meat = 1;
    campAt(state, 1300, 900);
    // Satu pohon ditebang di dekat camp sebagai bukti mengumpulkan.
    const near = world.trees.find((t) => t.hp > 0 && Math.hypot(t.x - 1150, t.y - 820) < 260);
    if (near) near.hp = 0;
    world.rain.active = false;
    state.message = 'Kemah siap — api menyala, pagar terpasang.';
    state.messageTimer = 999;
  }
}
