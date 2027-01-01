export type StorageZone = 'Chiller' | 'Freezer' | 'Gudang Kering' | 'Rak Bumbu';

export type IngredientCategory =
  | 'Tepung & Kering'
  | 'Daging & Seafood'
  | 'Sayuran Segar'
  | 'Bumbu & Rempah'
  | 'Saus, Kecap & Minyak'
  | 'Minuman & Sirup'
  | 'Dairy & Pelengkap'
  | 'Operasional & Gas';

export type IngredientUnit =
  | 'gr'
  | 'kg'
  | 'ml'
  | 'L'
  | 'pcs'
  | 'biji'
  | 'lembar'
  | 'pack'
  | 'karung'
  | 'krat'
  | 'drigen'
  | 'tabung'
  | 'bungkus'
  | 'kaleng'
  | 'karton'
  | 'kotak'
  | 'botol'
  | 'galon';

export type StockStatus = 'habis' | 'menipis' | 'perlu_cek' | 'aman';

export type TransactionType = 'masuk' | 'keluar' | 'waste' | 'penyesuaian';

export type AppView = 'dashboard' | 'bahan' | 'transaksi' | 'opname' | 'resep' | 'esb_sync' | 'audit';

export type EngineMode = 'gemini_live' | 'smart_local';

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  category: IngredientCategory;
  storage: StorageZone;
  stock: number;
  minStock: number;
  unit: IngredientUnit;
  /** Optional conversion note, e.g. "Miso Base" or "1 pack = 1.000 gr" */
  note: string;
  /** Optional pack size in base unit for dual display */
  packSize?: number;
  /** Cost per 1 base unit in Rupiah (IDR) */
  unitCost: number;
  supplier: string;
  needsPhysicalCheck: boolean;
  lastUpdatedAt: string;
  lastOpnameAt: string;
  /** Latest incoming (masuk) transaction date ISO string */
  lastInAt?: string;
  /** Latest outgoing (keluar/waste) transaction date ISO string */
  lastOutAt?: string;
}

export interface Transaction {
  id: string;
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  type: TransactionType;
  /** Always signed delta: positive for masuk, negative for keluar/waste, +/- for penyesuaian */
  delta: number;
  stockBefore: number;
  stockAfter: number;
  /** Total cost value impact in IDR (unsigned absolute cost or signed depending on context) */
  valueIdr: number;
  staffName: string;
  notes: string;
  createdAt: string;
}

export interface OpnameDraftEntry {
  ingredientId: string;
  physicalCount: number;
}

export interface OpnameLog {
  id: string;
  staffName: string;
  storageFilter: StorageZone | 'Semua';
  itemsChecked: number;
  adjustedCount: number;
  netVarianceIdr: number;
  createdAt: string;
}

export type AuditSeverity = 'MERAH' | 'KUNING';

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  title: string;
  problem: string;
  impact: string;
  recommendation: string;
  relatedIngredientIds: string[];
  actionType: 'restock' | 'opname' | 'waste' | 'review' | 'bom_sync';
}

export interface AuditChecklistItem {
  id: string;
  label: string;
  priority: 'Tinggi' | 'Sedang' | 'Rutin';
  completed: boolean;
  relatedIngredientId?: string;
}

export interface AuditReport {
  id: string;
  generatedAt: string;
  engine: EngineMode;
  healthScore: number;
  summary: string;
  findings: AuditFinding[];
  checklist: AuditChecklistItem[];
}

export interface ToastMessage {
  id: string;
  variant: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface DrawerState {
  kind: 'none' | 'ingredient_form' | 'transaction_form';
  ingredientId?: string;
  presetTxType?: TransactionType;
}

export type BomType = 'Menu' | 'Assembly' | 'Disassembly';

export interface BomMaterial {
  role: string;
  materialName: string;
  productCode: string;
  unit: string;
  qty: number;
  wastePercent: number;
  wasteQty: number;
}

export interface BomRecipe {
  id: string;
  bomId: string;
  bomCode: string;
  name: string;
  type: BomType;
  mainProduct: string;
  productCode: string;
  unit: string;
  bomCostTotal: number;
  status: string;
  materials: BomMaterial[];
}

export interface BomImportMeta {
  filename: string;
  importedAt: string;
  headerRow: number;
  rawRowCount: number;
  recipeCount: number;
  materialRowCount: number;
  menuCount: number;
  assemblyCount: number;
  disassemblyCount: number;
  missingBomCodeCount: number;
  metadataNote: string;
}

export interface EsbSalesMenuItem {
  id: string;
  menuName: string;
  menuCode?: string;
  category?: string;
  qtySold: number;
  totalSalesIdr: number;
}

export interface EsbSalesImportMeta {
  filename: string;
  importedAt: string;
  menuCount: number;
  totalQtySold: number;
  totalSalesIdr: number;
}

export type BomGapStatus = 'linked_exact' | 'linked_manual' | 'mismatch_suggested' | 'unlinked';

export interface BomGapItem {
  salesMenu: EsbSalesMenuItem;
  status: BomGapStatus;
  matchedRecipe?: BomRecipe;
  suggestedRecipe?: BomRecipe;
  matchScore: number;
  riskReason: string;
}

export interface BomGapAnalysis {
  items: BomGapItem[];
  riskyItems: BomGapItem[];
  linkedCount: number;
  mismatchCount: number;
  unlinkedCount: number;
  recipesMissingBomCode: BomRecipe[];
  unmatchedRecipes: BomRecipe[];
}

export interface BomAuditSnapshot {
  totalRecipes: number;
  menuCount: number;
  assemblyCount: number;
  disassemblyCount: number;
  salesMenuCount: number;
  missingBomCodeCount: number;
  missingBomCodeNames: string[];
  unlinkedSalesMenus: Array<{
    menuName: string;
    qtySold: number;
    totalSalesIdr: number;
    status: 'mismatch_suggested' | 'unlinked';
    suggestedRecipeName?: string;
  }>;
  highWasteMaterials: Array<{
    recipeName: string;
    materialName: string;
    wastePercent: number;
    qty: number;
    unit: string;
  }>;
}

