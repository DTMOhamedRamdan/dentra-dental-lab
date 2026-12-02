import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardPlus,
  Database,
  Download,
  Settings,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ClinicOrderPayload,
  DEFAULT_CLINIC_NAME,
  DENTRA_LOGO_PATH,
  DENTRA_MOTTO,
  DentalOrder,
  DoctorProfile,
  STAGE_LABELS_AR,
  TimelineStage,
} from './types/dental';
import { Capacitor } from '@capacitor/core';
import {
  applyBridgeModeToSelection,
  generateDeliveryDates,
  resolveLabApiTarget,
  toIsoDate,
  toggleBridgeConnector,
  toggleToothSelection,
} from './utils/dentalLogic';
import { playDentraLabChime } from './utils/soundAlert';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { NewOrderView, OrderDraft } from './components/NewOrderView';
import { HistoryView } from './components/HistoryView';
import { LabDashboardView } from './components/LabDashboardView';
import { OrderCardModal } from './components/OrderCardModal';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallModal } from './components/PWAInstallModal';

type ActiveTab = 'new-order' | 'history' | 'lab';

const STORAGE_PROFILE_KEY = 'dentra_doctor_profile_v1';
const STORAGE_ORDERS_KEY = 'dentra_clinic_orders_v1';
const STORAGE_OUTBOX_KEY = 'dentra_outbox_queue_v1';

const DEFAULT_PROFILE: DoctorProfile = {
  doctorName: 'د. أحمد قمر',
  clinicName: DEFAULT_CLINIC_NAME,
  phone: '',
  address: '',
  labEndpointUrl: '',
  apiKey: '',
};

interface OutboxEntry {
  localId: string;
  payload: ClinicOrderPayload;
  queuedAt: string;
}

interface ToastMessage {
  id: string;
  kind: 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
}

function createInitialDraft(): OrderDraft {
  const tomorrow = generateDeliveryDates(new Date(), 14)[0]?.iso ?? toIsoDate(new Date());
  return {
    patientName: '',
    deliveryDate: tomorrow,
    selectedTeeth: [],
    bridgeMode: true,
    connections: [],
    protocol: 'Verti-Prep / BOPT',
    material: 'Zircon',
    pmmaRequired: false,
    modelRequired: false,
    shade: '2M2',
    impressionType: 'Intraoral Scan',
    reviewDesignBeforeExecution: true,
    notes: '',
  };
}

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mergeOrders(serverOrders: DentalOrder[], localOrders: DentalOrder[]): DentalOrder[] {
  const bySerial = new Map<string, DentalOrder>();
  for (const order of serverOrders) {
    bySerial.set(order.serial, order);
  }
  const merged = [...serverOrders];
  for (const local of localOrders) {
    if (local.sync_status !== 'synced' && !bySerial.has(local.serial)) {
      merged.unshift(local);
    }
  }
  return merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export default function App() {
  const isNativeShell = Capacitor.isNativePlatform();
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<ActiveTab>('new-order');
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [profile, setProfile] = useState<DoctorProfile>(() => ({
    ...DEFAULT_PROFILE,
    ...loadStoredJson<Partial<DoctorProfile>>(STORAGE_PROFILE_KEY, {}),
  }));
  const [draft, setDraft] = useState<OrderDraft>(createInitialDraft);
  const [orders, setOrders] = useState<DentalOrder[]>(() =>
    loadStoredJson<DentalOrder[]>(STORAGE_ORDERS_KEY, [])
  );
  const [outbox, setOutbox] = useState<OutboxEntry[]>(() =>
    loadStoredJson<OutboxEntry[]>(STORAGE_OUTBOX_KEY, [])
  );
  const [labOrders, setLabOrders] = useState<DentalOrder[]>([]);
  const [isLoadingLab, setIsLoadingLab] = useState(false);
  const [isSendingOrder, setIsSendingOrder] = useState(false);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [cardModalOrder, setCardModalOrder] = useState<DentalOrder | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [latestLabAlert, setLatestLabAlert] = useState<DentalOrder | null>(null);
  const [unreadLabCount, setUnreadLabCount] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const showToast = useCallback(
    (kind: ToastMessage['kind'], title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToast({ id, kind, title, detail });
      setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 5200);
    },
    []
  );

  // Persist local state to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_OUTBOX_KEY, JSON.stringify(outbox));
    } catch {
      // ignore
    }
  }, [outbox]);

  const resolveEndpoint = useCallback(
    (path: string) =>
      resolveLabApiTarget(path, profile.labEndpointUrl, isNativeShell),
    [profile.labEndpointUrl, isNativeShell]
  );

  const buildAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (profile.apiKey.trim()) {
      headers['X-API-Key'] = profile.apiKey.trim();
    }
    return headers;
  }, [profile.apiKey]);

  const fetchLabOrders = useCallback(async () => {
    const target = resolveEndpoint('/api/lab/orders');
    if (target.missingRemoteEndpoint) return;
    setIsLoadingLab(true);
    try {
      const res = await fetch(target.url, {
        headers: profile.apiKey.trim()
          ? { 'X-API-Key': profile.apiKey.trim() }
          : undefined,
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && Array.isArray(data.orders)) {
        const fetched = data.orders as DentalOrder[];
        setLabOrders(fetched);
        setOrders((prev) => mergeOrders(fetched, prev));
      }
    } catch {
      // Stay gracefully on cached local orders when offline
    } finally {
      setIsLoadingLab(false);
    }
  }, [resolveEndpoint, profile.apiKey]);

  useEffect(() => {
    fetchLabOrders();
  }, [fetchLabOrders]);

  // Subscribe to real-time SQLite Lab Server-Sent Events
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const sseTarget = resolveEndpoint('/api/lab/events');
    if (sseTarget.missingRemoteEndpoint) return;
    const es = new EventSource(sseTarget.url);

    es.addEventListener('new_clinic_order', (evt) => {
      try {
        const incoming = JSON.parse((evt as MessageEvent).data) as DentalOrder;
        setLabOrders((prev) => {
          if (prev.some((o) => o.serial === incoming.serial)) return prev;
          return [incoming, ...prev];
        });
        setOrders((prev) => {
          if (prev.some((o) => o.serial === incoming.serial)) return prev;
          return [incoming, ...prev];
        });
        setLatestLabAlert(incoming);
        if (activeTabRef.current !== 'lab') {
          setUnreadLabCount((c) => c + 1);
        }
        if (soundEnabledRef.current) {
          playDentraLabChime();
        }
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('order_updated', (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent).data) as DentalOrder;
        setLabOrders((prev) =>
          prev.map((o) => (o.serial === updated.serial ? updated : o))
        );
        setOrders((prev) =>
          prev.map((o) => (o.serial === updated.serial ? updated : o))
        );
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
    };
  }, [resolveEndpoint]);

  // Auto-flush offline Outbox Queue when internet reconnects
  const flushOutboxQueue = useCallback(async () => {
    const target = resolveEndpoint('/api/clinic-order');
    if (!isOnline || target.missingRemoteEndpoint || outbox.length === 0 || isSyncingQueue) return;
    setIsSyncingQueue(true);

    const remaining: OutboxEntry[] = [];
    let syncedCount = 0;

    for (const entry of outbox) {
      try {
        const res = await fetch(target.url, {
          method: 'POST',
          headers: buildAuthHeaders(),
          body: JSON.stringify(entry.payload),
        });
        if (!res.ok) {
          remaining.push(entry);
          continue;
        }
        const data = await res.json();
        const serverOrder = data.order as DentalOrder | undefined;
        syncedCount += 1;

        if (serverOrder) {
          setOrders((prev) => [
            serverOrder,
            ...prev.filter((o) => o.id !== entry.localId && o.serial !== serverOrder.serial),
          ]);
          setLabOrders((prev) =>
            prev.some((o) => o.serial === serverOrder.serial)
              ? prev
              : [serverOrder, ...prev]
          );
        }
      } catch {
        remaining.push(entry);
      }
    }

    setOutbox(remaining);
    setIsSyncingQueue(false);

    if (syncedCount > 0) {
      showToast(
        'success',
        `تمت مزامنة ${syncedCount} ${syncedCount === 1 ? 'أوردر' : 'أوردرات'} تلقائياً مع معمل DENTRA`,
        'تم تحديث أرقام السيريال وتسجيلها في التقويم.'
      );
    }
  }, [isOnline, outbox, isSyncingQueue, resolveEndpoint, buildAuthHeaders, showToast]);

  useEffect(() => {
    if (isOnline && outbox.length > 0) {
      flushOutboxQueue();
    }
  }, [isOnline, outbox.length, flushOutboxQueue]);

  // Dental Arch handlers
  const handleToggleTooth = (tooth: number) => {
    setValidationError(null);
    setDraft((prev) => {
      const next = toggleToothSelection(
        prev.selectedTeeth,
        prev.connections,
        tooth,
        prev.bridgeMode
      );
      return {
        ...prev,
        selectedTeeth: next.teeth,
        connections: next.connections,
      };
    });
  };

  const handleToggleConnector = (toothA: number, toothB: number) => {
    setValidationError(null);
    setDraft((prev) => {
      const next = toggleBridgeConnector(
        prev.selectedTeeth,
        prev.connections,
        toothA,
        toothB
      );
      return {
        ...prev,
        selectedTeeth: next.teeth,
        connections: next.connections,
        bridgeMode: next.connections.length > 0 ? true : prev.bridgeMode,
      };
    });
  };

  const handleChangeBridgeMode = (bridgeMode: boolean) => {
    setDraft((prev) => ({
      ...prev,
      bridgeMode,
      connections: applyBridgeModeToSelection(prev.selectedTeeth, bridgeMode),
    }));
  };

  const handleClearTeeth = () => {
    setDraft((prev) => ({ ...prev, selectedTeeth: [], connections: [] }));
  };

  const validateDraft = (): string | null => {
    if (!draft.patientName.trim()) {
      return 'يرجى إدخال اسم المريض أولاً قبل المتابعة.';
    }
    if (draft.selectedTeeth.length === 0) {
      return 'يرجى تحديد سن واحد على الأقل من مخطط الأسنان التشريحي.';
    }
    return null;
  };

  const draftToPayload = (d: OrderDraft): ClinicOrderPayload => ({
    clinic_name: profile.clinicName.trim() || DEFAULT_CLINIC_NAME,
    doctor_name: profile.doctorName.trim(),
    patient_name: d.patientName.trim(),
    teeth_chart: d.selectedTeeth,
    bridge_mode: d.bridgeMode,
    bridge_connections: d.connections,
    protocol: d.protocol,
    material: d.material,
    shade: d.shade,
    impression_type: d.impressionType,
    pmma_required: d.pmmaRequired,
    model_required: d.modelRequired,
    review_design_before_execution: d.reviewDesignBeforeExecution,
    delivery_date: d.deliveryDate,
    notes: d.notes.trim(),
  });

  const buildLocalOrder = (
    payload: ClinicOrderPayload,
    syncStatus: 'queued' | 'local'
  ): DentalOrder => {
    const now = new Date();
    const localId = `local-${Date.now()}`;
    const shortTag = String(Date.now()).slice(-4);
    const serial = syncStatus === 'queued' ? `#OUTBOX-${shortTag}` : `#LOCAL-${shortTag}`;
    return {
      id: localId,
      serial,
      clinic_name: payload.clinic_name,
      doctor_name: payload.doctor_name || profile.doctorName,
      patient_name: payload.patient_name,
      teeth_chart: payload.teeth_chart,
      bridge_mode: payload.bridge_mode,
      bridge_connections: payload.bridge_connections,
      protocol: payload.protocol,
      material: payload.material,
      shade: payload.shade,
      impression_type: payload.impression_type,
      pmma_required: payload.pmma_required,
      model_required: payload.model_required,
      review_design_before_execution: payload.review_design_before_execution,
      created_date: toIsoDate(now),
      created_at: now.toISOString(),
      delivery_date: payload.delivery_date,
      notes: payload.notes,
      stage: 'new_order',
      lab_stage_label: STAGE_LABELS_AR.new_order,
      sync_status: syncStatus,
      timeline: [
        {
          stage: 'new_order',
          label: STAGE_LABELS_AR.new_order,
          timestamp: now.toISOString(),
        },
      ],
    };
  };

  // Prominent Golden CTA: "🚀 إرسال مباشر إلى معمل DENTRA"
  const handleSendDirectToLab = async () => {
    const err = validateDraft();
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const payload = draftToPayload(draft);
    const target = resolveEndpoint('/api/clinic-order');

    if (!isOnline || target.missingRemoteEndpoint) {
      const queuedOrder = buildLocalOrder(payload, 'queued');
      setOrders((prev) => [queuedOrder, ...prev]);
      setOutbox((prev) => [
        ...prev,
        { localId: queuedOrder.id, payload, queuedAt: queuedOrder.created_at },
      ]);
      setDraft(createInitialDraft());
      showToast(
        'warning',
        target.missingRemoteEndpoint
          ? 'حُفظ الأوردر في Outbox — أضف رابط سيرفر المعمل في الإعدادات'
          : 'انقطع الاتصال — تم حفظ الأوردر في قائمة الانتظار (Outbox)',
        target.missingRemoteEndpoint
          ? 'يمكنك مشاركته عبر واتساب فوراً أو إدخال رابط المعمل في الإعدادات للمزامنة.'
          : 'سيُرسل تلقائياً إلى معمل DENTRA فور عودة الإنترنت، وتم تسجيله في تقويم العيادة.'
      );
      return;
    }

    setIsSendingOrder(true);
    try {
      const res = await fetch(target.url, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showToast(
          'error',
          'تعذر إرسال الأوردر إلى المعمل',
          errData.error || `رمز الخطأ ${res.status} — تحقق من إعدادات الربط ومفتاح API.`
        );
        return;
      }

      const data = await res.json();
      const serverOrder = data.order as DentalOrder;
      const serial = data.serial || serverOrder?.serial || '#DNT-NEW';

      if (serverOrder) {
        setOrders((prev) => [
          serverOrder,
          ...prev.filter((o) => o.serial !== serverOrder.serial),
        ]);
        setLabOrders((prev) =>
          prev.some((o) => o.serial === serverOrder.serial)
            ? prev
            : [serverOrder, ...prev]
        );
      }

      setDraft(createInitialDraft());
      showToast(
        'success',
        `تم إرسال الأوردر بنجاح إلى معمل DENTRA — ${serial}`,
        'تم تسجيل الحالة تلقائياً في تقويم العيادة وداشبورد المعمل.'
      );
    } catch {
      // Network failure -> automatically fallback to Offline Outbox Queue
      const queuedOrder = buildLocalOrder(payload, 'queued');
      setOrders((prev) => [queuedOrder, ...prev]);
      setOutbox((prev) => [
        ...prev,
        { localId: queuedOrder.id, payload, queuedAt: queuedOrder.created_at },
      ]);
      setDraft(createInitialDraft());
      showToast(
        'warning',
        'تعذر الوصول لسيرفر المعمل — حُفظ في قائمة الانتظار (Outbox)',
        'سيُعاد الإرسال تلقائياً فور استقرار الاتصال.'
      );
    } finally {
      setIsSendingOrder(false);
    }
  };

  // Send an existing local/queued case card directly to DENTRA Lab
  const handleSendExistingOrderDirect = async (order: DentalOrder) => {
    const payload: ClinicOrderPayload = {
      clinic_name: order.clinic_name || profile.clinicName || DEFAULT_CLINIC_NAME,
      doctor_name: order.doctor_name || profile.doctorName,
      patient_name: order.patient_name,
      teeth_chart: order.teeth_chart,
      bridge_mode: order.bridge_mode,
      bridge_connections: order.bridge_connections,
      protocol: order.protocol,
      material: order.material,
      shade: order.shade,
      impression_type: order.impression_type,
      pmma_required: order.pmma_required,
      model_required: order.model_required,
      review_design_before_execution: order.review_design_before_execution,
      delivery_date: order.delivery_date,
      notes: order.notes,
    };

    const target = resolveEndpoint('/api/clinic-order');
    if (target.missingRemoteEndpoint) {
      showToast(
        'warning',
        'أدخل رابط سيرفر المعمل أولاً من الإعدادات',
        'تطبيق الهاتف يحتاج رابط استضافة المعمل (Lab Endpoint URL) لإرسال الأوردرات عن بُعد.'
      );
      return;
    }

    try {
      const res = await fetch(target.url, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast('error', 'فشل إرسال الأوردر', 'تحقق من الاتصال أو مفتاح الربط في الإعدادات.');
        return;
      }
      const data = await res.json();
      const serverOrder = data.order as DentalOrder;
      setOrders((prev) => [
        serverOrder,
        ...prev.filter((o) => o.id !== order.id && o.serial !== serverOrder.serial),
      ]);
      setOutbox((prev) => prev.filter((q) => q.localId !== order.id));
      showToast(
        'success',
        `تم إرسال حالة ${order.patient_name} إلى المعمل — ${data.serial}`,
        'تم التحديث في السجل والتقويم.'
      );
    } catch {
      showToast('warning', 'الاتصال غير متاح حالياً', 'ستتم المزامنة تلقائياً فور عودة الإنترنت.');
    }
  };

  const handleOpenWhatsAppCardFromDraft = () => {
    const err = validateDraft();
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const previewOrder = buildLocalOrder(draftToPayload(draft), 'local');
    setCardModalOrder(previewOrder);
  };

  const handleUpdateOrderStage = async (order: DentalOrder, stage: TimelineStage) => {
    const updatedLocal: DentalOrder = {
      ...order,
      stage,
      lab_stage_label: STAGE_LABELS_AR[stage],
      timeline: [
        ...order.timeline,
        {
          stage,
          label: STAGE_LABELS_AR[stage],
          timestamp: new Date().toISOString(),
        },
      ],
    };

    setOrders((prev) => prev.map((o) => (o.id === order.id ? updatedLocal : o)));
    setLabOrders((prev) =>
      prev.map((o) => (o.serial === order.serial ? updatedLocal : o))
    );

    if (order.sync_status === 'synced' && order.serial.startsWith('#DNT-')) {
      const stageTarget = resolveEndpoint(
        `/api/lab/orders/${encodeURIComponent(order.serial)}/stage`
      );
      if (!stageTarget.missingRemoteEndpoint) {
        try {
          const res = await fetch(stageTarget.url, {
            method: 'PATCH',
            headers: buildAuthHeaders(),
            body: JSON.stringify({ stage }),
          });
        if (res.ok) {
          const data = await res.json();
          if (data.order) {
            setOrders((prev) =>
              prev.map((o) => (o.serial === data.order.serial ? data.order : o))
            );
            setLabOrders((prev) =>
              prev.map((o) => (o.serial === data.order.serial ? data.order : o))
            );
          }
        }
        } catch {
          // Optimistic local state preserved
        }
      }
    }

    showToast('success', `تم تحديث حالة ${order.patient_name}`, STAGE_LABELS_AR[stage]);
  };

  const navItems = useMemo(
    () => [
      { id: 'new-order' as const, label: 'أوردر جديد', icon: ClipboardPlus },
      { id: 'history' as const, label: 'السجل', icon: CalendarClock },
      { id: 'lab' as const, label: 'لوحة المعمل', icon: Database },
    ],
    []
  );

  const handleSwitchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (tab === 'lab') {
      setUnreadLabCount(0);
      fetchLabOrders();
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#120B07] text-[#F0E4D4] pb-20 md:pb-10">
      {/* Top Bar — Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-[#C19A6E]/20 bg-[#120B07]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Official DENTRA Logo + Wordmark */}
          <button
            type="button"
            onClick={() => handleSwitchTab('new-order')}
            className="flex items-center gap-3 shrink-0 cursor-pointer text-right"
          >
            <img
              src={DENTRA_LOGO_PATH}
              alt="شعار DENTRA Dental Lab"
              referrerPolicy="no-referrer"
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-[#C19A6E]/70 object-cover shrink-0"
            />
            <span
              dir="ltr"
              className="font-luxury text-lg sm:text-xl font-bold tracking-wider text-[#F0E4D4] whitespace-nowrap shrink-0"
            >
              DENTRA Dental Lab
            </span>
          </button>

          {/* Zone 2: Primary Navigation Tabs (Desktop) */}
          <nav
            className="hidden md:flex items-center gap-7"
            aria-label="التنقل الرئيسي"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#C19A6E]'
                      : 'text-[#F0E4D4]/75 hover:text-[#F0E4D4]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'lab' && unreadLabCount > 0 && (
                    <span className="mr-1.5 font-mono-tabular text-xs text-[#DFC096]">
                      ({unreadLabCount})
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#C19A6E]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (Doctor/Clinic Profile & Settings) */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#C19A6E]/45 bg-[#1A120C] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#F0E4D4] hover:border-[#C19A6E] hover:bg-[#221811] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
            <span className="hidden sm:inline">بيانات العيادة والإعدادات</span>
            <span className="sm:hidden">الإعدادات</span>
          </button>
        </div>
      </header>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="border-b border-amber-500/30 bg-amber-950/50 px-4 py-2 text-center text-xs font-semibold text-amber-200 flex items-center justify-center gap-2"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            وضع عدم الاتصال — يتم حفظ الأوردرات في قائمة الانتظار (Outbox) وإرسالها تلقائياً فور عودة الإنترنت.
          </span>
        </div>
      )}

      {/* Toast Notification (bottom-anchored so headers & action buttons remain unobstructed) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-50 rounded-2xl border border-[#C19A6E]/60 bg-[#1A120C] p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  toast.kind === 'error'
                    ? 'text-red-400'
                    : toast.kind === 'warning'
                    ? 'text-amber-400'
                    : 'text-[#C19A6E]'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-[#F0E4D4]">{toast.title}</p>
                {toast.detail && (
                  <p className="mt-0.5 text-xs text-[#A99582]">{toast.detail}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="إغلاق الإشعار"
              className="text-[#A99582] hover:text-[#F0E4D4] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'new-order' && (
          <NewOrderView
            draft={draft}
            clinicName={profile.clinicName || DEFAULT_CLINIC_NAME}
            isSending={isSendingOrder}
            validationError={validationError}
            onUpdateDraft={setDraft}
            onToggleTooth={handleToggleTooth}
            onToggleConnector={handleToggleConnector}
            onChangeBridgeMode={handleChangeBridgeMode}
            onClearTeeth={handleClearTeeth}
            onSendDirectToLab={handleSendDirectToLab}
            onOpenWhatsAppCard={handleOpenWhatsAppCardFromDraft}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            orders={orders}
            queuedCount={outbox.length}
            isOnline={isOnline}
            isSyncingQueue={isSyncingQueue}
            onSyncQueueNow={flushOutboxQueue}
            onUpdateStage={handleUpdateOrderStage}
            onShareOrderCard={(order) => setCardModalOrder(order)}
            onSendOrderDirect={handleSendExistingOrderDirect}
          />
        )}

        {activeTab === 'lab' && (
          <LabDashboardView
            labOrders={labOrders}
            latestAlertOrder={latestLabAlert}
            soundEnabled={soundEnabled}
            isLoading={isLoadingLab}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            onDismissAlert={() => setLatestLabAlert(null)}
            onRefresh={fetchLabOrders}
            onUpdateStage={handleUpdateOrderStage}
          />
        )}
      </main>

      {/* Quiet Luxury Footer + Mobile App Install Action */}
      <footer className="mx-auto max-w-7xl border-t border-[#C19A6E]/15 px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#A99582]">
        <div>
          <span className="font-semibold text-[#C19A6E]">DENTRA Dental Lab</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>“{DENTRA_MOTTO}”</span>
        </div>

        {!isInstalled && (
          <button
            type="button"
            onClick={async () => {
              if (isInstallable) {
                const ok = await install();
                if (!ok) setInstallModalOpen(true);
              } else {
                setInstallModalOpen(true);
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#C19A6E]/45 bg-[#1A120C] px-4 py-2 text-xs font-bold text-[#F0E4D4] hover:border-[#C19A6E] hover:bg-[#221811] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
            <span>تثبيت التطبيق على الموبايل</span>
          </button>
        )}
      </footer>

      {/* Mobile Bottom Tab Bar (56px height -> total sticky <= 13.5% on 844px mobile) */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed bottom-0 left-0 right-0 z-30 h-14 border-t border-[#C19A6E]/25 bg-[#120B07]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-full grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  active ? 'text-[#C19A6E]' : 'text-[#A99582]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>
                  {item.label}
                  {item.id === 'lab' && unreadLabCount > 0 ? ` (${unreadLabCount})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* High-Res WhatsApp Order Card Modal */}
      <OrderCardModal
        order={cardModalOrder}
        profile={profile}
        onClose={() => setCardModalOrder(null)}
      />

      {/* Doctor & Clinic Settings + Lab Endpoint / API Key Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        profile={profile}
        onSave={(nextProfile) => {
          setProfile(nextProfile);
          showToast(
            'success',
            'تم حفظ بيانات العيادة وإعدادات الربط',
            `${nextProfile.clinicName} · جاهز للإرسال المباشر.`
          );
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Mobile PWA Install Guide / Native Install Modal */}
      <PWAInstallModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
