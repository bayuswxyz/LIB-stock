import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function hasConfiguredApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI | null {
  if (!hasConfiguredApiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface IncomingIngredient {
  id: string;
  name: string;
  category: string;
  storage: string;
  stock: number;
  minStock: number;
  unit: string;
  unitCost: number;
  needsPhysicalCheck: boolean;
}

interface IncomingTransaction {
  ingredientId: string;
  ingredientName: string;
  type: string;
  delta: number;
  unit: string;
  valueIdr: number;
  notes: string;
  createdAt: string;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: hasConfiguredApiKey(),
      engine: hasConfiguredApiKey() ? 'gemini_live' : 'smart_local',
    });
  });

  app.post('/api/audit', async (req: Request, res: Response) => {
    const body = req.body as {
      ingredients?: unknown;
      transactions?: unknown;
      kpis?: unknown;
      bomSnapshot?: unknown;
    };

    if (!Array.isArray(body?.ingredients) || !Array.isArray(body?.transactions)) {
      res.status(400).json({ error: 'Payload ingredients dan transactions wajib berupa array.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        engine: 'smart_local',
        error: 'Mesin Gemini AI belum aktif di server. Menjalankan mode Smart Local.',
      });
      return;
    }

    const ingredients = (body.ingredients as IncomingIngredient[]).slice(0, 85).map((i) => ({
      id: String(i.id || ''),
      name: String(i.name || ''),
      category: String(i.category || ''),
      storage: String(i.storage || ''),
      stock: Number(i.stock || 0),
      minStock: Number(i.minStock || 0),
      unit: String(i.unit || ''),
      unitCost: Number(i.unitCost || 0),
      needsPhysicalCheck: Boolean(i.needsPhysicalCheck),
    }));

    const transactions = (body.transactions as IncomingTransaction[]).slice(0, 60).map((t) => ({
      ingredientId: String(t.ingredientId || ''),
      ingredientName: String(t.ingredientName || ''),
      type: String(t.type || ''),
      delta: Number(t.delta || 0),
      unit: String(t.unit || ''),
      valueIdr: Number(t.valueIdr || 0),
      notes: String(t.notes || ''),
      createdAt: String(t.createdAt || ''),
    }));

    const hasBom = Boolean(body.bomSnapshot && typeof body.bomSnapshot === 'object');

    const promptParts = [
      'Anda adalah Auditor Inventaris F&B untuk LIB opname Bahan baku.',
      hasBom
        ? 'Analisis data stok bahan mentah, riwayat transaksi, DAN snapshot Master Bill of Material (BOM) / Gap Analysis ESB POS berikut.'
        : 'Analisis data bahan mentah dan riwayat transaksi berikut.',
      hasBom
        ? 'Deteksi potensi kebocoran bahan baku akibat menu terjual ESB POS yang belum ter-link ke resep BOM (beda nama/belum ter-mapping), resep tanpa Bom Code, serta bahan baku dengan Waste % tinggi di dalam resep BOM — di samping stok habis, menipis, susut/waste, dan opname fisik.'
        : 'Fokus pada ketersediaan stok bahan mentah, batas minimum, restock supplier, selisih stok opname fisik, kerusakan/susut penyimpanan, dan rotasi FIFO.',
      'Tulis dalam Bahasa Indonesia yang ringkas, lugas, dan dapat langsung ditindaklanjuti.',
      'Buat skor kesehatan 0-100, ringkasan eksekutif 1-2 kalimat, 2 sampai 6 temuan dengan severity "MERAH" (habis/susut berat/menu laris belum memotong stok) atau "KUNING" (menipis/perlu opname/Bom Code kosong), dan 3 sampai 6 item checklist tindakan.',
      'Gunakan id bahan baku yang persis sama dengan input pada relatedIngredientIds dan relatedIngredientId. Untuk temuan terkait mapping BOM/ESB POS gunakan actionType "bom_sync" dan relatedIngredientIds [].',
      '',
      `Data KPI: ${JSON.stringify(body.kpis ?? {})}`,
      `Data Bahan Mentah: ${JSON.stringify(ingredients)}`,
      `Riwayat Transaksi Terbaru: ${JSON.stringify(transactions)}`,
    ];

    if (hasBom) {
      promptParts.push(`Snapshot Master BOM & Gap Analysis ESB: ${JSON.stringify(body.bomSnapshot)}`);
    }

    const prompt = promptParts.join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: hasBom
          ? 'Berikan output JSON valid sesuai schema. Analisis stok bahan mentah, susut/waste, stok opname fisik, serta deteksi kebocoran stok berdasarkan data nyata Master Bill of Material (BOM) ESB Core dan menu ESB POS yang belum ter-link.'
          : 'Berikan output JSON valid sesuai schema. Fokus pada kontrol stok bahan mentah, penerimaan supplier, kualitas penyimpanan, FIFO, susut/waste, dan stok opname fisik.',
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              healthScore: { type: 'integer', description: 'Skor kesehatan inventaris 0 sampai 100.' },
              summary: { type: 'string', description: 'Ringkasan eksekutif 1-2 kalimat.' },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    severity: { type: 'string', enum: ['MERAH', 'KUNING'] },
                    title: { type: 'string' },
                    problem: { type: 'string' },
                    impact: { type: 'string' },
                    recommendation: { type: 'string' },
                    relatedIngredientIds: { type: 'array', items: { type: 'string' } },
                    actionType: { type: 'string', enum: ['restock', 'opname', 'waste', 'review', 'bom_sync'] },
                  },
                  required: ['id', 'severity', 'title', 'problem', 'impact', 'recommendation', 'relatedIngredientIds', 'actionType'],
                },
              },
              checklist: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    priority: { type: 'string', enum: ['Tinggi', 'Sedang', 'Rutin'] },
                    relatedIngredientId: { type: 'string' },
                  },
                  required: ['id', 'label', 'priority'],
                },
              },
            },
            required: ['healthScore', 'summary', 'findings', 'checklist'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          engine: 'smart_local',
          error: 'Respon kosong dari Gemini API.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        healthScore?: number;
        summary?: string;
        findings?: Array<Record<string, unknown>>;
        checklist?: Array<Record<string, unknown>>;
      };

      const score = Math.max(0, Math.min(100, Math.round(Number(parsed.healthScore ?? 70))));
      const nowIso = new Date().toISOString();

      res.json({
        engine: 'gemini_live',
        report: {
          id: `audit-gemini-${Date.now()}`,
          generatedAt: nowIso,
          engine: 'gemini_live',
          healthScore: score,
          summary: String(parsed.summary ?? ''),
          findings: Array.isArray(parsed.findings) ? parsed.findings : [],
          checklist: Array.isArray(parsed.checklist)
            ? parsed.checklist.map((item) => ({
                ...item,
                completed: false,
              }))
            : [],
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan Gemini AI.';
      console.error('[api/audit] error:', message);
      res.status(502).json({
        engine: 'smart_local',
        error: 'Layanan Gemini AI sedang tidak tersedia.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIB opname Bahan baku server listening on http://localhost:${PORT} (${isProduction ? 'prod' : 'dev'})`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
