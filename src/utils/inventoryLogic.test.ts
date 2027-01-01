import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOpnameBatch,
  applyTransaction,
  calculateKPIs,
  dateInputToIso,
  filterTransactionsByDateRange,
  getCategoryBreakdown,
  getLastFlowDates,
  getStockStatus,
  runLocalAudit,
  toDateInputValue,
  transactionsToCsv,
} from './inventoryLogic';
import type { Ingredient, Transaction } from '../types/inventory';

const sampleIngredients: Ingredient[] = [
  {
    id: 'a',
    sku: 'BMB-001',
    name: 'Pasta Miso Merah',
    category: 'Bumbu & Rempah',
    storage: 'Chiller',
    stock: 0,
    minStock: 1000,
    unit: 'gr',
    note: 'Aka miso',
    unitCost: 100,
    supplier: 'PT A',
    needsPhysicalCheck: false,
    lastUpdatedAt: '2026-12-30T10:00:00.000Z',
    lastOpnameAt: '2026-12-29T10:00:00.000Z',
  },
  {
    id: 'b',
    sku: 'TPG-001',
    name: 'Tepung Tapioka',
    category: 'Tepung & Kering',
    storage: 'Gudang Kering',
    stock: 15,
    minStock: 30,
    unit: 'pack',
    note: 'Pack 500 gr',
    unitCost: 5000,
    supplier: 'PT B',
    needsPhysicalCheck: true,
    lastUpdatedAt: '2026-12-30T10:00:00.000Z',
    lastOpnameAt: '2026-12-25T10:00:00.000Z',
  },
  {
    id: 'c',
    sku: 'SYR-001',
    name: 'Jamur Kuping Kering',
    category: 'Sayuran Segar',
    storage: 'Gudang Kering',
    stock: 120,
    minStock: 50,
    unit: 'gr',
    note: 'Grade A',
    unitCost: 2000,
    supplier: 'PT C',
    needsPhysicalCheck: true,
    lastUpdatedAt: '2026-12-30T10:00:00.000Z',
    lastOpnameAt: '2026-12-26T10:00:00.000Z',
  },
  {
    id: 'd',
    sku: 'MYK-001',
    name: 'Minyak Wijen Murni',
    category: 'Saus, Kecap & Minyak',
    storage: 'Rak Bumbu',
    stock: 200,
    minStock: 100,
    unit: 'ml',
    note: 'Kaleng 600 ml',
    unitCost: 2500,
    supplier: 'PT D',
    needsPhysicalCheck: false,
    lastUpdatedAt: '2026-12-30T10:00:00.000Z',
    lastOpnameAt: '2026-12-29T10:00:00.000Z',
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    ingredientId: 'a',
    ingredientName: 'Miso Base',
    unit: 'gr',
    type: 'waste',
    delta: -1500,
    stockBefore: 1500,
    stockAfter: 0,
    valueIdr: 150000,
    staffName: 'Raka',
    notes: 'Kemasan bocor',
    createdAt: new Date('2026-12-31T06:00:00.000Z').toISOString(),
  },
];

test('getStockStatus prioritizes habis > menipis > perlu_cek > aman', () => {
  assert.equal(getStockStatus({ stock: 0, minStock: 100, needsPhysicalCheck: true }), 'habis');
  assert.equal(getStockStatus({ stock: 50, minStock: 100, needsPhysicalCheck: true }), 'menipis');
  assert.equal(getStockStatus({ stock: 150, minStock: 100, needsPhysicalCheck: true }), 'perlu_cek');
  assert.equal(getStockStatus({ stock: 150, minStock: 100, needsPhysicalCheck: false }), 'aman');
});

test('calculateKPIs aggregates counts, asset value, and health score accurately', () => {
  const nowMs = new Date('2026-12-31T10:00:00.000Z').getTime();
  const kpis = calculateKPIs(sampleIngredients, sampleTransactions, nowMs);
  assert.equal(kpis.totalItems, 4);
  assert.equal(kpis.habisCount, 1);
  assert.equal(kpis.menipisCount, 1);
  assert.equal(kpis.perluCekCount, 1);
  assert.equal(kpis.amanCount, 1);
  assert.equal(kpis.restockUrgentCount, 2);
  // 0 + 15*5000 + 120*2000 + 200*2500 = 75000 + 240000 + 500000 = 815000
  assert.equal(kpis.totalValueIdr, 815000);
  assert.equal(kpis.wasteValue7dIdr, 150000);
  assert.ok(kpis.healthScore >= 12 && kpis.healthScore <= 100);
});

test('applyTransaction updates stock cleanly and blocks zero-stock keluar', () => {
  const errResult = applyTransaction(sampleIngredients, {
    ingredientId: 'a',
    type: 'keluar',
    quantity: 100,
    staffName: 'Budi',
    notes: 'Test',
  });
  assert.ok('error' in errResult);

  const okResult = applyTransaction(sampleIngredients, {
    ingredientId: 'a',
    type: 'masuk',
    quantity: 2000,
    staffName: 'Budi',
    notes: 'Restock pagi',
  });
  assert.ok('ingredients' in okResult);
  const updatedA = okResult.ingredients.find((i) => i.id === 'a');
  assert.equal(updatedA?.stock, 2000);
  assert.equal(okResult.transaction.delta, 2000);
  assert.equal(okResult.transaction.valueIdr, 200000);
});

test('applyOpnameBatch adjusts variance and clears needsPhysicalCheck flags', () => {
  const res = applyOpnameBatch(sampleIngredients, {
    counts: { b: 12, c: 120 },
    staffName: 'Siti',
    nowIso: '2026-12-31T08:00:00.000Z',
  });
  assert.equal(res.itemsChecked, 2);
  assert.equal(res.adjustedCount, 1);
  assert.equal(res.netVarianceIdr, -15000);
  assert.equal(res.transactions.length, 1);
  const bAfter = res.ingredients.find((i) => i.id === 'b');
  const cAfter = res.ingredients.find((i) => i.id === 'c');
  assert.equal(bAfter?.stock, 12);
  assert.equal(bAfter?.needsPhysicalCheck, false);
  assert.equal(cAfter?.needsPhysicalCheck, false);
});

test('getCategoryBreakdown sorts categories by value descending', () => {
  const breakdown = getCategoryBreakdown(sampleIngredients);
  assert.equal(breakdown[0].category, 'Saus, Kecap & Minyak');
  assert.equal(breakdown[0].valueIdr, 500000);
});

test('transactionsToCsv properly escapes commas and quotes', () => {
  const csv = transactionsToCsv([
    {
      ...sampleTransactions[0],
      notes: 'Pecah, "bocor"',
    },
  ]);
  assert.match(csv, /"Pecah, ""bocor"""/);
});

test('runLocalAudit produces MERAH finding for habis items and actionable checklist', () => {
  const report = runLocalAudit(sampleIngredients, sampleTransactions, '2026-12-31T10:00:00.000Z');
  assert.equal(report.engine, 'smart_local');
  assert.ok(report.findings.some((f) => f.severity === 'MERAH'));
  assert.ok(report.checklist.length >= 2);
});

test('applyTransaction records lastInAt and lastOutAt dates accurately', () => {
  const inIso = dateInputToIso('2026-12-28', new Date(2026, 11, 28, 9, 15, 0));
  const inRes = applyTransaction(sampleIngredients, {
    ingredientId: 'a',
    type: 'masuk',
    quantity: 500,
    staffName: 'Raka',
    notes: 'Barang datang',
    createdAt: inIso,
  });
  assert.ok('ingredients' in inRes);
  const afterIn = inRes.ingredients.find((i) => i.id === 'a');
  assert.equal(afterIn?.lastInAt, inIso);

  const outIso = dateInputToIso('2026-12-30', new Date(2026, 11, 30, 14, 0, 0));
  const outRes = applyTransaction(inRes.ingredients, {
    ingredientId: 'a',
    type: 'keluar',
    quantity: 100,
    staffName: 'Raka',
    notes: 'Pengambilan gudang',
    createdAt: outIso,
  });
  assert.ok('ingredients' in outRes);
  const afterOut = outRes.ingredients.find((i) => i.id === 'a');
  assert.equal(afterOut?.lastInAt, inIso);
  assert.equal(afterOut?.lastOutAt, outIso);

  const flow = getLastFlowDates(afterOut!, [inRes.transaction, outRes.transaction]);
  assert.equal(flow.lastInAt, inIso);
  assert.equal(flow.lastOutAt, outIso);
});

test('filterTransactionsByDateRange filters inclusive local dates accurately', () => {
  const txs: Transaction[] = [
    { ...sampleTransactions[0], id: 'd1', createdAt: dateInputToIso('2026-12-25', new Date(2026, 11, 25, 10, 0, 0)) },
    { ...sampleTransactions[0], id: 'd2', createdAt: dateInputToIso('2026-12-28', new Date(2026, 11, 28, 12, 0, 0)) },
    { ...sampleTransactions[0], id: 'd3', createdAt: dateInputToIso('2026-12-31', new Date(2026, 11, 31, 18, 0, 0)) },
  ];
  assert.equal(toDateInputValue(txs[1].createdAt), '2026-12-28');
  const mid = filterTransactionsByDateRange(txs, '2026-12-26', '2026-12-30');
  assert.equal(mid.length, 1);
  assert.equal(mid[0].id, 'd2');
  const fromOnly = filterTransactionsByDateRange(txs, '2026-12-28', '');
  assert.equal(fromOnly.length, 2);
});
