import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { createProjectZipBuffer } from './server/zipProject';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = path.resolve(process.cwd(), process.env.DENTRA_DB_PATH || 'dentra_lab.db');
const CONFIGURED_API_KEY = (process.env.DENTRA_API_KEY || '').trim();

const ALLOWED_PROTOCOLS = new Set([
  'Verti-Prep / BOPT',
  'Chamfer / Rounded Shoulder',
  'Minimally Invasive / Veneer Prep',
  'Implant Screw-Retained',
  'Implant Cement-Retained',
]);

const ALLOWED_MATERIALS = new Set(['Zircon', 'Veneer', 'E.max Crown']);

const ALLOWED_IMPRESSIONS = new Set(['Intraoral Scan', 'Rubber Base']);

const VALID_TEETH = new Set([
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
]);

const STAGE_LABELS: Record<string, string> = {
  new_order: 'طلب جديد من العيادة - بانتظار المراجعة/السكان',
  design_approved: 'تمت موافقة التصميم',
  try_in_requested: 'طلب بروفة (Try-in)',
  final_delivered: 'استلام نهائي',
};

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS lab_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial TEXT UNIQUE NOT NULL,
    clinic_name TEXT NOT NULL,
    doctor_name TEXT NOT NULL DEFAULT '',
    patient_name TEXT NOT NULL,
    teeth_chart TEXT NOT NULL,
    bridge_mode INTEGER NOT NULL DEFAULT 0,
    bridge_connections TEXT NOT NULL DEFAULT '[]',
    protocol TEXT NOT NULL,
    material TEXT NOT NULL,
    shade TEXT NOT NULL,
    impression_type TEXT NOT NULL DEFAULT 'Intraoral Scan',
    pmma_required INTEGER NOT NULL DEFAULT 0,
    model_required INTEGER NOT NULL DEFAULT 0,
    review_design_before_execution INTEGER NOT NULL DEFAULT 1,
    delivery_date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    stage TEXT NOT NULL DEFAULT 'new_order',
    lab_stage_label TEXT NOT NULL DEFAULT 'طلب جديد من العيادة - بانتظار المراجعة/السكان',
    timeline TEXT NOT NULL DEFAULT '[]',
    created_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toIsoDate(copy);
}

interface RawOrderRow {
  id: number;
  serial: string;
  clinic_name: string;
  doctor_name: string;
  patient_name: string;
  teeth_chart: string;
  bridge_mode: number;
  bridge_connections: string;
  protocol: string;
  material: string;
  shade: string;
  impression_type: string;
  pmma_required: number;
  model_required: number;
  review_design_before_execution: number;
  delivery_date: string;
  notes: string;
  stage: string;
  lab_stage_label: string;
  timeline: string;
  created_date: string;
  created_at: string;
}

function hydrateOrder(row: RawOrderRow) {
  return {
    id: `lab-${row.id}`,
    serial: row.serial,
    clinic_name: row.clinic_name,
    doctor_name: row.doctor_name,
    patient_name: row.patient_name,
    teeth_chart: JSON.parse(row.teeth_chart) as number[],
    bridge_mode: Boolean(row.bridge_mode),
    bridge_connections: JSON.parse(row.bridge_connections) as string[],
    protocol: row.protocol,
    material: row.material,
    shade: row.shade,
    impression_type: row.impression_type,
    pmma_required: Boolean(row.pmma_required),
    model_required: Boolean(row.model_required),
    review_design_before_execution: Boolean(row.review_design_before_execution),
    delivery_date: row.delivery_date,
    notes: row.notes,
    stage: row.stage,
    lab_stage_label: row.lab_stage_label,
    sync_status: 'synced' as const,
    timeline: JSON.parse(row.timeline) as Array<{
      stage: string;
      label: string;
      timestamp: string;
    }>,
    created_date: row.created_date,
    created_at: row.created_at,
  };
}

function seedInitialOrdersIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) as total FROM lab_orders').get() as {
    total: number;
  };
  if (countRow.total > 0) return;

  const now = new Date();
  const seeds = [
    {
      serial: '#DNT-001',
      clinic_name: 'عيادة د. أحمد قمر',
      doctor_name: 'د. أحمد قمر',
      patient_name: 'سارة محمود الشاذلي',
      teeth_chart: [13, 12, 11, 21, 22, 23],
      bridge_mode: 0,
      bridge_connections: [],
      protocol: 'Minimally Invasive / Veneer Prep',
      material: 'Veneer',
      shade: '1M1',
      impression_type: 'Intraoral Scan',
      pmma_required: 1,
      model_required: 1,
      review_design_before_execution: 1,
      delivery_date: addDays(now, 3),
      notes: 'تناسق خط الابتسامة مع شفافية طبيعية في الحافة القاطعة (Incisal translucency).',
      stage: 'design_approved',
      lab_stage_label: STAGE_LABELS.design_approved,
      created_date: addDays(now, -2),
      created_at: new Date(now.getTime() - 48 * 3600 * 1000).toISOString(),
      timeline: [
        {
          stage: 'new_order',
          label: STAGE_LABELS.new_order,
          timestamp: new Date(now.getTime() - 48 * 3600 * 1000).toISOString(),
        },
        {
          stage: 'design_approved',
          label: STAGE_LABELS.design_approved,
          timestamp: new Date(now.getTime() - 18 * 3600 * 1000).toISOString(),
        },
      ],
    },
    {
      serial: '#DNT-002',
      clinic_name: 'عيادة د. أحمد قمر',
      doctor_name: 'د. أحمد قمر',
      patient_name: 'كريم عبد الله منصور',
      teeth_chart: [16, 15, 14],
      bridge_mode: 1,
      bridge_connections: ['16-15', '15-14'],
      protocol: 'Verti-Prep / BOPT',
      material: 'Zircon',
      shade: '2M2',
      impression_type: 'Intraoral Scan',
      pmma_required: 1,
      model_required: 0,
      review_design_before_execution: 1,
      delivery_date: addDays(now, 2),
      notes: 'مراعاة بروفايل اللثة BOPT مع إغلاق نقاط التماس بإحكام.',
      stage: 'try_in_requested',
      lab_stage_label: STAGE_LABELS.try_in_requested,
      created_date: addDays(now, -3),
      created_at: new Date(now.getTime() - 72 * 3600 * 1000).toISOString(),
      timeline: [
        {
          stage: 'new_order',
          label: STAGE_LABELS.new_order,
          timestamp: new Date(now.getTime() - 72 * 3600 * 1000).toISOString(),
        },
        {
          stage: 'design_approved',
          label: STAGE_LABELS.design_approved,
          timestamp: new Date(now.getTime() - 36 * 3600 * 1000).toISOString(),
        },
        {
          stage: 'try_in_requested',
          label: STAGE_LABELS.try_in_requested,
          timestamp: new Date(now.getTime() - 10 * 3600 * 1000).toISOString(),
        },
      ],
    },
    {
      serial: '#DNT-003',
      clinic_name: 'عيادة د. أحمد قمر',
      doctor_name: 'د. أحمد قمر',
      patient_name: 'نورهان طارق فؤاد',
      teeth_chart: [46],
      bridge_mode: 0,
      bridge_connections: [],
      protocol: 'Implant Screw-Retained',
      material: 'E.max Crown',
      shade: '2M3',
      impression_type: 'Rubber Base',
      pmma_required: 0,
      model_required: 1,
      review_design_before_execution: 1,
      delivery_date: addDays(now, 5),
      notes: 'تجهيز Ti-Base متوافق مع فتحة برغي مركزية.',
      stage: 'new_order',
      lab_stage_label: STAGE_LABELS.new_order,
      created_date: toIsoDate(now),
      created_at: new Date(now.getTime() - 3 * 3600 * 1000).toISOString(),
      timeline: [
        {
          stage: 'new_order',
          label: STAGE_LABELS.new_order,
          timestamp: new Date(now.getTime() - 3 * 3600 * 1000).toISOString(),
        },
      ],
    },
  ];

  const insertStmt = db.prepare(`
    INSERT INTO lab_orders (
      serial, clinic_name, doctor_name, patient_name, teeth_chart,
      bridge_mode, bridge_connections, protocol, material, shade,
      impression_type, pmma_required, model_required,
      review_design_before_execution, delivery_date, notes,
      stage, lab_stage_label, timeline, created_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of seeds) {
    insertStmt.run(
      s.serial,
      s.clinic_name,
      s.doctor_name,
      s.patient_name,
      JSON.stringify(s.teeth_chart),
      s.bridge_mode,
      JSON.stringify(s.bridge_connections),
      s.protocol,
      s.material,
      s.shade,
      s.impression_type,
      s.pmma_required,
      s.model_required,
      s.review_design_before_execution,
      s.delivery_date,
      s.notes,
      s.stage,
      s.lab_stage_label,
      JSON.stringify(s.timeline),
      s.created_date,
      s.created_at
    );
  }
}

seedInitialOrdersIfEmpty();

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyApiKey(req: Request): boolean {
  if (!CONFIGURED_API_KEY) {
    // Allow seamless built-in preview when DENTRA_API_KEY is not configured yet
    return true;
  }
  const headerKey = String(req.headers['x-api-key'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerKey = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const provided = headerKey || bearerKey;
  if (!provided) return false;
  return constantTimeEquals(provided, CONFIGURED_API_KEY);
}

function generateNextSerial(): string {
  const row = db
    .prepare('SELECT MAX(id) as maxId FROM lab_orders')
    .get() as { maxId: number | null };
  const nextNum = (row?.maxId ?? 0) + 1;
  return `#DNT-${String(nextNum).padStart(3, '0')}`;
}

const sseClients = new Set<Response>();

function broadcastLabEvent(event: string, payload: unknown) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/lab/health', (_req: Request, res: Response) => {
    const row = db
      .prepare('SELECT COUNT(*) as total FROM lab_orders')
      .get() as { total: number };
    res.json({
      ok: true,
      service: 'DENTRA Dental Lab SQLite Server',
      authConfigured: Boolean(CONFIGURED_API_KEY),
      totalOrders: row.total,
    });
  });

  app.get('/api/export-project.zip', (_req: Request, res: Response) => {
    try {
      const { buffer } = createProjectZipBuffer(process.cwd());
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="dentra-dental-lab-github.zip"'
      );
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch {
      res.status(500).json({ ok: false, error: 'تعذر تجهيز ملف ZIP للمشروع' });
    }
  });

  app.get('/api/lab/orders', (req: Request, res: Response) => {
    if (!verifyApiKey(req)) {
      res.status(401).json({ ok: false, error: 'مفتاح الربط (API Key) غير صحيح' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM lab_orders ORDER BY id DESC')
      .all() as unknown as RawOrderRow[];
    res.json({ ok: true, orders: rows.map(hydrateOrder) });
  });

  app.post('/api/clinic-order', (req: Request, res: Response) => {
    if (!verifyApiKey(req)) {
      res.status(401).json({ ok: false, error: 'مفتاح الربط (API Key) غير صحيح أو مفقود' });
      return;
    }

    const body = req.body ?? {};
    const clinicName =
      typeof body.clinic_name === 'string' && body.clinic_name.trim().length > 0
        ? body.clinic_name.trim().slice(0, 120)
        : 'عيادة د. أحمد قمر';

    const doctorName =
      typeof body.doctor_name === 'string' ? body.doctor_name.trim().slice(0, 120) : '';

    const patientName =
      typeof body.patient_name === 'string' ? body.patient_name.trim().slice(0, 120) : '';

    if (!patientName) {
      res.status(400).json({ ok: false, error: 'اسم المريض مطلوب لإرسال الأوردر' });
      return;
    }

    const rawTeeth = Array.isArray(body.teeth_chart) ? body.teeth_chart : [];
    const teethChart = Array.from(
      new Set(
        rawTeeth
          .map((t: unknown) => Number(t))
          .filter((t: number) => Number.isInteger(t) && VALID_TEETH.has(t))
      )
    );

    if (teethChart.length === 0) {
      res.status(400).json({ ok: false, error: 'يجب تحديد سن واحد على الأقل من المخطط التشريحي' });
      return;
    }

    const protocol =
      typeof body.protocol === 'string' && ALLOWED_PROTOCOLS.has(body.protocol)
        ? body.protocol
        : 'Verti-Prep / BOPT';

    const material =
      typeof body.material === 'string' && ALLOWED_MATERIALS.has(body.material)
        ? body.material
        : 'Zircon';

    const shade =
      typeof body.shade === 'string' && body.shade.trim().length > 0
        ? body.shade.trim().slice(0, 24)
        : '2M2';

    const impressionType =
      typeof body.impression_type === 'string' &&
      ALLOWED_IMPRESSIONS.has(body.impression_type)
        ? body.impression_type
        : 'Intraoral Scan';

    const deliveryDate =
      typeof body.delivery_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.delivery_date)
        ? body.delivery_date
        : addDays(new Date(), 1);

    const bridgeMode = Boolean(body.bridge_mode);
    const bridgeConnections = Array.isArray(body.bridge_connections)
      ? body.bridge_connections
          .filter((c: unknown) => typeof c === 'string' && /^\d{2}-\d{2}$/.test(c))
          .slice(0, 40)
      : [];

    const pmmaRequired = Boolean(body.pmma_required);
    const modelRequired = Boolean(body.model_required);
    const reviewDesign =
      body.review_design_before_execution === undefined
        ? true
        : Boolean(body.review_design_before_execution);
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '';

    const serial = generateNextSerial();
    const now = new Date();
    const createdAt = now.toISOString();
    const createdDate = toIsoDate(now);
    const stage = 'new_order';
    const labStageLabel = STAGE_LABELS.new_order;
    const timeline = [{ stage, label: labStageLabel, timestamp: createdAt }];

    const insert = db.prepare(`
      INSERT INTO lab_orders (
        serial, clinic_name, doctor_name, patient_name, teeth_chart,
        bridge_mode, bridge_connections, protocol, material, shade,
        impression_type, pmma_required, model_required,
        review_design_before_execution, delivery_date, notes,
        stage, lab_stage_label, timeline, created_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insert.run(
      serial,
      clinicName,
      doctorName,
      patientName,
      JSON.stringify(teethChart),
      bridgeMode ? 1 : 0,
      JSON.stringify(bridgeConnections),
      protocol,
      material,
      shade,
      impressionType,
      pmmaRequired ? 1 : 0,
      modelRequired ? 1 : 0,
      reviewDesign ? 1 : 0,
      deliveryDate,
      notes,
      stage,
      labStageLabel,
      JSON.stringify(timeline),
      createdDate,
      createdAt
    );

    const insertedRow = db
      .prepare('SELECT * FROM lab_orders WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as RawOrderRow;

    const order = hydrateOrder(insertedRow);
    broadcastLabEvent('new_clinic_order', order);

    res.status(201).json({
      ok: true,
      serial: order.serial,
      stage: order.lab_stage_label,
      order,
    });
  });

  app.patch('/api/lab/orders/:serial/stage', (req: Request, res: Response) => {
    if (!verifyApiKey(req)) {
      res.status(401).json({ ok: false, error: 'مفتاح الربط (API Key) غير صحيح' });
      return;
    }

    const serialParam = decodeURIComponent(String(req.params.serial || '')).trim();
    const nextStage = String(req.body?.stage || '').trim();

    if (!STAGE_LABELS[nextStage]) {
      res.status(400).json({ ok: false, error: 'مرحلة الحالة غير صالحة' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM lab_orders WHERE serial = ?')
      .get(serialParam) as unknown as RawOrderRow | undefined;

    if (!existing) {
      res.status(404).json({ ok: false, error: 'لم يتم العثور على الأوردر بهذا السيريال' });
      return;
    }

    const currentTimeline = JSON.parse(existing.timeline) as Array<{
      stage: string;
      label: string;
      timestamp: string;
    }>;

    const updatedTimeline = [
      ...currentTimeline,
      {
        stage: nextStage,
        label: STAGE_LABELS[nextStage],
        timestamp: new Date().toISOString(),
      },
    ];

    db.prepare(
      'UPDATE lab_orders SET stage = ?, lab_stage_label = ?, timeline = ? WHERE serial = ?'
    ).run(nextStage, STAGE_LABELS[nextStage], JSON.stringify(updatedTimeline), serialParam);

    const updatedRow = db
      .prepare('SELECT * FROM lab_orders WHERE serial = ?')
      .get(serialParam) as unknown as RawOrderRow;

    const order = hydrateOrder(updatedRow);
    broadcastLabEvent('order_updated', order);
    res.json({ ok: true, order });
  });

  app.get('/api/lab/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    sseClients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Prevent @vite/client from opening a failing WebSocket behind HTTPS proxy when HMR is disabled
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const patched = result.code.replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?pingInterval: hmrTimeout\s*\}\);/,
            'let wsTransport = { async connect({ onMessage }) { onMessage({ type: "connected" }); }, async disconnect() {}, send() {} };'
          );
          res.type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fallback to Vite's default middleware if transformRequest fails
      }
      next();
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DENTRA Dental Lab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DENTRA server:', err);
  process.exit(1);
});
