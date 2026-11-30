// world.js — peta, pohon, batu, semak buah, langit siang-malam, hujan.
// Satu tugas: semua yang membentuk dunia tempat game dimainkan.

export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const DAY_LENGTH = 150; // detik per satu hari penuh

/** PRNG deterministik (mulberry32) supaya dunia sama di setiap run dengan seed yang sama. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Buat dunia baru: sebar pohon, batu, dan semak buah dengan seed tetap. */
export function createWorld(seed) {
  const rand = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    rain: { active: false, drops: [], timer: 18 + rand() * 20 },
  };
  const farFrom = (x, y, list, min) => list.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > min * min);
  const place = (list, count, minEdge, minGap) => {
    let tries = 0;
    while (list.length < count && tries < count * 40) {
      tries++;
      const x = minEdge + rand() * (WORLD_W - minEdge * 2);
      const y = minEdge + rand() * (WORLD_H - minEdge * 2);
      if (x > 1150 && x < 1450 && y > 800 && y < 1000) continue; // area awal pemain tetap lapang
      if (farFrom(x, y, list, minGap)) list.push({ x, y });
    }
  };
  place(world.trees, 46, 90, 110);
  place(world.rocks, 22, 90, 130);
  place(world.bushes, 20, 90, 140);
  for (let i = 0; i < 90; i++) {
    world.flowers.push({ x: 40 + rand() * (WORLD_W - 80), y: 40 + rand() * (WORLD_H - 80), kind: rand() < 0.5 ? 0 : 1 });
  }
  for (const t of world.trees) { t.kind = rand() < 0.55 ? 'pine' : 'oak'; t.hp = 3; t.maxHp = 3; t.shake = 0; }
  for (const r of world.rocks) { r.hp = 2; r.maxHp = 2; r.shake = 0; r.size = 16 + rand() * 14; }
  for (const b of world.bushes) { b.berries = 3; b.maxBerries = 3; b.shake = 0; }
  return world;
}

/** 0 = fajar, 0.25 = tengah hari, 0.5 = senja, 0.75 = tengah malam. */
export function daylightFactor(timeOfDay) {
  const v = Math.cos((timeOfDay - 0.25) * Math.PI * 2) * 0.5 + 0.5;
  return Math.max(0, Math.min(1, v));
}

export function isNight(timeOfDay) {
  return daylightFactor(timeOfDay) < 0.35;
}

export function isDusk(timeOfDay) {
  return timeOfDay >= 0.44 && timeOfDay < 0.56;
}

/** Nama waktu yang tampil di HUD, mis. "Siang 13:12".
 *  Jam dunia: 0 = 06:00 (fajar), 0.25 = 12:00 (tengah hari), 0.5 = 18:00 (senja), 0.75 = 00:00. */
export function clockLabel(timeOfDay) {
  const hours = (6 + timeOfDay * 24) % 24;
  const hh = String(Math.floor(hours)).padStart(2, '0');
  const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
  const h = Math.floor(hours);
  const name = h < 5 ? 'Malam'
    : h < 6 ? 'Fajar'
    : h < 11 ? 'Pagi'
    : h < 16 ? 'Siang'
    : h < 18.5 ? 'Senja' : 'Malam';
  return { name, text: `${hh}:${mm}` };
}

function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

/** Warna langit + tanah mengikuti jam: siang cerah, senja oranye, malam gelap. */
export function skyPalette(timeOfDay) {
  const day = [126, 200, 247];
  const dusk = [255, 138, 61];
  const night = [10, 18, 48];
  const light = daylightFactor(timeOfDay);
  let sky;
  if (timeOfDay >= 0.44 && timeOfDay < 0.56) {
    const t = (timeOfDay - 0.44) / 0.12;
    sky = mixColor(dusk, night, t);
  } else if (light > 0.6) {
    sky = mixColor([170, 220, 250], day, (light - 0.6) / 0.4);
  } else {
    sky = mixColor(night, day, light / 0.6);
  }
  const groundDay = [96, 160, 84];
  const groundDusk = [150, 110, 62];
  const groundNight = [22, 38, 30];
  let ground;
  if (timeOfDay >= 0.44 && timeOfDay < 0.56) {
    ground = mixColor(groundDusk, groundNight, (timeOfDay - 0.44) / 0.12);
  } else if (light > 0.6) {
    ground = mixColor([120, 175, 100], groundDay, (light - 0.6) / 0.4);
  } else {
    ground = mixColor(groundNight, groundDay, light / 0.6);
  }
  const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
  return { sky: css(sky), ground: css(ground), light };
}

/** Hujan rintik: nyala-mati sendiri, tetes jatuh miring tertiup angin. */
export function updateRain(world, dt, rand) {
  const rain = world.rain;
  rain.timer -= dt;
  if (rain.timer <= 0) {
    rain.active = !rain.active;
    rain.timer = rain.active ? 8 + rand() * 10 : 14 + rand() * 22;
    if (rain.active) {
      rain.drops = [];
      for (let i = 0; i < 90; i++) {
        rain.drops.push({ x: rand() * 1280, y: rand() * 800, speed: 520 + rand() * 260, len: 10 + rand() * 12 });
      }
    }
  }
  if (rain.active) {
    for (const d of rain.drops) {
      d.y += d.speed * dt;
      d.x -= d.speed * 0.18 * dt;
      if (d.y > 800) { d.y = -20; d.x = rand() * 1400; }
    }
  }
}

/** Titik acak di dalam dunia (untuk spawn serigala di tepi). */
export function edgeSpawn(rand, margin) {
  const side = Math.floor(rand() * 4);
  if (side === 0) return { x: rand() * WORLD_W, y: margin };
  if (side === 1) return { x: rand() * WORLD_W, y: WORLD_H - margin };
  if (side === 2) return { x: margin, y: rand() * WORLD_H };
  return { x: WORLD_W - margin, y: rand() * WORLD_H };
}
