// main.ts — program entry Emberfall (Node 22, standard library only).
// Menyalin game/ dan screenshots/ dari samping file ini ke /output, lalu menulis
// /output/dossier.json dengan buildDossier dari vendor/makefun-game.ts (copy kit, tak diubah).
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Cap milik scorer (reference/gate.json): hanya text_max_bytes yang membentuk byte dossier;
// cap lain menolak entry yang scorer juga tolak (screenshot > 4 atau > 256 KiB; game/ > 993
// entri atau 48 MiB, atau path di bawah game/ > 1000 byte).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

/**
 * Semua penolakan yang buildDossier akan buat atas `dir` di bawah `caps`, satu baris tiap
 * penolakan. buildDossier sendiri berhenti di penolakan pertama; fungsi ini memeriksa
 * semuanya supaya sekali jalan langsung kelihatan apa saja yang salah.
 */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  let entries = 0;
  let totalBytes = 0;
  const walk = (path: string, rel: string) => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel} tidak bisa dibaca`);
      return;
    }
    for (const e of items) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      if (Buffer.byteLength(p) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${p} jalurnya ${n(Buffer.byteLength(p))} byte (maks ${n(GAME_PATH_MAX_BYTES)})`);
      }
      const full = join(path, e.name);
      const st = lstatSync(full);
      if (st.isDirectory()) walk(full, p);
      else if (st.isFile()) totalBytes += st.size;
      else found.push(`dossier: game/${p} bukan file biasa (game/ hanya berisi file & direktori biasa)`);
    }
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ tidak ada (direktori file statis game, index.html di akarnya)');
  } else {
    walk(gameDir, '');
    if (entries > (caps.game_max_files ?? 993)) {
      found.push(`dossier cap: game/ berisi ${n(entries)} entri (maks ${n(caps.game_max_files ?? 993)})`);
    }
    if (totalBytes > (caps.game_max_bytes ?? 50331648)) {
      found.push(`dossier cap: file game/ total ${n(totalBytes)} byte (maks ${n(caps.game_max_bytes ?? 50331648)})`);
    }
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html tidak ada (halaman yang dibuka browser)');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html ${n(lstatSync(index).size)} byte (maks ${n(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ tidak ada (berisi screenshot game, yang pertama menurut nama adalah cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ tidak berisi gambar');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ berisi ${n(shots.length)} file (maks ${n(maxShots)})`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: nama hanya huruf, angka, dan . _ -, 1-128 karakter, tidak diawali . atau -`);
      }
      const bytes = lstatSync(full).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} ${n(bytes)} byte (maks ${n(maxShotBytes)})`);
      }
      const head = readFileSync(full).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} bukan PNG maupun JPEG`);
      }
    }
  }

  if (found.length === 0) return `main.ts: dossier.json tidak ditulis: ${err.message}`;
  return [
    `main.ts: dossier.json tidak ditulis: buildDossier menolak entry ini (${found.length} alasan):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier berhenti di yang pertama ditemuinya: ${err.message})`,
  ].join('\n');
}
