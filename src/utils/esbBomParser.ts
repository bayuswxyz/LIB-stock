import * as XLSX from 'xlsx';
import type {
  BomAuditSnapshot,
  BomGapAnalysis,
  BomGapItem,
  BomImportMeta,
  BomMaterial,
  BomRecipe,
  BomType,
  EsbSalesImportMeta,
  EsbSalesMenuItem,
} from '../types/inventory';

/**
 * Parses numbers commonly emitted by ESB Core exports:
 * - Native JS numbers
 * - Indonesian formatting ("1.500,5" or "250,25")
 * - Standard decimal formatting ("1,500.5" or "0.05")
 * - Percentage strings ("12%" or "5,5 %")
 * - Currency strings ("Rp 45.000")
 */
export function parseEsbNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (raw === null || raw === undefined) return 0;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '—') return 0;

  const hasRp = /rp/i.test(raw === null || raw === undefined ? '' : String(raw));
  str = str.replace(/rp/gi, '').replace(/%/g, '').replace(/\s+/g, '').trim();
  if (!str) return 0;

  const lastComma = str.lastIndexOf(',');
  const lastDot = str.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Indonesian style: 1.250,75
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // US style: 1,250.75
      str = str.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    // Only comma present: treat as decimal if <= 2 digits after comma or single comma
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length !== 3) {
      str = `${parts[0]}.${parts[1]}`;
    } else if (parts.length === 2 && parts[0].length <= 2) {
      str = `${parts[0]}.${parts[1]}`;
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const parts = str.split('.');
    // Multiple dots like 1.250.000 => thousand separators
    if (parts.length > 2) {
      str = str.replace(/\./g, '');
    } else if (
      parts.length === 2 &&
      parts[1].length === 3 &&
      (hasRp || (!parts[0].startsWith('0') && parts[0].length >= 1 && parts[0].length <= 3))
    ) {
      // Indonesian thousand separator: "18.500", "45.000", "Rp 12.000" (while keeping "0.125" as decimal)
      str = str.replace(/\./g, '');
    }
  }

  const parsed = Number(str);
  return Number.isFinite(parsed) ? parsed : 0;
}

function cleanCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw).replace(/\s+/g, ' ').trim();
}

function normalizeHeader(raw: unknown): string {
  return cleanCell(raw)
    .toLowerCase()
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeBomType(raw: string): BomType {
  const lower = raw.toLowerCase();
  if (lower.includes('disassembly')) return 'Disassembly';
  if (lower.includes('assembly') || lower.includes('prep') || lower.includes('semi')) return 'Assembly';
  return 'Menu';
}

interface BomColumnMap {
  headerRowIndex: number;
  bomId: number;
  bomCode: number;
  bomName: number;
  bomType: number;
  mainProduct: number;
  mainProductCode: number;
  mainUnit: number;
  bomCostTotal: number;
  status: number;
  materialRole: number;
  productMaterial: number;
  materialProductCode: number;
  materialUnit: number;
  qty: number;
  wastePercent: number;
  wasteQty: number;
}

function resolveBomHeader(rows: unknown[][]): { map: BomColumnMap; metadataLines: string[] } | null {
  // Primary expectation per ESB Core export spec: header on row 6 (index 5).
  const candidateIndices = [5, ...Array.from({ length: Math.min(15, rows.length) }, (_, i) => i).filter((i) => i !== 5)];

  let chosenIdx = -1;
  for (const idx of candidateIndices) {
    const row = rows[idx];
    if (!Array.isArray(row)) continue;
    const normalized = row.map(normalizeHeader);
    const hasBomName = normalized.some((h) => h.includes('bill of material name') || h === 'bom name');
    const hasMaterial = normalized.some((h) => h.includes('product material') || h === 'material' || h === 'nama bahan');
    if (hasBomName && hasMaterial) {
      chosenIdx = idx;
      break;
    }
  }

  if (chosenIdx === -1) return null;

  const headerRow = (rows[chosenIdx] as unknown[]).map(normalizeHeader);
  const metadataLines: string[] = [];
  for (let i = 0; i < chosenIdx; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const text = row.map(cleanCell).filter(Boolean).join(' · ');
    if (text) metadataLines.push(text);
  }

  const findAll = (predicate: (h: string) => boolean): number[] => {
    const hits: number[] = [];
    headerRow.forEach((h, idx) => {
      if (predicate(h)) hits.push(idx);
    });
    return hits;
  };

  const findOne = (predicate: (h: string) => boolean, fallback = -1): number => {
    const idx = headerRow.findIndex(predicate);
    return idx === -1 ? fallback : idx;
  };

  const productCodeCols = findAll((h) => h === 'product code' || h === 'product code 1' || h === 'kode produk' || h.startsWith('product code'));
  const unitCols = findAll((h) => h === 'unit' || h === 'unit 1' || h === 'satuan' || h.startsWith('unit '));

  const mainProductCode = productCodeCols[0] ?? -1;
  const materialProductCode =
    headerRow.findIndex((h) => h === 'product code 1') !== -1
      ? headerRow.findIndex((h) => h === 'product code 1')
      : productCodeCols[1] ?? -1;

  const mainUnit = unitCols[0] ?? -1;
  const materialUnit =
    headerRow.findIndex((h) => h === 'unit 1') !== -1
      ? headerRow.findIndex((h) => h === 'unit 1')
      : unitCols[1] ?? -1;

  const map: BomColumnMap = {
    headerRowIndex: chosenIdx,
    bomId: findOne((h) => h === 'bom id' || h === 'id bom'),
    bomCode: findOne((h) => h === 'bom code' || h === 'kode bom'),
    bomName: findOne((h) => h.includes('bill of material name') || h === 'bom name'),
    bomType: findOne((h) => h.includes('bill of material type') || h === 'bom type' || h === 'tipe bom'),
    mainProduct: findOne((h) => h === 'main product' || h === 'produk utama'),
    mainProductCode,
    mainUnit,
    bomCostTotal: findOne((h) => h.includes('bom cost total') || h === 'total cost' || h === 'hpp'),
    status: findOne((h) => h === 'status'),
    materialRole: findOne((h) => h.includes('material role') || h === 'role'),
    productMaterial: findOne((h) => h.includes('product material') || h === 'material' || h === 'nama bahan'),
    materialProductCode,
    materialUnit,
    qty: findOne((h) => h === 'qty' || h === 'quantity' || h === 'takaran'),
    wastePercent: findOne((h) => h.includes('waste %') || h === 'waste percent' || h === 'waste pct'),
    wasteQty: findOne((h) => h.includes('waste qty') || h === 'qty waste'),
  };

  return { map, metadataLines };
}

export interface ParsedBomResult {
  recipes: BomRecipe[];
  meta: BomImportMeta;
  warnings: string[];
}

/**
 * Pure row parser for ESB Core Master Bill of Material exports.
 * Groups rows sharing the same Bill of Material Name into a single BomRecipe with materials[].
 */
export function parseEsbBomRows(
  rows: unknown[][],
  filename = 'master-bom.xlsx',
  nowIso = new Date().toISOString()
): ParsedBomResult {
  const warnings: string[] = [];
  const resolved = resolveBomHeader(rows);

  if (!resolved) {
    return {
      recipes: [],
      meta: {
        filename,
        importedAt: nowIso,
        headerRow: 0,
        rawRowCount: rows.length,
        recipeCount: 0,
        materialRowCount: 0,
        menuCount: 0,
        assemblyCount: 0,
        disassemblyCount: 0,
        missingBomCodeCount: 0,
        metadataNote: '',
      },
      warnings: [
        'Header tabel Master BOM ESB tidak ditemukan. Pastikan file memiliki kolom "Bill of Material Name" dan "Product Material" di baris ke-6.',
      ],
    };
  }

  const { map, metadataLines } = resolved;
  if (map.headerRowIndex !== 5) {
    warnings.push(`Header tabel terdeteksi otomatis di baris ke-${map.headerRowIndex + 1} (bukan baris ke-6).`);
  }

  const grouped = new Map<string, BomRecipe>();
  let lastRecipeKey = '';
  let materialRowCount = 0;

  for (let i = map.headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const getCell = (colIdx: number) => (colIdx >= 0 && colIdx < row.length ? row[colIdx] : '');

    const rawBomName = cleanCell(getCell(map.bomName));
    const rawMaterial = cleanCell(getCell(map.productMaterial));
    const rawBomId = cleanCell(getCell(map.bomId));
    const rawBomCode = cleanCell(getCell(map.bomCode));

    // Skip blank separator/footer rows
    if (!rawBomName && !rawMaterial && !rawBomId && !rawBomCode) continue;

    // Some ESB exports leave Bill of Material Name blank on continuation rows
    const recipeName = rawBomName || (lastRecipeKey ? grouped.get(lastRecipeKey)?.name ?? '' : '');
    if (!recipeName) continue;

    const key = recipeName.toLowerCase();
    lastRecipeKey = key;

    let recipe = grouped.get(key);
    if (!recipe) {
      const bomType = normalizeBomType(cleanCell(getCell(map.bomType)));
      recipe = {
        id: rawBomId || `bom-${grouped.size + 1}-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
        bomId: rawBomId,
        bomCode: rawBomCode,
        name: recipeName,
        type: bomType,
        mainProduct: cleanCell(getCell(map.mainProduct)) || recipeName,
        productCode: cleanCell(getCell(map.mainProductCode)),
        unit: cleanCell(getCell(map.mainUnit)) || 'porsi',
        bomCostTotal: parseEsbNumber(getCell(map.bomCostTotal)),
        status: cleanCell(getCell(map.status)) || 'Active',
        materials: [],
      };
      grouped.set(key, recipe);
    } else {
      // Backfill metadata if first row missed a value that appears on subsequent rows
      if (!recipe.bomId && rawBomId) recipe.bomId = rawBomId;
      if (!recipe.bomCode && rawBomCode) recipe.bomCode = rawBomCode;
      const rowCost = parseEsbNumber(getCell(map.bomCostTotal));
      if (recipe.bomCostTotal === 0 && rowCost > 0) recipe.bomCostTotal = rowCost;
      if (!recipe.productCode) {
        const mc = cleanCell(getCell(map.mainProductCode));
        if (mc) recipe.productCode = mc;
      }
      if (!recipe.mainProduct) {
        const mp = cleanCell(getCell(map.mainProduct));
        if (mp) recipe.mainProduct = mp;
      }
      const st = cleanCell(getCell(map.status));
      if (recipe.status === 'Active' && st) recipe.status = st;
    }

    if (rawMaterial) {
      const material: BomMaterial = {
        role: cleanCell(getCell(map.materialRole)) || 'Main',
        materialName: rawMaterial,
        productCode: cleanCell(getCell(map.materialProductCode)),
        unit: cleanCell(getCell(map.materialUnit)),
        qty: parseEsbNumber(getCell(map.qty)),
        wastePercent: parseEsbNumber(getCell(map.wastePercent)),
        wasteQty: parseEsbNumber(getCell(map.wasteQty)),
      };
      recipe.materials.push(material);
      materialRowCount += 1;
    }
  }

  const recipes = Array.from(grouped.values());
  const menuCount = recipes.filter((r) => r.type === 'Menu').length;
  const assemblyCount = recipes.filter((r) => r.type === 'Assembly').length;
  const disassemblyCount = recipes.filter((r) => r.type === 'Disassembly').length;
  const missingBomCodeCount = recipes.filter((r) => !r.bomCode.trim()).length;

  if (recipes.length === 0) {
    warnings.push('File berhasil dibaca, tetapi tidak ada baris resep yang valid.');
  }
  if (missingBomCodeCount > 0) {
    warnings.push(`${missingBomCodeCount} resep belum memiliki Bom Code.`);
  }

  return {
    recipes,
    meta: {
      filename,
      importedAt: nowIso,
      headerRow: map.headerRowIndex + 1,
      rawRowCount: Math.max(0, rows.length - (map.headerRowIndex + 1)),
      recipeCount: recipes.length,
      materialRowCount,
      menuCount,
      assemblyCount,
      disassemblyCount,
      missingBomCodeCount,
      metadataNote: metadataLines.slice(0, 3).join(' | '),
    },
    warnings,
  };
}

export function parseEsbBomWorkbook(buffer: ArrayBuffer, filename: string): ParsedBomResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return parseEsbBomRows([], filename);
  }
  const ws = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  return parseEsbBomRows(rows, filename);
}

export interface ParsedSalesResult {
  items: EsbSalesMenuItem[];
  meta: EsbSalesImportMeta;
  warnings: string[];
}

/**
 * Flexible parser for ESB POS Sales Menu Recapitulation Report (.xlsx / .csv).
 * Aggregates duplicate rows by menu name automatically.
 */
export function parseEsbSalesRows(
  rows: unknown[][],
  filename = 'sales-menu-recap.xlsx',
  nowIso = new Date().toISOString()
): ParsedSalesResult {
  const warnings: string[] = [];
  let headerIdx = -1;
  let nameCol = -1;
  let codeCol = -1;
  let categoryCol = -1;
  let qtyCol = -1;
  let salesCol = -1;

  for (let i = 0; i < Math.min(20, rows.length); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const norm = row.map(normalizeHeader);
    const nIdx = norm.findIndex(
      (h) =>
        h === 'menu name' ||
        h === 'nama menu' ||
        h === 'menu' ||
        h === 'product name' ||
        h === 'item name' ||
        h.includes('menu name')
    );
    const qIdx = norm.findIndex(
      (h) =>
        h === 'qty' ||
        h === 'qty sold' ||
        h === 'quantity' ||
        h === 'jumlah' ||
        h === 'terjual' ||
        h.includes('qty') ||
        h.includes('sold')
    );
    if (nIdx !== -1 && qIdx !== -1) {
      headerIdx = i;
      nameCol = nIdx;
      qtyCol = qIdx;
      codeCol = norm.findIndex((h) => h.includes('menu code') || h.includes('kode menu') || h === 'sku' || h === 'product code');
      categoryCol = norm.findIndex((h) => h.includes('category') || h.includes('kategori') || h.includes('group'));
      salesCol = norm.findIndex(
        (h) =>
          h.includes('net sales') ||
          h.includes('total sales') ||
          h.includes('gross sales') ||
          h === 'total' ||
          h === 'omzet' ||
          h.includes('subtotal') ||
          h.includes('amount')
      );
      break;
    }
  }

  if (headerIdx === -1) {
    return {
      items: [],
      meta: {
        filename,
        importedAt: nowIso,
        menuCount: 0,
        totalQtySold: 0,
        totalSalesIdr: 0,
      },
      warnings: [
        'Header laporan penjualan menu tidak dikenali. Pastikan file memiliki kolom seperti "Menu Name" dan "Qty".',
      ],
    };
  }

  const aggregated = new Map<string, EsbSalesMenuItem>();

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const menuName = cleanCell(row[nameCol]);
    if (!menuName) continue;
    // Skip summary/total rows commonly appended at bottom of ESB reports
    if (/^(grand\s*total|total|subtotal|ringkasan)$/i.test(menuName)) continue;

    const qtySold = parseEsbNumber(row[qtyCol]);
    const totalSalesIdr = salesCol >= 0 ? parseEsbNumber(row[salesCol]) : 0;
    const category = categoryCol >= 0 ? cleanCell(row[categoryCol]) : '';
    const menuCode = codeCol >= 0 ? cleanCell(row[codeCol]) : '';

    if (qtySold <= 0 && totalSalesIdr <= 0) continue;

    const key = menuName.toLowerCase();
    const prev = aggregated.get(key);
    if (prev) {
      prev.qtySold += qtySold;
      prev.totalSalesIdr += totalSalesIdr;
      if (!prev.category && category) prev.category = category;
      if (!prev.menuCode && menuCode) prev.menuCode = menuCode;
    } else {
      aggregated.set(key, {
        id: `sales-${aggregated.size + 1}-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
        menuName,
        menuCode: menuCode || undefined,
        category: category || undefined,
        qtySold,
        totalSalesIdr: Math.round(totalSalesIdr),
      });
    }
  }

  const items = Array.from(aggregated.values()).sort((a, b) => b.qtySold - a.qtySold);
  const totalQtySold = items.reduce((sum, it) => sum + it.qtySold, 0);
  const totalSalesIdr = items.reduce((sum, it) => sum + it.totalSalesIdr, 0);

  if (items.length === 0) {
    warnings.push('Tidak ada item menu terjual yang valid di file ini.');
  }

  return {
    items,
    meta: {
      filename,
      importedAt: nowIso,
      menuCount: items.length,
      totalQtySold,
      totalSalesIdr: Math.round(totalSalesIdr),
    },
    warnings,
  };
}

export function parseEsbSalesWorkbook(buffer: ArrayBuffer, filename: string): ParsedSalesResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return parseEsbSalesRows([], filename);
  }
  const ws = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  return parseEsbSalesRows(rows, filename);
}

const NOISE_WORDS = new Set(['lib', 'resep', 'recipe', 'menu', 'bom', 'esb', 'the', 'dan', 'and', 'with']);

const CULINARY_SYNONYMS: Record<string, string> = {
  tea: 'teh',
  teh: 'teh',
  ocha: 'ocha',
  noodle: 'mie',
  noodles: 'mie',
  mian: 'mie',
  ramen: 'ramen',
  spicy: 'spicy',
  pedas: 'spicy',
  chicken: 'ayam',
  ayam: 'ayam',
  beef: 'sapi',
  sapi: 'sapi',
  shrimp: 'udang',
  udang: 'udang',
  rice: 'nasi',
  nasi: 'nasi',
  curry: 'kari',
  kari: 'kari',
  egg: 'telur',
  telur: 'telur',
  ice: 'es',
  es: 'es',
  hot: 'panas',
  panas: 'panas',
  drink: 'minuman',
};

export function normalizeMenuName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeMenuName(name: string): string[] {
  const rawTokens = normalizeMenuName(name).split(' ').filter(Boolean);
  const meaningful = rawTokens.filter((t) => !NOISE_WORDS.has(t));
  const source = meaningful.length > 0 ? meaningful : rawTokens;
  return Array.from(new Set(source.map((t) => CULINARY_SYNONYMS[t] ?? t)));
}

function computeMatchScore(salesName: string, recipeName: string, mainProduct: string): number {
  const sNorm = normalizeMenuName(salesName);
  const rNorm = normalizeMenuName(recipeName);
  const pNorm = normalizeMenuName(mainProduct);

  if (sNorm === rNorm || (pNorm && sNorm === pNorm)) return 1.0;

  const sTokens = tokenizeMenuName(salesName);
  const rTokens = tokenizeMenuName(`${recipeName} ${mainProduct}`);
  if (sTokens.length === 0 || rTokens.length === 0) return 0;

  const rSet = new Set(rTokens);
  let matches = 0;
  for (const tok of sTokens) {
    if (rSet.has(tok)) {
      matches += 1;
    } else if (tok.length >= 4 && rTokens.some((rt) => rt.includes(tok) || tok.includes(rt))) {
      matches += 0.75;
    }
  }

  if (matches === 0) return 0;

  const recall = matches / sTokens.length;
  const precision = matches / Math.max(1, tokenizeMenuName(recipeName).length);
  const f1 = (2 * recall * precision) / Math.max(0.001, recall + precision);

  // Boost when one normalized phrase contains all meaningful tokens of the other
  const containsBonus = recall >= 0.99 ? 0.15 : 0;
  return Math.min(0.96, Number((Math.max(f1, recall * 0.85) + containsBonus).toFixed(3)));
}

export function getSalesMenuLinkKey(menuName: string): string {
  return normalizeMenuName(menuName);
}

/**
 * Compares ESB POS Sales Menu Recapitulation Report against Master Bill of Material
 * to detect unlinked or differently named menus that risk failing to deduct raw-material stock.
 */
export function analyzeBomGaps(
  recipes: BomRecipe[],
  salesItems: EsbSalesMenuItem[],
  manualLinks: Record<string, string> = {}
): BomGapAnalysis {
  const recipesById = new Map(recipes.map((r) => [r.id, r]));
  const menuRecipes = recipes.filter((r) => r.type === 'Menu');
  const candidatePool = menuRecipes.length > 0 ? menuRecipes : recipes;

  const linkedRecipeIds = new Set<string>();
  const items: BomGapItem[] = [];

  for (const sale of salesItems) {
    const linkKey = getSalesMenuLinkKey(sale.menuName);
    const manualRecipeId = manualLinks[linkKey];

    // 1. Manual link override
    if (manualRecipeId && recipesById.has(manualRecipeId)) {
      const linked = recipesById.get(manualRecipeId)!;
      linkedRecipeIds.add(linked.id);
      items.push({
        salesMenu: sale,
        status: 'linked_manual',
        matchedRecipe: linked,
        matchScore: 1,
        riskReason: `Dihubungkan manual ke "${linked.name}"`,
      });
      continue;
    }

    // 2. Exact match by recipe name or main product name
    const sNorm = normalizeMenuName(sale.menuName);
    const exactMatch = candidatePool.find(
      (r) =>
        normalizeMenuName(r.name) === sNorm ||
        (r.mainProduct && normalizeMenuName(r.mainProduct) === sNorm)
    );

    if (exactMatch) {
      linkedRecipeIds.add(exactMatch.id);
      items.push({
        salesMenu: sale,
        status: 'linked_exact',
        matchedRecipe: exactMatch,
        matchScore: 1,
        riskReason: '',
      });
      continue;
    }

    // 3. Fuzzy match suggestion (catches LIB CREAMY MISO <-> Resep Creamy Miso Mian, etc.)
    let bestRecipe: BomRecipe | undefined;
    let bestScore = 0;
    for (const r of candidatePool) {
      const score = computeMatchScore(sale.menuName, r.name, r.mainProduct);
      if (score > bestScore) {
        bestScore = score;
        bestRecipe = r;
      }
    }

    if (bestRecipe && bestScore >= 0.45) {
      items.push({
        salesMenu: sale,
        status: 'mismatch_suggested',
        suggestedRecipe: bestRecipe,
        matchScore: bestScore,
        riskReason: `Nama kasir "${sale.menuName}" berbeda dengan nama resep "${bestRecipe.name}" — berisiko belum memotong stok.`,
      });
    } else {
      items.push({
        salesMenu: sale,
        status: 'unlinked',
        matchScore: bestScore,
        riskReason: `Belum ditemukan resep BOM yang cocok untuk "${sale.menuName}" (${sale.qtySold} terjual).`,
      });
    }
  }

  // Sort: risky unlinked/mismatched first ordered by qtySold desc, then linked
  items.sort((a, b) => {
    const aRisky = a.status === 'mismatch_suggested' || a.status === 'unlinked';
    const bRisky = b.status === 'mismatch_suggested' || b.status === 'unlinked';
    if (aRisky !== bRisky) return aRisky ? -1 : 1;
    return b.salesMenu.qtySold - a.salesMenu.qtySold;
  });

  const riskyItems = items.filter(
    (it) => it.status === 'mismatch_suggested' || it.status === 'unlinked'
  );
  const linkedCount = items.length - riskyItems.length;
  const mismatchCount = items.filter((it) => it.status === 'mismatch_suggested').length;
  const unlinkedCount = items.filter((it) => it.status === 'unlinked').length;

  const recipesMissingBomCode = recipes.filter((r) => !r.bomCode.trim());
  const unmatchedRecipes = candidatePool.filter((r) => !linkedRecipeIds.has(r.id));

  return {
    items,
    riskyItems,
    linkedCount,
    mismatchCount,
    unlinkedCount,
    recipesMissingBomCode,
    unmatchedRecipes,
  };
}

export function buildBomAuditSnapshot(
  recipes: BomRecipe[],
  salesItems: EsbSalesMenuItem[],
  manualLinks: Record<string, string> = {}
): BomAuditSnapshot | undefined {
  if (recipes.length === 0 && salesItems.length === 0) return undefined;

  const gap = analyzeBomGaps(recipes, salesItems, manualLinks);

  // Collect materials with highest waste % across all recipes
  const highWasteMap = new Map<string, { recipeName: string; materialName: string; wastePercent: number; qty: number; unit: string }>();
  for (const r of recipes) {
    for (const m of r.materials) {
      if (m.wastePercent >= 5) {
        const key = `${r.name}::${m.materialName}`;
        const existing = highWasteMap.get(key);
        if (!existing || m.wastePercent > existing.wastePercent) {
          highWasteMap.set(key, {
            recipeName: r.name,
            materialName: m.materialName,
            wastePercent: m.wastePercent,
            qty: m.qty,
            unit: m.unit,
          });
        }
      }
    }
  }

  const highWasteMaterials = Array.from(highWasteMap.values())
    .sort((a, b) => b.wastePercent - a.wastePercent)
    .slice(0, 12);

  return {
    totalRecipes: recipes.length,
    menuCount: recipes.filter((r) => r.type === 'Menu').length,
    assemblyCount: recipes.filter((r) => r.type === 'Assembly').length,
    disassemblyCount: recipes.filter((r) => r.type === 'Disassembly').length,
    salesMenuCount: salesItems.length,
    missingBomCodeCount: gap.recipesMissingBomCode.length,
    missingBomCodeNames: gap.recipesMissingBomCode.slice(0, 10).map((r) => r.name),
    unlinkedSalesMenus: gap.riskyItems.slice(0, 12).map((item) => ({
      menuName: item.salesMenu.menuName,
      qtySold: item.salesMenu.qtySold,
      totalSalesIdr: item.salesMenu.totalSalesIdr,
      status: item.status === 'mismatch_suggested' ? 'mismatch_suggested' : 'unlinked',
      suggestedRecipeName: item.suggestedRecipe?.name,
    })),
    highWasteMaterials,
  };
}

/**
 * Generates and downloads a valid ESB Core Master BOM template (.xlsx)
 * with 5 metadata rows and header row at index 5 (row 6).
 */
export function downloadSampleEsbBomWorkbook(): void {
  const aoa: unknown[][] = [
    ['Los In Between'],
    ['Master Bill of Material'],
    ['Source', 'erp.esb.co.id/bom'],
    ['Generated', new Date().toLocaleString('id-ID')],
    [''],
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
      'BOM-MENU-001',
      'Resep Creamy Miso Mian',
      'Menu',
      'Creamy Miso Mian',
      'MNU-001',
      'porsi',
      18500,
      'Active',
      'Main',
      'Miso Base',
      'RM-035',
      'gr',
      45,
      2,
      0.9,
    ],
    [
      '101',
      'BOM-MENU-001',
      'Resep Creamy Miso Mian',
      'Menu',
      'Creamy Miso Mian',
      'MNU-001',
      'porsi',
      18500,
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
      'MNU-002',
      'porsi',
      16200,
      'Active',
      'Main',
      'Chili Flakes',
      'RM-040',
      'gr',
      12,
      0,
      0,
    ],
    [
      '103',
      'BOM-DRK-001',
      'Resep Teh Ocha',
      'Menu',
      'Teh Ocha',
      'DRK-001',
      'gelas',
      3500,
      'Active',
      'Main',
      'Galon (Air)',
      'OP-001',
      'ml',
      250,
      0,
      0,
    ],
    [
      '201',
      'BOM-ASM-001',
      'Prep Kuah Kari Dasar',
      'Assembly',
      'Kuah Kari Dasar',
      'SM-001',
      'L',
      42000,
      'Active',
      'Main',
      'Wortel',
      'VG-002',
      'gr',
      300,
      8,
      24,
    ],
    [
      '301',
      'BOM-DIS-001',
      'Potong Daging Slice',
      'Disassembly',
      'Daging Sapi Gulung',
      'MT-001',
      'gr',
      125000,
      'Active',
      'Output',
      'Daging Slice',
      'MT-002',
      'gr',
      850,
      5,
      42.5,
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Master Bill of Material');
  XLSX.writeFile(wb, 'Template-ESB-Master-BOM.xlsx');
}

export function downloadSampleEsbSalesWorkbook(): void {
  const aoa: unknown[][] = [
    ['Los In Between'],
    ['Sales Menu Recapitulation Report'],
    ['Generated', new Date().toLocaleString('id-ID')],
    [''],
    ['Menu Code', 'Menu Name', 'Category', 'Qty Sold', 'Net Sales'],
    ['POS-001', 'LIB CREAMY MISO', 'Mian', 142, 6390000],
    ['POS-002', 'LIB SPICY NOODLE', 'Mian', 118, 5074000],
    ['POS-003', 'OCHA TEA', 'Beverage', 96, 1440000],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sales Menu Recap');
  XLSX.writeFile(wb, 'Template-ESB-Sales-Menu-Recap.xlsx');
}
