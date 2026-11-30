// inventory.js — tas pemain: kayu, buah, batu, daging. Satu tugas: simpan & hitung isi tas.

export function createInventory() {
  return { wood: 0, berry: 0, stone: 0, meat: 0 };
}

export function addItem(inv, item, amount) {
  inv[item] = (inv[item] || 0) + amount;
  return inv[item];
}

export function hasItems(inv, cost) {
  return Object.entries(cost).every(([item, amount]) => (inv[item] || 0) >= amount);
}

export function spendItems(inv, cost) {
  if (!hasItems(inv, cost)) return false;
  for (const [item, amount] of Object.entries(cost)) inv[item] -= amount;
  return true;
}

/** Makan: buah dulu (+18 lapar), kalau habis makan daging (+30 lapar). */
export function eatFood(inv, player) {
  if (inv.berry > 0) {
    inv.berry -= 1;
    player.hunger = Math.min(100, player.hunger + 18);
    return { food: 'berry', gained: 18 };
  }
  if (inv.meat > 0) {
    inv.meat -= 1;
    player.hunger = Math.min(100, player.hunger + 30);
    return { food: 'meat', gained: 30 };
  }
  return null;
}

export const ITEM_LABELS = {
  wood: 'Kayu',
  berry: 'Buah',
  stone: 'Batu',
  meat: 'Daging',
};
