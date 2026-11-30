// input.js — keyboard + mouse. Satu tugas: baca tombol & klik, serahkan ke game.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
    clicked: false,
    clickWorld: { x: 0, y: 0 },
    pressed: new Set(), // tombol yang baru ditekan sejak frame lalu (edge trigger)
  };

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(keyName(e)));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
    input.clickWorld.x = input.mouse.x;
    input.clickWorld.y = input.mouse.y;
  });

  return input;
}

export function isDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

/** Ambil & hapus satu tekanan tombol (sekali pakai per frame). */
export function consumePress(input, name) {
  if (input.pressed.has(name)) {
    input.pressed.delete(name);
    return true;
  }
  return false;
}

/** Bersihkan semua tekanan & klik di akhir frame. */
export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
