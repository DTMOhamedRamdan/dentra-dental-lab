import React, { useMemo } from 'react';
import {
  CalendarDays,
  Check,
  FileImage,
  Minus,
  Plus,
  Rocket,
  User,
} from 'lucide-react';
import {
  IMPRESSION_OPTIONS,
  ImpressionType,
  MATERIAL_OPTIONS,
  MaterialOption,
  PROTOCOL_OPTIONS,
  ProtocolOption,
  VITA_3D_MASTER_SHADES,
} from '../types/dental';
import { generateDeliveryDates } from '../utils/dentalLogic';
import { DentalArchChart } from './DentalArchChart';

export interface OrderDraft {
  patientName: string;
  deliveryDate: string;
  selectedTeeth: number[];
  bridgeMode: boolean;
  connections: string[];
  protocol: ProtocolOption;
  material: MaterialOption;
  pmmaRequired: boolean;
  modelRequired: boolean;
  shade: string;
  impressionType: ImpressionType;
  reviewDesignBeforeExecution: boolean;
  notes: string;
}

interface NewOrderViewProps {
  draft: OrderDraft;
  clinicName: string;
  isSending: boolean;
  validationError: string | null;
  onUpdateDraft: (updater: (prev: OrderDraft) => OrderDraft) => void;
  onToggleTooth: (tooth: number) => void;
  onToggleConnector: (a: number, b: number) => void;
  onChangeBridgeMode: (bridgeMode: boolean) => void;
  onClearTeeth: () => void;
  onSendDirectToLab: () => void;
  onOpenWhatsAppCard: () => void;
}

export const NewOrderView: React.FC<NewOrderViewProps> = ({
  draft,
  clinicName,
  isSending,
  validationError,
  onUpdateDraft,
  onToggleTooth,
  onToggleConnector,
  onChangeBridgeMode,
  onClearTeeth,
  onSendDirectToLab,
  onOpenWhatsAppCard,
}) => {
  const deliveryDates = useMemo(() => generateDeliveryDates(new Date(), 14), []);
  const shadeIndex = Math.max(0, VITA_3D_MASTER_SHADES.indexOf(draft.shade));

  const stepShade = (delta: number) => {
    const nextIdx =
      (shadeIndex + delta + VITA_3D_MASTER_SHADES.length) %
      VITA_3D_MASTER_SHADES.length;
    onUpdateDraft((prev) => ({ ...prev, shade: VITA_3D_MASTER_SHADES[nextIdx] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F0E4D4] tracking-tight">
            أوردر جديد
          </h1>
          <p className="mt-1 text-sm text-[#A99582]">
            {clinicName} · اختر الأسنان والمواصفات الفنية وأرسلها مباشرة إلى معمل DENTRA
          </p>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm font-medium text-amber-200"
        >
          {validationError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Right Column (RTL Primary): Patient Info, Delivery Date & Anatomical Exocad Arch */}
        <div className="lg:col-span-7 space-y-6">
          {/* Patient Name + Smart 14-day Delivery Picker */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 sm:p-6 space-y-5">
            <div>
              <label
                htmlFor="patient-name-input"
                className="block text-sm font-semibold text-[#F0E4D4] mb-2"
              >
                اسم المريض
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C19A6E]"
                  aria-hidden="true"
                />
                <input
                  id="patient-name-input"
                  type="text"
                  value={draft.patientName}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      patientName: e.target.value,
                    }))
                  }
                  placeholder="أدخل اسم المريض بالكامل..."
                  className="w-full min-h-[46px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] pr-10 pl-4 py-2.5 text-sm sm:text-base text-[#F0E4D4] placeholder:text-[#A99582]/60 focus:border-[#C19A6E] focus:outline-none focus:ring-2 focus:ring-[#C19A6E]/25 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <label
                  htmlFor="delivery-date-select"
                  className="flex items-center gap-2 text-sm font-semibold text-[#F0E4D4]"
                >
                  <CalendarDays
                    className="h-4 w-4 text-[#C19A6E]"
                    aria-hidden="true"
                  />
                  <span>موعد التسليم (14 يوماً بدءاً من غداً)</span>
                </label>
                <span className="font-mono-tabular text-xs text-[#C19A6E]">
                  {draft.deliveryDate}
                </span>
              </div>

              {/* Quick Smart Horizontal Date Buttons */}
              <div
                className="flex gap-2 overflow-x-auto pb-2"
                role="listbox"
                aria-label="اختيار موعد التسليم"
              >
                {deliveryDates.map((d) => {
                  const active = draft.deliveryDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() =>
                        onUpdateDraft((prev) => ({ ...prev, deliveryDate: d.iso }))
                      }
                      className={`flex flex-col items-center justify-center min-w-[84px] rounded-xl border px-3 py-2 text-center transition-all shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07] shadow-sm'
                          : 'border-[#C19A6E]/20 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E]/55'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold ${
                          active ? 'text-[#120B07]/85' : 'text-[#C19A6E]'
                        }`}
                      >
                        {d.relativeLabelAr}
                      </span>
                      <span className="text-xs font-bold mt-0.5 whitespace-nowrap">
                        {d.dayNameAr}
                      </span>
                      <span
                        className={`text-[11px] mt-0.5 whitespace-nowrap ${
                          active ? 'text-[#120B07]/80' : 'text-[#A99582]'
                        }`}
                      >
                        {d.shortDateAr}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Accessible Dropdown for Rapid Selection */}
              <select
                id="delivery-date-select"
                value={draft.deliveryDate}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    deliveryDate: e.target.value,
                  }))
                }
                className="mt-2 w-full min-h-[42px] rounded-xl border border-[#C19A6E]/25 bg-[#120B07] px-3.5 py-2 text-xs sm:text-sm text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              >
                {deliveryDates.map((d) => (
                  <option key={d.iso} value={d.iso}>
                    {d.relativeLabelAr} — {d.dayNameAr} {d.shortDateAr} ({d.iso})
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Anatomical Curved Exocad Dental Arch */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#F0E4D4]">
                  تحديد الأسنان والجسور
                </h2>
                <p className="text-xs text-[#A99582] mt-0.5">
                  اضغط على السن للتحديد، أو اضغط على دوائر الوصل بين الأسنان لربط وفصل الجسور
                </p>
              </div>
            </div>

            <DentalArchChart
              selectedTeeth={draft.selectedTeeth}
              bridgeMode={draft.bridgeMode}
              connections={draft.connections}
              onToggleTooth={onToggleTooth}
              onToggleConnector={onToggleConnector}
              onChangeBridgeMode={onChangeBridgeMode}
              onClearSelection={onClearTeeth}
            />
          </section>
        </div>

        {/* Left Column (RTL Secondary): Technical Specifications & Actions */}
        <div className="lg:col-span-5 space-y-6">
          {/* Separate Protocol Selector Bar */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#F0E4D4]">
              بروتوكول التحضير (Protocol)
            </h2>
            <div
              className="grid grid-cols-1 gap-2"
              role="radiogroup"
              aria-label="بروتوكول التحضير"
            >
              {PROTOCOL_OPTIONS.map((protocol) => {
                const active = draft.protocol === protocol;
                return (
                  <button
                    key={protocol}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, protocol }))
                    }
                    className={`flex items-center justify-between min-h-[44px] rounded-xl border px-4 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#C19A6E] bg-[#C19A6E]/18 text-[#F0E4D4]'
                        : 'border-[#C19A6E]/20 bg-[#120B07] text-[#A99582] hover:border-[#C19A6E]/50 hover:text-[#F0E4D4]'
                    }`}
                  >
                    <span
                      dir="ltr"
                      className="text-xs sm:text-sm font-semibold tracking-wide"
                    >
                      {protocol}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border shrink-0 ${
                        active
                          ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07]'
                          : 'border-[#C19A6E]/35'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Separate Material Selector (Strictly Zircon, Veneer, E.max Crown) */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#F0E4D4]">
              الخامة (Material)
            </h2>
            <div
              className="grid grid-cols-3 gap-2.5"
              role="radiogroup"
              aria-label="اختيار الخامة"
            >
              {MATERIAL_OPTIONS.map((material) => {
                const active = draft.material === material;
                return (
                  <button
                    key={material}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, material }))
                    }
                    className={`min-h-[52px] rounded-xl border px-2 py-3 text-center text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07] shadow-sm'
                        : 'border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E]/60'
                    }`}
                  >
                    <span dir="ltr">{material}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Add-ons: PMMA & 3D Model */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#F0E4D4]">الإضافات الفنية</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* PMMA */}
              <div className="rounded-xl border border-[#C19A6E]/20 bg-[#120B07] p-3">
                <span className="block text-xs font-semibold text-[#A99582] mb-2">
                  بروفة PMMA
                </span>
                <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="PMMA">
                  <button
                    type="button"
                    aria-pressed={draft.pmmaRequired}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, pmmaRequired: true }))
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      draft.pmmaRequired
                        ? 'bg-[#C19A6E] text-[#120B07]'
                        : 'bg-[#1A120C] text-[#A99582] hover:text-[#F0E4D4]'
                    }`}
                  >
                    نعم
                  </button>
                  <button
                    type="button"
                    aria-pressed={!draft.pmmaRequired}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, pmmaRequired: false }))
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      !draft.pmmaRequired
                        ? 'bg-[#C19A6E]/25 text-[#F0E4D4] border border-[#C19A6E]/50'
                        : 'bg-[#1A120C] text-[#A99582] hover:text-[#F0E4D4]'
                    }`}
                  >
                    لا
                  </button>
                </div>
              </div>

              {/* 3D Model */}
              <div className="rounded-xl border border-[#C19A6E]/20 bg-[#120B07] p-3">
                <span className="block text-xs font-semibold text-[#A99582] mb-2">
                  طباعة 3D Model
                </span>
                <div
                  className="grid grid-cols-2 gap-1.5"
                  role="group"
                  aria-label="3D Model"
                >
                  <button
                    type="button"
                    aria-pressed={draft.modelRequired}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, modelRequired: true }))
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      draft.modelRequired
                        ? 'bg-[#C19A6E] text-[#120B07]'
                        : 'bg-[#1A120C] text-[#A99582] hover:text-[#F0E4D4]'
                    }`}
                  >
                    نعم
                  </button>
                  <button
                    type="button"
                    aria-pressed={!draft.modelRequired}
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, modelRequired: false }))
                    }
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      !draft.modelRequired
                        ? 'bg-[#C19A6E]/25 text-[#F0E4D4] border border-[#C19A6E]/50'
                        : 'bg-[#1A120C] text-[#A99582] hover:text-[#F0E4D4]'
                    }`}
                  >
                    لا
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Shade (VITA 3D-Master) & Impression Type (NO Stump Shade) */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-5">
            <div>
              <label
                htmlFor="vita-shade-select"
                className="block text-sm font-bold text-[#F0E4D4] mb-2.5"
              >
                درجة اللون (VITA 3D-Master)
              </label>

              {/* Stepper matching reference luxury UI */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C19A6E]/35 bg-[#120B07] p-1.5">
                <button
                  type="button"
                  onClick={() => stepShade(-1)}
                  aria-label="الدرجة اللونية السابقة"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#C19A6E]/20 bg-[#1A120C] text-[#F0E4D4] hover:border-[#C19A6E] transition-colors cursor-pointer"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="text-center">
                  <span
                    dir="ltr"
                    data-testid="selected-shade"
                    className="font-mono-tabular text-lg font-bold tracking-wider text-[#F0E4D4]"
                  >
                    {draft.shade}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => stepShade(1)}
                  aria-label="الدرجة اللونية التالية"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#C19A6E]/20 bg-[#1A120C] text-[#F0E4D4] hover:border-[#C19A6E] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <select
                id="vita-shade-select"
                value={draft.shade}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, shade: e.target.value }))
                }
                dir="ltr"
                className="mt-2.5 w-full min-h-[42px] rounded-xl border border-[#C19A6E]/25 bg-[#120B07] px-3.5 py-2 text-sm font-mono-tabular text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              >
                {VITA_3D_MASTER_SHADES.map((shade) => (
                  <option key={shade} value={shade}>
                    VITA 3D-Master — {shade}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-bold text-[#F0E4D4] mb-2.5">
                نوع المقاس (Impression Type)
              </span>
              <div
                className="grid grid-cols-2 gap-2.5"
                role="radiogroup"
                aria-label="نوع المقاس"
              >
                {IMPRESSION_OPTIONS.map((imp) => {
                  const active = draft.impressionType === imp;
                  return (
                    <button
                      key={imp}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdateDraft((prev) => ({ ...prev, impressionType: imp }))
                      }
                      className={`min-h-[46px] rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#C19A6E] bg-[#C19A6E] text-[#120B07]'
                          : 'border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E]/60'
                      }`}
                    >
                      <span dir="ltr">{imp}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Review Design Toggle (Default ON) + Technical Notes */}
          <section className="rounded-2xl border border-[#C19A6E]/25 bg-[#1A120C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-bold text-[#F0E4D4]">
                  مراجعة التصميم قبل التنفيذ
                </span>
                <span className="text-xs text-[#A99582]">
                  إرسال معاينة ثلاثية الأبعاد للطبيب قبل التفريز النهائي
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.reviewDesignBeforeExecution}
                aria-label="مراجعة التصميم قبل التنفيذ"
                onClick={() =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    reviewDesignBeforeExecution:
                      !prev.reviewDesignBeforeExecution,
                  }))
                }
                className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  draft.reviewDesignBeforeExecution
                    ? 'border-[#C19A6E] bg-[#C19A6E]'
                    : 'border-[#C19A6E]/35 bg-[#120B07]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full transition-transform ${
                    draft.reviewDesignBeforeExecution
                      ? '-translate-x-1 bg-[#120B07]'
                      : '-translate-x-7 bg-[#A99582]'
                  }`}
                />
              </button>
            </div>

            <div>
              <label
                htmlFor="technical-notes-input"
                className="block text-sm font-semibold text-[#F0E4D4] mb-2"
              >
                ملاحظات فنية للمعمل
              </label>
              <textarea
                id="technical-notes-input"
                rows={3}
                value={draft.notes}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="مثال: شفافية الحافة القاطعة، إغلاق الفراغات، أو ملاحظات خاصة بالإطباق..."
                className="w-full rounded-xl border border-[#C19A6E]/25 bg-[#120B07] px-3.5 py-2.5 text-sm text-[#F0E4D4] placeholder:text-[#A99582]/55 focus:border-[#C19A6E] focus:outline-none focus:ring-2 focus:ring-[#C19A6E]/20 resize-none"
              />
            </div>
          </section>

          {/* Primary & Secondary Submit Actions */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={isSending}
              onClick={onSendDirectToLab}
              className="flex w-full min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-[#C19A6E] px-5 py-3.5 text-sm sm:text-base font-extrabold text-[#120B07] shadow-lg shadow-[#C19A6E]/15 hover:bg-[#DFC096] active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
            >
              <Rocket className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {isSending
                  ? 'جاري الإرسال إلى معمل DENTRA...'
                  : '🚀 إرسال مباشر إلى معمل DENTRA'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenWhatsAppCard}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#C19A6E]/45 bg-[#1A120C] px-4 py-3 text-sm font-bold text-[#F0E4D4] hover:border-[#C19A6E] hover:bg-[#221811] transition-colors cursor-pointer"
            >
              <FileImage className="h-4 w-4 text-[#C19A6E] shrink-0" aria-hidden="true" />
              <span>توليد بطاقة الأوردر ومشاركتها عبر واتساب</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
