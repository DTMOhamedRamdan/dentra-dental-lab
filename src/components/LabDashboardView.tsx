import React, { useState } from 'react';
import {
  Bell,
  Code2,
  Copy,
  Database,
  Download,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DentalOrder,
  STAGE_SHORT_AR,
  TimelineStage,
} from '../types/dental';
import {
  formatArabicDate,
  summarizeTeethChart,
} from '../utils/dentalLogic';
import { PYTHON_SQLITE_SERVER_CODE } from '../utils/pythonServerTemplate';
import { playDentraLabChime } from '../utils/soundAlert';

interface LabDashboardViewProps {
  labOrders: DentalOrder[];
  latestAlertOrder: DentalOrder | null;
  soundEnabled: boolean;
  isLoading: boolean;
  onToggleSound: () => void;
  onDismissAlert: () => void;
  onRefresh: () => void;
  onUpdateStage: (order: DentalOrder, stage: TimelineStage) => void;
}

export const LabDashboardView: React.FC<LabDashboardViewProps> = ({
  labOrders,
  latestAlertOrder,
  soundEnabled,
  isLoading,
  onToggleSound,
  onDismissAlert,
  onRefresh,
  onUpdateStage,
}) => {
  const [showPythonModal, setShowPythonModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const newCount = labOrders.filter((o) => o.stage === 'new_order').length;
  const approvedCount = labOrders.filter(
    (o) => o.stage === 'design_approved'
  ).length;
  const tryInCount = labOrders.filter(
    (o) => o.stage === 'try_in_requested'
  ).length;
  const deliveredCount = labOrders.filter(
    (o) => o.stage === 'final_delivered'
  ).length;

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_SQLITE_SERVER_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadPython = () => {
    const blob = new Blob([PYTHON_SQLITE_SERVER_CODE], {
      type: 'text/x-python;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dentra_lab_server.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E4D4] tracking-tight">
            لوحة معمل DENTRA (SQLite Live)
          </h1>
          <p className="mt-1 text-sm text-[#A99582]">
            استقبال فوري للأوردرات عبر <span dir="ltr" className="font-mono-tabular text-[#C19A6E]">POST /api/clinic-order</span> بتسلسل <span dir="ltr" className="font-mono-tabular">#DNT-XXX</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
              if (!soundEnabled) playDentraLabChime();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#C19A6E]/30 bg-[#1A120C] px-3.5 py-2 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#A99582]" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'التنبيه الصوتي مفعّل' : 'التنبيه الصوتي صامت'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPythonModal((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#C19A6E]/30 bg-[#1A120C] px-3.5 py-2 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer whitespace-nowrap"
          >
            <Code2 className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
            <span>كود Python + SQLite</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C19A6E] px-4 py-2 text-xs font-extrabold text-[#120B07] hover:bg-[#DFC096] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>تحديث السجل</span>
          </button>
        </div>
      </div>

      {/* Instant Visual & Audio Alert Banner when a new clinic order arrives */}
      {latestAlertOrder && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C19A6E] bg-[#241810] p-4 shadow-lg shadow-[#C19A6E]/10"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C19A6E] text-[#120B07]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#F0E4D4]">
                وصل أوردر جديد من {latestAlertOrder.clinic_name} —{' '}
                <span dir="ltr" className="font-mono-tabular text-[#DFC096]">
                  {latestAlertOrder.serial}
                </span>
              </div>
              <div className="text-xs text-[#A99582] mt-0.5">
                المريض: {latestAlertOrder.patient_name} · {latestAlertOrder.material} ·{' '}
                {latestAlertOrder.lab_stage_label}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissAlert}
            className="rounded-lg border border-[#C19A6E]/40 px-3 py-1.5 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
          >
            تم الاطلاع
          </button>
        </div>
      )}

      {/* Standalone Python + SQLite Server Code Drawer */}
      {showPythonModal && (
        <section className="rounded-2xl border border-[#C19A6E]/35 bg-[#1A120C] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#F0E4D4]">
                خادم Python + SQLite3 الجاهز للاستضافة المحلية (Cloudflare Tunnel)
              </h2>
              <p className="text-xs text-[#A99582] mt-0.5">
                شغّل الملف محلياً ثم اربطه عبر Cloudflare Tunnel وأدخل الرابط في إعدادات العيادة
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyPython}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C19A6E]/35 bg-[#120B07] px-3 py-1.5 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
                <span>{copiedCode ? 'تم النسخ' : 'نسخ الكود'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPython}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C19A6E] px-3 py-1.5 text-xs font-bold text-[#120B07] hover:bg-[#DFC096] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تحميل dentra_lab_server.py</span>
              </button>
            </div>
          </div>
          <pre
            dir="ltr"
            className="max-h-72 overflow-auto rounded-xl border border-[#C19A6E]/20 bg-[#120B07] p-4 text-xs font-mono-tabular text-[#F0E4D4]/90"
          >
            {PYTHON_SQLITE_SERVER_CODE}
          </pre>
        </section>
      )}

      {/* Lab KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'طلبات جديدة بانتظار المراجعة', value: newCount },
          { label: 'تمت موافقة التصميم', value: approvedCount },
          { label: 'قيد البروفة (Try-in)', value: tryInCount },
          { label: 'تم الاستلام النهائي', value: deliveredCount },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-4"
          >
            <div className="text-xs text-[#A99582]">{metric.label}</div>
            <div className="mt-2 font-mono-tabular text-2xl font-bold text-[#F0E4D4]">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Incoming SQLite Orders Table/List */}
      <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#C19A6E]/20 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F0E4D4]">
            <Database className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
            <span>سجل قاعدة بيانات المعمل (SQLite · {labOrders.length} حالة)</span>
          </div>
        </div>

        {labOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#A99582]">
            لا توجد أوردرات مستلمة في قاعدة البيانات بعد.
          </div>
        ) : (
          <div className="divide-y divide-[#C19A6E]/15" data-testid="lab-orders-list">
            {labOrders.map((order) => {
              const summary = summarizeTeethChart(
                order.teeth_chart,
                order.bridge_connections
              );
              return (
                <div
                  key={order.serial}
                  className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-[#221811]/60 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        dir="ltr"
                        className="font-mono-tabular text-sm font-bold text-[#C19A6E]"
                      >
                        {order.serial}
                      </span>
                      <span className="text-base font-bold text-[#F0E4D4]">
                        {order.patient_name}
                      </span>
                      <span className="text-xs text-[#A99582]">
                        · {order.clinic_name}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#F0E4D4]/90">
                      <span>{summary.formattedAr}</span>
                      <span aria-hidden="true" className="text-[#C19A6E]">·</span>
                      <span dir="ltr">{order.material}</span>
                      <span aria-hidden="true" className="text-[#C19A6E]">·</span>
                      <span dir="ltr">{order.protocol}</span>
                      <span aria-hidden="true" className="text-[#C19A6E]">·</span>
                      <span dir="ltr" className="font-mono-tabular text-[#C19A6E]">
                        {order.shade}
                      </span>
                      <span aria-hidden="true" className="text-[#C19A6E]">·</span>
                      <span>تسليم: {formatArabicDate(order.delivery_date)}</span>
                    </div>

                    <div className="text-xs text-[#DFC096]">
                      المرحلة: {order.lab_stage_label}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(
                      [
                        'new_order',
                        'design_approved',
                        'try_in_requested',
                        'final_delivered',
                      ] as TimelineStage[]
                    ).map((st) => {
                      const active = order.stage === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateStage(order, st)}
                          className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07]'
                              : 'border-[#C19A6E]/25 bg-[#120B07] text-[#A99582] hover:border-[#C19A6E] hover:text-[#F0E4D4]'
                          }`}
                        >
                          {STAGE_SHORT_AR[st]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
