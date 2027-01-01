import type {
  AuditReport,
  Ingredient,
  IngredientCategory,
  IngredientUnit,
  StorageZone,
  Transaction,
} from '../types/inventory';

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
}

interface RawRowSpec {
  sku: string;
  name: string;
  category: IngredientCategory;
  storage: StorageZone;
  unit: IngredientUnit;
  stock: number;
  minStock: number;
  note: string;
  unitCost: number;
  supplier: string;
  needsPhysicalCheck?: boolean;
}

const RAW_OPNAME_ROWS: RawRowSpec[] = [
  { sku: 'TPG-001', name: 'Tepung Segitiga Biru', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'karung', stock: 0.75, minStock: 1, note: '3/4 karung', unitCost: 265000, supplier: 'Distributor Tepung' },
  { sku: 'TPG-002', name: 'Tepung Cakra', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'karung', stock: 0.5, minStock: 1, note: '1/2 karung', unitCost: 285000, supplier: 'Distributor Tepung' },
  { sku: 'DRY-001', name: 'Telor', category: 'Dairy & Pelengkap', storage: 'Chiller', unit: 'krat', stock: 0.5, minStock: 1, note: '1/2 krat', unitCost: 58000, supplier: 'Peternakan Mitra' },
  { sku: 'OPS-001', name: 'Sunlight', category: 'Operasional & Gas', storage: 'Gudang Kering', unit: 'drigen', stock: 1.5, minStock: 1, note: '1 1/2 drigen', unitCost: 72000, supplier: 'Toko Grosir' },
  { sku: 'OPS-002', name: 'Gas', category: 'Operasional & Gas', storage: 'Gudang Kering', unit: 'tabung', stock: 2, minStock: 3, note: '3 kosong, 2 dipakai', unitCost: 215000, supplier: 'Agen Gas' },
  { sku: 'SAU-001', name: 'Base Udon Kikkoman', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'L', stock: 1, minStock: 2, note: '1/2 drigen / 1 L', unitCost: 96000, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-002', name: 'Saus Tiram Kikkoman', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'kg', stock: 2.85, minStock: 2, note: '1/2 x 5,7 kg', unitCost: 68000, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-003', name: 'Saus Yakiniku', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'kg', stock: 2.85, minStock: 2, note: '1/2 x 5,7 kg', unitCost: 74000, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-004', name: 'Kecap Asin Kikkoman', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'kg', stock: 2.85, minStock: 2, note: '1/2 x 5,7 kg', unitCost: 72000, supplier: 'PT Yamato Bumbu' },
  { sku: 'SYR-001', name: 'Kol', category: 'Sayuran Segar', storage: 'Chiller', unit: 'kg', stock: 1, minStock: 2, note: '1 kg', unitCost: 14000, supplier: 'Pasar Induk' },
  { sku: 'SYR-002', name: 'Lemon', category: 'Sayuran Segar', storage: 'Chiller', unit: 'kg', stock: 1.2, minStock: 1, note: '1,2 kg / 18 biji', unitCost: 34000, supplier: 'Pasar Induk' },
  { sku: 'TPG-003', name: 'Kobe Serbaguna', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'gr', stock: 300, minStock: 500, note: '300 gr', unitCost: 38, supplier: 'Toko Grosir' },
  { sku: 'SYR-003', name: 'Wortel', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 1135, minStock: 1000, note: '1.135 gr (56 gr waste)', unitCost: 18, supplier: 'Pasar Induk' },
  { sku: 'SYR-004', name: 'Sereh', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 100, minStock: 200, note: '100 gr', unitCost: 22, supplier: 'Pasar Induk' },
  { sku: 'SYR-005', name: 'Cabe', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 280, minStock: 500, note: '280 gr', unitCost: 65, supplier: 'Pasar Induk' },
  { sku: 'TPG-004', name: 'Pangsit', category: 'Tepung & Kering', storage: 'Chiller', unit: 'gr', stock: 240, minStock: 500, note: '240 gr', unitCost: 36, supplier: 'Supplier Kulit' },
  { sku: 'DRY-002', name: 'Tahu Sutra', category: 'Dairy & Pelengkap', storage: 'Chiller', unit: 'gr', stock: 500, minStock: 400, note: '500 gr', unitCost: 28, supplier: 'Pasar Induk' },
  { sku: 'DGS-001', name: 'Crab Stick', category: 'Daging & Seafood', storage: 'Freezer', unit: 'pcs', stock: 2, minStock: 10, note: '2 pcs', unitCost: 2500, supplier: 'PT Sumber Beku' },
  { sku: 'DRY-003', name: 'Susu Kental Manis', category: 'Dairy & Pelengkap', storage: 'Gudang Kering', unit: 'gr', stock: 187, minStock: 500, note: '187 gr', unitCost: 34, supplier: 'Toko Grosir' },
  { sku: 'SAU-005', name: 'Maestro Mayo', category: 'Saus, Kecap & Minyak', storage: 'Chiller', unit: 'gr', stock: 2097, minStock: 1000, note: '97 gr + 2 kg', unitCost: 36, supplier: 'Toko Grosir' },
  { sku: 'SAU-006', name: 'Prochiz Mayo', category: 'Saus, Kecap & Minyak', storage: 'Chiller', unit: 'gr', stock: 900, minStock: 500, note: '900 gr', unitCost: 39, supplier: 'Toko Grosir' },
  { sku: 'SAU-007', name: 'Del Monte Saus Tomat', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'gr', stock: 650, minStock: 500, note: '650 gr', unitCost: 26, supplier: 'Toko Grosir' },
  { sku: 'MNM-001', name: 'Milak Soy Milk', category: 'Minuman & Sirup', storage: 'Chiller', unit: 'L', stock: 0.5, minStock: 1, note: '1/2 Liter', unitCost: 38000, supplier: 'Distributor Minuman' },
  { sku: 'SYR-006', name: 'Timun', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 400, minStock: 500, note: '400 gr', unitCost: 14, supplier: 'Pasar Induk' },
  { sku: 'BMB-001', name: 'Jahe Giling', category: 'Bumbu & Rempah', storage: 'Chiller', unit: 'gr', stock: 243, minStock: 300, note: '243 gr', unitCost: 52, supplier: 'Pasar Induk' },
  { sku: 'BMB-002', name: 'Acar Jahe', category: 'Bumbu & Rempah', storage: 'Chiller', unit: 'gr', stock: 1100, minStock: 500, note: '1.100 gr', unitCost: 78, supplier: 'PT Yamato Bumbu' },
  { sku: 'DRY-004', name: 'Prochiz Keju (Spread)', category: 'Dairy & Pelengkap', storage: 'Chiller', unit: 'bungkus', stock: 1, minStock: 2, note: '1 bungkus (80 gr)', unitCost: 16500, supplier: 'Toko Grosir' },
  { sku: 'SYR-007', name: 'Wortel + Bombay (buat kari)', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 150, minStock: 300, note: '150 gr', unitCost: 28, supplier: 'Pasar Induk' },
  { sku: 'MNM-002', name: 'Milo', category: 'Minuman & Sirup', storage: 'Gudang Kering', unit: 'kaleng', stock: 12, minStock: 6, note: '12 kaleng', unitCost: 14500, supplier: 'Distributor Minuman' },
  { sku: 'MNM-003', name: 'Schweppes', category: 'Minuman & Sirup', storage: 'Chiller', unit: 'kaleng', stock: 6, minStock: 6, note: '6 kaleng', unitCost: 9500, supplier: 'Distributor Minuman' },
  { sku: 'DGS-002', name: 'Karage', category: 'Daging & Seafood', storage: 'Freezer', unit: 'kg', stock: 1.5, minStock: 2, note: '1,5 kg', unitCost: 84000, supplier: 'PT Sumber Beku' },
  { sku: 'DGS-003', name: 'Daging Sapi Gulung', category: 'Daging & Seafood', storage: 'Freezer', unit: 'gr', stock: 480, minStock: 800, note: '6 x 80 gr', unitCost: 155, supplier: 'PT Sumber Beku' },
  { sku: 'DGS-004', name: 'Udang', category: 'Daging & Seafood', storage: 'Freezer', unit: 'kg', stock: 0, minStock: 1, note: '(belum ada angka — perlu cek fisik)', unitCost: 135000, supplier: 'Supplier Seafood', needsPhysicalCheck: true },
  { sku: 'SYR-008', name: 'Paprika', category: 'Sayuran Segar', storage: 'Chiller', unit: 'gr', stock: 100, minStock: 250, note: '100 gr', unitCost: 82, supplier: 'Pasar Induk' },
  { sku: 'SYR-009', name: 'Bombay', category: 'Sayuran Segar', storage: 'Gudang Kering', unit: 'gr', stock: 2182, minStock: 1000, note: '1.382 gr + 800 gr', unitCost: 34, supplier: 'Pasar Induk' },
  { sku: 'BMB-003', name: 'Miso Base', category: 'Bumbu & Rempah', storage: 'Chiller', unit: 'gr', stock: 1158, minStock: 1000, note: '1.158 gr', unitCost: 145, supplier: 'PT Yamato Bumbu' },
  { sku: 'BMB-004', name: 'Wasabi Powder', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 943, minStock: 300, note: '943 gr', unitCost: 185, supplier: 'PT Yamato Bumbu' },
  { sku: 'BMB-005', name: 'Palm Sugar', category: 'Bumbu & Rempah', storage: 'Gudang Kering', unit: 'gr', stock: 217, minStock: 500, note: '217 gr', unitCost: 42, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-006', name: 'Wijen Hitam', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 371, minStock: 250, note: '110 gr + 261 gr', unitCost: 110, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-007', name: 'Bubuk Cabai', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 1230, minStock: 500, note: '960 gr + 270 gr', unitCost: 88, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-008', name: 'Chili Flakes', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 2005, minStock: 800, note: '505 gr + 1 1/2 kg', unitCost: 92, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-009', name: 'Gula', category: 'Bumbu & Rempah', storage: 'Gudang Kering', unit: 'gr', stock: 998, minStock: 1500, note: '998 gr', unitCost: 18, supplier: 'Toko Grosir' },
  { sku: 'BMB-010', name: 'Sasa', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 500, minStock: 300, note: '500 gr', unitCost: 48, supplier: 'Toko Grosir' },
  { sku: 'BMB-011', name: 'Kencur', category: 'Bumbu & Rempah', storage: 'Gudang Kering', unit: 'gr', stock: 361, minStock: 250, note: '361 gr', unitCost: 58, supplier: 'Pasar Induk' },
  { sku: 'BMB-012', name: 'Wijen Putih', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 143, minStock: 300, note: '143 gr', unitCost: 92, supplier: 'Toko Bahan Asia' },
  { sku: 'DRY-005', name: 'Diamond (Susu)', category: 'Dairy & Pelengkap', storage: 'Gudang Kering', unit: 'karton', stock: 2, minStock: 1, note: '2 karton', unitCost: 235000, supplier: 'Distributor Minuman' },
  { sku: 'BMB-013', name: 'Gula Kelapa', category: 'Bumbu & Rempah', storage: 'Gudang Kering', unit: 'gr', stock: 500, minStock: 300, note: '500 gr', unitCost: 34, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-014', name: 'Takara Balado', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 200, minStock: 300, note: '200 gr', unitCost: 62, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-015', name: 'Nori Miso', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 50, minStock: 150, note: '50 gr', unitCost: 190, supplier: 'PT Yamato Bumbu' },
  { sku: 'BMB-016', name: 'Gula Aren', category: 'Bumbu & Rempah', storage: 'Gudang Kering', unit: 'gr', stock: 250, minStock: 400, note: '250 gr', unitCost: 44, supplier: 'Toko Bahan Asia' },
  { sku: 'BMB-017', name: 'Bumbu Rendang', category: 'Bumbu & Rempah', storage: 'Chiller', unit: 'kg', stock: 1, minStock: 0.5, note: '1 kg', unitCost: 95000, supplier: 'Supplier Bumbu' },
  { sku: 'TPG-005', name: 'Tepung Beras', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'kg', stock: 4, minStock: 2, note: '4 kg', unitCost: 18500, supplier: 'Distributor Tepung' },
  { sku: 'TPG-006', name: 'Tapioka', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'gr', stock: 750, minStock: 1000, note: '1/2 kg + 250 gr', unitCost: 22, supplier: 'Distributor Tepung' },
  { sku: 'DRY-006', name: 'Nori Ramen', category: 'Dairy & Pelengkap', storage: 'Gudang Kering', unit: 'bungkus', stock: 12, minStock: 5, note: '12 bungkus', unitCost: 34000, supplier: 'PT Yamato Bumbu' },
  { sku: 'DRY-007', name: 'Nori Sushi', category: 'Dairy & Pelengkap', storage: 'Gudang Kering', unit: 'bungkus', stock: 0, minStock: 3, note: '(belum ada angka) —', unitCost: 68000, supplier: 'PT Yamato Bumbu', needsPhysicalCheck: true },
  { sku: 'SAU-008', name: 'Mizkan', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 0.2, minStock: 1, note: '(tinggal dikit)', unitCost: 65000, supplier: 'PT Yamato Bumbu' },
  { sku: 'MNM-004', name: 'V-Soy', category: 'Minuman & Sirup', storage: 'Gudang Kering', unit: 'kotak', stock: 2, minStock: 2, note: '2 kotak', unitCost: 28000, supplier: 'Distributor Minuman' },
  { sku: 'SAU-009', name: 'Minyak Kita', category: 'Saus, Kecap & Minyak', storage: 'Gudang Kering', unit: 'L', stock: 8, minStock: 4, note: '4 x 2 L', unitCost: 17500, supplier: 'Toko Grosir' },
  { sku: 'SAU-010', name: 'Fish Sauce', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'ml', stock: 500, minStock: 300, note: '500 ml', unitCost: 56, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-011', name: 'Minyak Wijen', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'ml', stock: 500, minStock: 300, note: '500 ml', unitCost: 145, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-012', name: 'Kecap Asin Anggur', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 2, minStock: 1, note: '2 botol', unitCost: 34000, supplier: 'Toko Bahan Asia' },
  { sku: 'SAU-013', name: 'Kecap Manis Anggur', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 0.5, minStock: 1, note: '1/2 botol', unitCost: 32000, supplier: 'Toko Bahan Asia' },
  { sku: 'SAU-014', name: 'Rice Vinegar Narcissus', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 0.2, minStock: 1, note: '(tinggal dikit)', unitCost: 42000, supplier: 'Toko Bahan Asia' },
  { sku: 'MNM-005', name: 'Tofico Yuzu', category: 'Minuman & Sirup', storage: 'Rak Bumbu', unit: 'botol', stock: 1, minStock: 1, note: '1 botol', unitCost: 118000, supplier: 'Distributor Minuman' },
  { sku: 'MNM-006', name: 'Dripp Jasmine', category: 'Minuman & Sirup', storage: 'Rak Bumbu', unit: 'botol', stock: 0.75, minStock: 1, note: '3/4 botol (760 ml)', unitCost: 115000, supplier: 'Distributor Minuman' },
  { sku: 'MNM-007', name: 'Dripp Yuzu Fruit', category: 'Minuman & Sirup', storage: 'Rak Bumbu', unit: 'botol', stock: 1, minStock: 1, note: '1 botol (760 ml)', unitCost: 115000, supplier: 'Distributor Minuman' },
  { sku: 'TPG-007', name: 'Maizena', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'kg', stock: 2, minStock: 1, note: '2 kg', unitCost: 24000, supplier: 'Distributor Tepung' },
  { sku: 'BMB-018', name: 'Citric Acid', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'bungkus', stock: 3, minStock: 1, note: '3 bungkus', unitCost: 12000, supplier: 'Toko Bahan Asia' },
  { sku: 'MNM-008', name: 'Roun', category: 'Minuman & Sirup', storage: 'Rak Bumbu', unit: 'botol', stock: 1, minStock: 1, note: '1 botol', unitCost: 95000, supplier: 'Distributor Minuman' },
  { sku: 'SAU-015', name: 'Air Abu', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 0.75, minStock: 0.5, note: '3/4 botol (650 ml)', unitCost: 36000, supplier: 'Toko Bahan Asia' },
  { sku: 'SAU-016', name: 'Saus Manis Kikkoman', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'ml', stock: 100, minStock: 300, note: '100 ml', unitCost: 98, supplier: 'PT Yamato Bumbu' },
  { sku: 'DRY-008', name: 'Dried Seaweed', category: 'Dairy & Pelengkap', storage: 'Gudang Kering', unit: 'bungkus', stock: 1, minStock: 1, note: '1 bungkus', unitCost: 48000, supplier: 'PT Yamato Bumbu' },
  { sku: 'BMB-019', name: 'Seaweed Flakes', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'gr', stock: 50, minStock: 150, note: '50 gr', unitCost: 240, supplier: 'PT Yamato Bumbu' },
  { sku: 'MNM-009', name: 'Butterfly Pea Powder (Long Beach)', category: 'Minuman & Sirup', storage: 'Rak Bumbu', unit: 'gr', stock: 100, minStock: 150, note: '100 gr', unitCost: 380, supplier: 'Distributor Minuman' },
  { sku: 'TPG-008', name: 'Barley', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'gr', stock: 850, minStock: 400, note: '850 gr', unitCost: 48, supplier: 'Toko Bahan Asia' },
  { sku: 'TPG-009', name: 'Beras Ketan', category: 'Tepung & Kering', storage: 'Gudang Kering', unit: 'gr', stock: 238, minStock: 500, note: '238 gr', unitCost: 28, supplier: 'Toko Grosir' },
  { sku: 'BMB-020', name: 'Curry Block', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'bungkus', stock: 0, minStock: 2, note: '(habis) 0', unitCost: 48000, supplier: 'PT Yamato Bumbu' },
  { sku: 'BMB-021', name: 'Curry Paste', category: 'Bumbu & Rempah', storage: 'Rak Bumbu', unit: 'bungkus', stock: 0, minStock: 2, note: '(habis) 0', unitCost: 44000, supplier: 'PT Yamato Bumbu' },
  { sku: 'SAU-017', name: 'L&P (Lea & Perrins)', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'ml', stock: 100, minStock: 250, note: '100 ml', unitCost: 210, supplier: 'Toko Bahan Asia' },
  { sku: 'DGS-005', name: 'Daging Slice', category: 'Daging & Seafood', storage: 'Freezer', unit: 'kg', stock: 1.5, minStock: 2, note: '1,5 kg', unitCost: 148000, supplier: 'PT Sumber Beku' },
  { sku: 'SAU-018', name: 'Indofood Saus Sambal', category: 'Saus, Kecap & Minyak', storage: 'Rak Bumbu', unit: 'botol', stock: 0.5, minStock: 1, note: '(ukuran sedang) — perlu cek fisik', unitCost: 22000, supplier: 'Toko Grosir', needsPhysicalCheck: true },
  { sku: 'OPS-003', name: 'Galon (Air)', category: 'Operasional & Gas', storage: 'Gudang Kering', unit: 'galon', stock: 1, minStock: 2, note: '1 penuh', unitCost: 22000, supplier: 'Depot Air' },
];

export const SEED_INGREDIENTS: Ingredient[] = RAW_OPNAME_ROWS.map((row, idx) => ({
  id: `ing-${idx + 1}-${row.sku.toLowerCase()}`,
  sku: row.sku,
  name: row.name,
  category: row.category,
  storage: row.storage,
  stock: row.stock,
  minStock: row.minStock,
  unit: row.unit,
  note: row.note,
  unitCost: row.unitCost,
  supplier: row.supplier,
  needsPhysicalCheck: Boolean(row.needsPhysicalCheck),
  lastUpdatedAt: hoursAgo(Math.min(72, 1 + (idx % 12) * 2)),
  lastOpnameAt: hoursAgo(row.needsPhysicalCheck ? 96 : 2 + (idx % 18)),
}));

export const SEED_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-lib-1',
    ingredientId: SEED_INGREDIENTS[12].id, // Wortel
    ingredientName: 'Wortel',
    unit: 'gr',
    type: 'waste',
    delta: -56,
    stockBefore: 1191,
    stockAfter: 1135,
    valueIdr: 1008,
    staffName: 'Tim Gudang',
    notes: 'Sortir wortel waste tercatat di opname (56 gr)',
    createdAt: hoursAgo(1),
  },
  {
    id: 'tx-lib-2',
    ingredientId: SEED_INGREDIENTS[76].id, // Curry Block
    ingredientName: 'Curry Block',
    unit: 'bungkus',
    type: 'keluar',
    delta: -1,
    stockBefore: 1,
    stockAfter: 0,
    valueIdr: 48000,
    staffName: 'Tim Gudang',
    notes: 'Stok terakhir keluar — masuk daftar beli Selasa/Jumat',
    createdAt: hoursAgo(2),
  },
  {
    id: 'tx-lib-3',
    ingredientId: SEED_INGREDIENTS[77].id, // Curry Paste
    ingredientName: 'Curry Paste',
    unit: 'bungkus',
    type: 'keluar',
    delta: -1,
    stockBefore: 1,
    stockAfter: 0,
    valueIdr: 44000,
    staffName: 'Tim Gudang',
    notes: 'Stok terakhir keluar — masuk daftar beli Selasa/Jumat',
    createdAt: hoursAgo(2),
  },
  {
    id: 'tx-lib-4',
    ingredientId: SEED_INGREDIENTS[4].id, // Gas
    ingredientName: 'Gas',
    unit: 'tabung',
    type: 'keluar',
    delta: -1,
    stockBefore: 3,
    stockAfter: 2,
    valueIdr: 215000,
    staffName: 'Tim Gudang',
    notes: '3 tabung kosong siap tukar, 2 sedang dipakai',
    createdAt: hoursAgo(5),
  },
  {
    id: 'tx-lib-5',
    ingredientId: SEED_INGREDIENTS[57].id, // Minyak Kita
    ingredientName: 'Minyak Kita',
    unit: 'L',
    type: 'masuk',
    delta: 8,
    stockBefore: 0,
    stockAfter: 8,
    valueIdr: 140000,
    staffName: 'Tim Gudang',
    notes: 'Restock 4 x 2 L diterima lengkap',
    createdAt: hoursAgo(12),
  },
  {
    id: 'tx-lib-6',
    ingredientId: SEED_INGREDIENTS[28].id, // Milo
    ingredientName: 'Milo',
    unit: 'kaleng',
    type: 'masuk',
    delta: 12,
    stockBefore: 0,
    stockAfter: 12,
    valueIdr: 174000,
    staffName: 'Tim Gudang',
    notes: 'Penerimaan rutin gudang kering',
    createdAt: hoursAgo(18),
  },
];

export const INITIAL_AUDIT_REPORT: AuditReport | null = null;
