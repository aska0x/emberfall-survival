// shots.js — preset screenshot (?shot=day|night|build|craft).
// Satu tugas: atur state awal untuk tiap screenshot. Render tetap dari kode game sendiri,
// bukan gambar tempelan: preset hanya memindah pemain, jam, dan isi dunia.

import { createWolf } from './creatures.js';

function campAt(state, cx, cy) {
  // Api unggun di tengah + pagar MELINGKAR UTUH di sekelilingnya (10 segmen,
  // elips supaya terbaca dari kamera miring) + tenda di sisi kiri bawah.
  state.structures.campfires.push({ x: cx, y: cy, flicker: 2.5, smokeTimer: 0.2 });
  const RX = 150;
  const RY = 95;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    // Segmen pagar menghadap tangen lingkaran (atas/bawah = horizontal,
    // kiri/kanan = vertikal).
    state.structures.fences.push({
      x: cx + Math.cos(a) * RX,
      y: cy + Math.sin(a) * RY,
      angle: a + Math.PI / 2,
    });
  }
  state.structures.tents.push({ x: cx - 185, y: cy + 155 });
  // Tumpukan kayu di dalam pagar — struktur kecil keempat, bukti kumpul (K2).
  state.structures.woodpiles.push({ x: cx + 175, y: cy + 130 });
  // Asap api naik (mode shot membeku, jadi asap dipasang statis di sini).
  for (let i = 0; i < 5; i++) {
    state.particles.push({
      kind: 'smoke', x: cx + (i - 2) * 6, y: cy - 40 - i * 18,
      vx: 0, vy: 0, ttl: 1.6 - i * 0.15, maxTtl: 1.6, size: 5 + i * 2,
    });
  }
}

function wolvesAround(state, cx, cy) {
  // 3 serigala BESAR di tepi lingkaran cahaya api — harus kebaca di contact
  // sheet kecil. Satu ekor menempel pagar (menyerang), dua mengintai di tepi cahaya.
  // SEMUA serigala utuh di dalam frame (jauh dari HUD atas + tepi layar).
  const spots = [
    [cx - 250, cy + 20], // kiri, di tepi cahaya
    [cx + 230, cy + 40], // kanan, di tepi cahaya
    [cx + 100, cy + 140], // bawah-kanan, menempel pagar ring
  ];
  for (const [x, y] of spots) {
    const w = createWolf(x, y);
    w.faceX = cx - x;
    state.wolves.push(w);
  }
}

/** Isi ruang kosong di paruh bawah frame kemah (senja) — semak, batu, bunga. */
function fillLowerCamp(state) {
  const { world } = state;
  world.bushes.push({ x: 1060, y: 1120, berries: 3, maxBerries: 3, shake: 0 });
  world.bushes.push({ x: 1560, y: 1140, berries: 3, maxBerries: 3, shake: 0 });
  world.rocks.push({ x: 900, y: 1100, hp: 2, maxHp: 2, shake: 0, size: 20 });
  const spots = [[980, 1180], [1180, 1160], [1380, 1180], [1620, 1080], [860, 1180], [1500, 1200]];
  for (let i = 0; i < spots.length; i++) {
    world.flowers.push({ x: spots[i][0], y: spots[i][1], kind: i % 2 });
  }
}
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
      tree.shake = 0.9; // pohon miring — baru kena kapak, aksinya kebaca
      player.x = tree.x - 62;
      player.y = tree.y + 8;
      player.swingAngle = Math.atan2(tree.y - player.y, tree.x - player.x);
      // Teks hasil tebang yang BESAR di atas pohon (mode shot membekukan
      // floater: ttl tidak berkurang, jadi teks tetap tampil penuh).
      state.floaters.push({ x: tree.x, y: tree.y - 122, text: '+2 Kayu', color: '#ffd23e', ttl: 1.1, big: true });
    }
    // Dunia lebih padat di sekitar pemain supaya shot siang tidak kosong.
    world.trees.push({ x: player.x + 190, y: player.y - 110, kind: 'pine', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x - 280, y: player.y + 150, kind: 'oak', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x + 260, y: player.y + 190, kind: 'pine', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x - 180, y: player.y - 210, kind: 'oak', hp: 3, maxHp: 3, shake: 0 });
    world.trees.push({ x: player.x + 330, y: player.y - 40, kind: 'pine', hp: 3, maxHp: 3, shake: 0 });
    world.bushes.push({ x: player.x + 170, y: player.y + 150, berries: 3, maxBerries: 3, shake: 0 });
    world.bushes.push({ x: player.x - 240, y: player.y - 60, berries: 3, maxBerries: 3, shake: 0 });
    world.rocks.push({ x: player.x - 200, y: player.y - 170, hp: 2, maxHp: 2, shake: 0, size: 22 });
    world.rocks.push({ x: player.x + 300, y: player.y + 120, hp: 2, maxHp: 2, shake: 0, size: 18 });
    // Isi ruang kosong paruh bawah frame — semak, batu, bunga.
    world.bushes.push({ x: player.x - 150, y: player.y + 200, berries: 3, maxBerries: 3, shake: 0 });
    world.bushes.push({ x: player.x + 210, y: player.y + 190, berries: 3, maxBerries: 3, shake: 0 });
    world.rocks.push({ x: player.x - 280, y: player.y + 170, hp: 2, maxHp: 2, shake: 0, size: 20 });
    world.rocks.push({ x: player.x + 320, y: player.y + 150, hp: 2, maxHp: 2, shake: 0, size: 16 });
    const flowerSpots = [[-320, 130], [-120, 170], [40, 150], [260, 180], [-240, 200], [140, 210], [340, 110], [-60, 130]];
    for (let i = 0; i < flowerSpots.length; i++) {
      world.flowers.push({ x: player.x + flowerSpots[i][0], y: player.y + flowerSpots[i][1], kind: i % 2 });
    }
    // Hint sisi "bangun" di cover: tenda kecil + api unggun di latar jauh (kanan atas).
    state.structures.tents.push({ x: player.x + 300, y: player.y - 140 });
    state.structures.campfires.push({ x: player.x + 240, y: player.y - 100, flicker: 2.5, smokeTimer: 0.2 });
    for (let i = 0; i < 4; i++) {
      state.particles.push({
        kind: 'smoke', x: player.x + 240 + (i - 2) * 5, y: player.y - 140 - i * 16,
        vx: 0, vy: 0, ttl: 1.6 - i * 0.15, maxTtl: 1.6, size: 5 + i * 2,
      });
    }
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
    // Hujan DIMATIKAN di shot malam — hujan menutupi serigala (K1/K3).
    world.rain.active = false;
    world.rain.drops = [];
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
    // Satu serigala mengintai — utuh di dalam frame, jauh dari HUD atas (K1).
    const w = createWolf(1010, 860);
    w.faceX = 1300 - 1010;
    state.wolves.push(w);
    fillLowerCamp(state);
    world.rain.active = false;
    state.message = 'Kemah siap — api menyala, pagar terpasang.';
    state.messageTimer = 999;
  } else if (shot === 'craft') {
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
    const near = world.trees.find((t) => t.hp > 0 && Math.hypot(t.x - 1150, t.y - 820) < 260);
    if (near) near.hp = 0;
    // Serigala mengintai di kanan — utuh di dalam frame, tidak tertutup menu (K1).
    const w = createWolf(1560, 850);
    w.faceX = 1300 - 1560;
    state.wolves.push(w);
    fillLowerCamp(state);
    world.rain.active = false;
    state.craftingOpen = true; // menu bangun terbuka
    state.message = 'Pilih yang mau dibangun — kayu tidak cukup untuk semuanya.';
    state.messageTimer = 999;
  }
}
