import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  MessageCircle,
  RefreshCw,
  Rocket,
  Search,
  X,
} from 'lucide-react';
import {
  DentalOrder,
  STAGE_SHORT_AR,
  TimelineStage,
} from '../types/dental';
import {
  buildCalendarMonth,
  filterOrders,
  formatArabicDate,
  getArabicMonthLabel,
  summarizeTeethChart,
} from '../utils/dentalLogic';

interface HistoryViewProps {
  orders: DentalOrder[];
  queuedCount: number;
  isOnline: boolean;
  isSyncingQueue: boolean;
  onSyncQueueNow: () => void;
  onUpdateStage: (order: DentalOrder, stage: TimelineStage) => void;
  onShareOrderCard: (order: DentalOrder) => void;
  onSendOrderDirect: (order: DentalOrder) => void;
}

const WEEKDAY_HEADERS_AR = [
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

const TIMELINE_ORDER: TimelineStage[] = [
  'new_order',
  'design_approved',
  'try_in_requested',
  'final_delivered',
];

export const HistoryView: React.FC<HistoryViewProps> = ({
  orders,
  queuedCount,
  isOnline,
  isSyncingQueue,
  onSyncQueueNow,
  onUpdateStage,
  onShareOrderCard,
  onSendOrderDirect,
}) => {
  const now = new Date();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const calendarCells = useMemo(
    () => buildCalendarMonth(viewYear, viewMonth, orders, now),
    [viewYear, viewMonth, orders]
  );

  const filteredOrders = useMemo(
    () => filterOrders(orders, searchQuery, selectedDayIso),
    [orders, searchQuery, selectedDayIso]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E4D4] tracking-tight">
            السجل والتقويم
          </h1>
          <p className="mt-1 text-sm text-[#A99582]">
            متابعة حالات العيادة، مواعيد التسليم، والخط الزمني لكل أوردر
          </p>
        </div>

        {queuedCount > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs sm:text-sm text-amber-200">
            <CloudUpload className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              {queuedCount} {queuedCount === 1 ? 'أوردر' : 'أوردرات'} في قائمة الانتظار (Outbox)
            </span>
            {isOnline && (
              <button
                type="button"
                disabled={isSyncingQueue}
                onClick={onSyncQueueNow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C19A6E] px-3 py-1.5 text-xs font-bold text-[#120B07] hover:bg-[#DFC096] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>مزامنة الآن</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Instant Search Bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C19A6E]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="بحث فوري في سجل الحالات"
          placeholder="بحث فوري باسم المريض، رقم السن (مثل 14)، الخامة، البروتوكول، أو السيريال (#DNT-001)..."
          className="w-full min-h-[48px] rounded-xl border border-[#C19A6E]/30 bg-[#1A120C] pr-11 pl-10 py-3 text-sm text-[#F0E4D4] placeholder:text-[#A99582]/65 focus:border-[#C19A6E] focus:outline-none focus:ring-2 focus:ring-[#C19A6E]/20"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="مسح البحث"
            className="absolute left-3 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-[#A99582] hover:text-[#F0E4D4] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Monthly Calendar */}
        <section className="lg:col-span-5 rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="الشهر السابق"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="text-base font-bold text-[#F0E4D4]">
              {getArabicMonthLabel(viewYear, viewMonth)}
            </h2>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="الشهر التالي"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#A99582] mb-2">
            {WEEKDAY_HEADERS_AR.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="التقويم الشهري">
            {calendarCells.map((cell) => {
              const isSelected = selectedDayIso === cell.iso;
              const hasEvents = cell.procedureCount > 0 || cell.deliveryCount > 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() =>
                    setSelectedDayIso((prev) =>
                      prev === cell.iso ? null : cell.iso
                    )
                  }
                  aria-pressed={isSelected}
                  aria-label={`${formatArabicDate(cell.iso)}${
                    cell.procedureCount ? `، ${cell.procedureCount} إجراءات` : ''
                  }${cell.deliveryCount ? `، ${cell.deliveryCount} تسليمات` : ''}`}
                  className={`relative flex flex-col items-center justify-center min-h-[46px] rounded-xl border text-xs font-mono-tabular transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07] font-bold'
                      : cell.isToday
                      ? 'border-[#C19A6E]/70 bg-[#221811] text-[#F0E4D4] font-bold'
                      : cell.inCurrentMonth
                      ? 'border-[#C19A6E]/15 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E]/50'
                      : 'border-transparent bg-[#120B07]/40 text-[#A99582]/40'
                  }`}
                >
                  <span>{cell.dayNumber}</span>
                  {hasEvents && (
                    <span className="mt-1 flex items-center gap-1" aria-hidden="true">
                      {cell.procedureCount > 0 && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-[#120B07]' : 'bg-[#C19A6E]'
                          }`}
                        />
                      )}
                      {cell.deliveryCount > 0 && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-emerald-950' : 'bg-emerald-400'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Calendar Legend & Active Day Clear */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C19A6E]/15 pt-3 text-xs text-[#A99582]">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#C19A6E]" aria-hidden="true" />
                <span>تاريخ الإجراء</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>موعد التسليم</span>
              </span>
            </div>

            {selectedDayIso && (
              <button
                type="button"
                onClick={() => setSelectedDayIso(null)}
                className="text-[#C19A6E] hover:text-[#DFC096] font-semibold cursor-pointer"
              >
                عرض كل الأيام
              </button>
            )}
          </div>
        </section>

        {/* Cases List with Interactive Timeline */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#A99582]">
            <span>
              {selectedDayIso
                ? `حالات يوم ${formatArabicDate(selectedDayIso)} (${filteredOrders.length})`
                : `إجمالي الحالات المعروضة (${filteredOrders.length})`}
            </span>
            {(selectedDayIso || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDayIso(null);
                  setSearchQuery('');
                }}
                className="text-[#C19A6E] hover:text-[#DFC096] font-semibold cursor-pointer"
              >
                إلغاء التصفية
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-[#C19A6E]/20 bg-[#1A120C] p-10 text-center space-y-2">
              <p className="text-base font-bold text-[#F0E4D4]">
                لا توجد حالات مطابقة حالياً
              </p>
              <p className="text-sm text-[#A99582]">
                {selectedDayIso
                  ? 'لا توجد إجراءات أو مواعيد تسليم مسجلة في هذا اليوم.'
                  : 'جرب تغيير عبارة البحث أو إنشاء أوردر جديد.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4" data-testid="history-orders-list">
              {filteredOrders.map((order) => {
                const summary = summarizeTeethChart(
                  order.teeth_chart,
                  order.bridge_connections
                );
                const stageIndex = Math.max(
                  0,
                  TIMELINE_ORDER.indexOf(order.stage)
                );

                return (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-4"
                  >
                    {/* Header Row: Patient, Serial, Sync State (clean unboxed metadata) */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base sm:text-lg font-bold text-[#F0E4D4]">
                            {order.patient_name}
                          </h3>
                          <span
                            dir="ltr"
                            className="font-mono-tabular text-xs font-bold text-[#C19A6E]"
                          >
                            {order.serial}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A99582]">
                          <span>{order.clinic_name}</span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="text-[#F0E4D4]/90 font-medium">
                            {order.material}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr">{order.protocol}</span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono-tabular text-[#C19A6E]">
                            {order.shade}
                          </span>
                        </div>
                      </div>

                      <div className="text-left text-xs space-y-0.5">
                        <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>تسليم: {formatArabicDate(order.delivery_date)}</span>
                        </div>
                        <div className="text-[#A99582]">
                          {order.sync_status === 'synced'
                            ? 'مربوط بسيرفر المعمل'
                            : order.sync_status === 'queued'
                            ? 'بانتظار الاتصال (Outbox)'
                            : 'مسجل محلياً'}
                        </div>
                      </div>
                    </div>

                    {/* Teeth & Specs Line */}
                    <div className="border-t border-b border-[#C19A6E]/15 py-2.5 text-xs text-[#F0E4D4]/90 flex flex-wrap items-center justify-between gap-2">
                      <span>{summary.formattedAr}</span>
                      <span className="text-[#A99582]">
                        {order.impression_type} · PMMA: {order.pmma_required ? 'نعم' : 'لا'} · 3D Model: {order.model_required ? 'نعم' : 'لا'}
                      </span>
                    </div>

                    {/* Visual 4-Step Timeline */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[#A99582]">
                        <span>الحالة الحالية: {order.lab_stage_label}</span>
                        <span className="font-mono-tabular text-[#C19A6E]">
                          {stageIndex + 1}/4
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {TIMELINE_ORDER.map((st, idx) => {
                          const completed = idx <= stageIndex;
                          return (
                            <div key={st} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? 'bg-[#C19A6E]' : 'bg-[#2A1E15]'
                                }`}
                              />
                              <span
                                className={`block text-[10px] sm:text-[11px] truncate ${
                                  completed
                                    ? 'text-[#F0E4D4] font-semibold'
                                    : 'text-[#A99582]/60'
                                }`}
                              >
                                {STAGE_SHORT_AR[st]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quick Timeline Update Buttons + WhatsApp + Direct Lab Send */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            ['design_approved', 'موافقة تصميم'],
                            ['try_in_requested', 'طلب بروفة'],
                            ['final_delivered', 'استلام نهائي'],
                          ] as Array<[TimelineStage, string]>
                        ).map(([st, label]) => {
                          const active = order.stage === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateStage(order, st)}
                              aria-label={`${label} للمريض ${order.patient_name}`}
                              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07]'
                                  : 'border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E]/70'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.sync_status !== 'synced' && (
                          <button
                            type="button"
                            onClick={() => onSendOrderDirect(order)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C19A6E] px-3 py-1.5 text-xs font-extrabold text-[#120B07] hover:bg-[#DFC096] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>🚀 إرسال مباشر إلى معمل DENTRA</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onShareOrderCard(order)}
                          aria-label={`إعادة مشاركة بطاقة الواتساب للمريض ${order.patient_name}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C19A6E]/40 bg-[#120B07] px-3 py-1.5 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <MessageCircle
                            className="h-3.5 w-3.5 text-[#C19A6E]"
                            aria-hidden="true"
                          />
                          <span>بطاقة واتساب</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
