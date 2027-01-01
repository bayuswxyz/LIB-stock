import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBomGaps,
  buildBomAuditSnapshot,
  getSalesMenuLinkKey,
  parseEsbBomRows,
  parseEsbNumber,
  parseEsbSalesRows,
} from './esbBomParser.ts';

function createSampleBomSheet(): unknown[][] {
  return [
    ['Los In Between'],
    ['Master Bill of Material'],
    ['Generated', '2026-06-01 09:00'],
    ['Filter', 'All'],
    [''],
    // Row 6 (index 5): exact ESB Core header with duplicate Product Code / Unit
    [
      'Bom Id',
      'Bom Code',
      'Bill of Material Name',
      'Bill of Material Type',
      'Main Product',
      'Product Code',
      'Unit',
      'Bom Cost Total',
      'Status',
      'Material Role',
      'Product Material',
      'Product Code',
      'Unit',
      'Qty',
      'Waste %',
      'Waste Qty',
    ],
    [
      '101',
      'BOM-001',
      'Resep Creamy Miso Mian',
      'Menu',
      'Creamy Miso Mian',
      'MNU-01',
      'porsi',
      '18.500',
      'Active',
      'Main',
      'Miso Base',
      'RM-035',
      'gr',
      '45',
      '2%',
      '0,9',
    ],
    [
      '101',
      'BOM-001',
      'Resep Creamy Miso Mian',
      'Menu',
      'Creamy Miso Mian',
      'MNU-01',
      'porsi',
      '18.500',
      'Active',
      'Main',
      'Milak Soy Milk',
      'RM-021',
      'ml',
      120,
      0,
      0,
    ],
    [
      '102',
      '',
      'Resep Spicy Tang Mian',
      'Menu',
      'Spicy Tang Mian',
      'MNU-02',
      'porsi',
      16200,
      'Active',
      'Main',
      'Chili Flakes',
      'RM-040',
      'gr',
      12,
      5,
      0.6,
    ],
    [
      '103',
      'BOM-003',
      'Resep Teh Ocha',
      'Menu',
      'Teh Ocha',
      'DRK-01',
      'gelas',
      3500,
      'Active',
      'Main',
      'Daun Teh Ocha',
      'RM-099',
      'gr',
      5,
      0,
      0,
    ],
    [
      '201',
      'BOM-ASM-01',
      'Prep Kuah Kari',
      'Assembly',
      'Kuah Kari',
      'SM-01',
      'L',
      42000,
      'Active',
      'Main',
      'Wortel',
      'VG-02',
      'gr',
      300,
      8,
      24,
    ],
    [
      '301',
      'BOM-DIS-01',
      'Potong Daging Slice',
      'Disassembly',
      'Daging Sapi',
      'MT-01',
      'gr',
      125000,
      'Active',
      'Output',
      'Daging Slice',
      'MT-02',
      'gr',
      850,
      5,
      42.5,
    ],
  ];
}

describe('parseEsbNumber', () => {
  it('handles Indonesian, US, currency, and percentage formats', () => {
    assert.equal(parseEsbNumber(42), 42);
    assert.equal(parseEsbNumber('18.500'), 18500);
    assert.equal(parseEsbNumber('1.250,5'), 1250.5);
    assert.equal(parseEsbNumber('0,9'), 0.9);
    assert.equal(parseEsbNumber('12%'), 12);
    assert.equal(parseEsbNumber('Rp 45.000'), 45000);
    assert.equal(parseEsbNumber(''), 0);
  });
});

describe('parseEsbBomRows', () => {
  it('parses row-6 ESB header and groups material rows by Bill of Material Name', () => {
    const result = parseEsbBomRows(createSampleBomSheet(), 'Export-2026-Master Bill of Material.xlsx');

    assert.equal(result.meta.headerRow, 6);
    assert.equal(result.meta.recipeCount, 5);
    assert.equal(result.meta.menuCount, 3);
    assert.equal(result.meta.assemblyCount, 1);
    assert.equal(result.meta.disassemblyCount, 1);
    assert.equal(result.meta.materialRowCount, 6);
    assert.equal(result.meta.missingBomCodeCount, 1);

    const miso = result.recipes.find((r) => r.name === 'Resep Creamy Miso Mian');
    assert.ok(miso);
    assert.equal(miso.productCode, 'MNU-01');
    assert.equal(miso.unit, 'porsi');
    assert.equal(miso.bomCostTotal, 18500);
    assert.equal(miso.materials.length, 2);
    assert.equal(miso.materials[0].productCode, 'RM-035');
    assert.equal(miso.materials[0].unit, 'gr');
    assert.equal(miso.materials[0].qty, 45);
    assert.equal(miso.materials[0].wastePercent, 2);
    assert.equal(miso.materials[0].wasteQty, 0.9);
  });

  it('handles blank sheet gracefully with warning', () => {
    const res = parseEsbBomRows([['foo'], ['bar']], 'empty.xlsx');
    assert.equal(res.recipes.length, 0);
    assert.ok(res.warnings.length > 0);
  });
});

describe('parseEsbSalesRows & analyzeBomGaps', () => {
  it('detects real-world mismatched menu names and resolves manual overrides', () => {
    const bom = parseEsbBomRows(createSampleBomSheet());
    const sales = parseEsbSalesRows([
      ['Los In Between'],
      ['Sales Menu Recapitulation Report'],
      [''],
      ['Menu Name', 'Category', 'Qty Sold', 'Net Sales'],
      ['LIB CREAMY MISO', 'Mian', 142, 6390000],
      ['LIB SPICY NOODLE', 'Mian', 118, 5074000],
      ['OCHA TEA', 'Beverage', 96, 1440000],
      ['MYSTERY DRINK XYZ', 'Beverage', 10, 200000],
    ]);

    assert.equal(sales.items.length, 4);
    assert.equal(sales.meta.totalQtySold, 366);

    const gap = analyzeBomGaps(bom.recipes, sales.items, {});
    assert.equal(gap.mismatchCount, 3);
    assert.equal(gap.unlinkedCount, 1);

    const misoGap = gap.items.find((i) => i.salesMenu.menuName === 'LIB CREAMY MISO');
    assert.equal(misoGap?.status, 'mismatch_suggested');
    assert.equal(misoGap?.suggestedRecipe?.name, 'Resep Creamy Miso Mian');

    const spicyGap = gap.items.find((i) => i.salesMenu.menuName === 'LIB SPICY NOODLE');
    assert.equal(spicyGap?.status, 'mismatch_suggested');
    assert.equal(spicyGap?.suggestedRecipe?.name, 'Resep Spicy Tang Mian');

    const ochaGap = gap.items.find((i) => i.salesMenu.menuName === 'OCHA TEA');
    assert.equal(ochaGap?.status, 'mismatch_suggested');
    assert.equal(ochaGap?.suggestedRecipe?.name, 'Resep Teh Ocha');

    // Manual override removes mismatch risk
    const linkedGap = analyzeBomGaps(bom.recipes, sales.items, {
      [getSalesMenuLinkKey('LIB CREAMY MISO')]: '101',
    });
    assert.equal(linkedGap.linkedCount, 1);
    assert.equal(linkedGap.mismatchCount, 2);

    const snapshot = buildBomAuditSnapshot(bom.recipes, sales.items, {});
    assert.ok(snapshot);
    assert.equal(snapshot.missingBomCodeCount, 1);
    assert.equal(snapshot.unlinkedSalesMenus.length, 4);
    assert.ok(snapshot.highWasteMaterials.length >= 2);
  });
});
