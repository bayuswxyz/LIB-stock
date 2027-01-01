import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppMessage,
  getNextPurchaseDay,
  getShoppingList,
  getWhatsAppUrl,
  ingredientsToCsv,
  normalizeWaPhone,
  shoppingListToCsv,
} from './exportAndSchedule';
import { SEED_INGREDIENTS } from '../data/seedData';

test('SEED_INGREDIENTS contains all 82 raw material items including exact edge cases', () => {
  assert.equal(SEED_INGREDIENTS.length, 82);
  const names = new Set(SEED_INGREDIENTS.map((i) => i.name));
  assert.ok(names.has('Tepung Segitiga Biru'));
  assert.ok(names.has('Curry Block'));
  assert.ok(names.has('Curry Paste'));
  assert.ok(names.has('Udang'));
  assert.ok(names.has('Nori Sushi'));
  assert.ok(names.has('Galon (Air)'));
  assert.ok(names.has('Indofood Saus Sambal'));
});

test('getNextPurchaseDay strictly returns Tuesday (Selasa) or Friday (Jumat)', () => {
  // 2026-12-31 is Thursday (4) -> next is Friday 2027-01-01 (1 day)
  const thu = getNextPurchaseDay(new Date('2026-12-31T08:00:00'));
  assert.equal(thu.dayName, 'Jumat');
  assert.equal(thu.daysUntil, 1);

  // 2027-01-01 is Friday (5) -> today!
  const fri = getNextPurchaseDay(new Date('2027-01-01T08:00:00'));
  assert.equal(fri.dayName, 'Jumat');
  assert.equal(fri.daysUntil, 0);

  // 2027-01-02 is Saturday (6) -> next is Tuesday (3 days)
  const sat = getNextPurchaseDay(new Date('2027-01-02T08:00:00'));
  assert.equal(sat.dayName, 'Selasa');
  assert.equal(sat.daysUntil, 3);
});

test('getShoppingList separates habis, menipis, and belum-ada-angka physical checks cleanly', () => {
  const list = getShoppingList(SEED_INGREDIENTS);
  assert.equal(list.habis.length, 2); // Curry Block, Curry Paste
  assert.ok(list.habis.some((s) => s.ingredient.name === 'Curry Block'));
  assert.ok(list.habis.some((s) => s.ingredient.name === 'Curry Paste'));
  assert.ok(list.perluCek.some((s) => s.ingredient.name === 'Udang'));
  assert.ok(list.perluCek.some((s) => s.ingredient.name === 'Nori Sushi'));
  assert.ok(list.menipis.length >= 15);
});

test('normalizeWaPhone converts Indonesian numbers cleanly', () => {
  assert.equal(normalizeWaPhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeWaPhone('+62 812 999'), '62812999');
  assert.equal(normalizeWaPhone(''), '');
  const url = getWhatsAppUrl('Halo *LIB*', '08123456789');
  assert.ok(url.startsWith('https://wa.me/628123456789?text='));
});

test('buildWhatsAppMessage and CSV exports include schedule and shopping items', () => {
  const now = new Date('2026-12-31T08:00:00');
  const list = getShoppingList(SEED_INGREDIENTS);
  assert.ok(list.totalEstimatedCostIdr > 0);
  const curryBlock = list.habis.find((s) => s.ingredient.name === 'Curry Block');
  assert.ok(curryBlock && curryBlock.estimatedCostIdr === curryBlock.suggestedOrderQty * curryBlock.ingredient.unitCost);

  const msg = buildWhatsAppMessage(SEED_INGREDIENTS, 'beli_dan_cek', now);
  assert.match(msg, /LIB opname Bahan baku/);
  assert.match(msg, /Selasa & Jumat/);
  assert.match(msg, /Estimasi Total Belanja:/);
  assert.match(msg, /Curry Block/);
  assert.match(msg, /Udang/);

  const csvAll = ingredientsToCsv(SEED_INGREDIENTS);
  assert.match(csvAll, /Harga \/ Satuan \(IDR\)/);
  assert.match(csvAll, /Tepung Segitiga Biru/);
  assert.match(csvAll, /3\/4 karung/);

  const schedule = getNextPurchaseDay(now);
  const csvBuy = shoppingListToCsv(SEED_INGREDIENTS, schedule);
  assert.match(csvBuy, /Est\. Biaya Beli \(IDR\)/);
  assert.match(csvBuy, /HABIS \(WAJIB\)/);
  assert.match(csvBuy, /Curry Paste/);
});
