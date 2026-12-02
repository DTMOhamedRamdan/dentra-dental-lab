import React, { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { Download, Loader2, MessageCircle, Share2, X } from 'lucide-react';
import {
  DENTRA_LOGO_PATH,
  DENTRA_MOTTO,
  DENTRA_WHATSAPP_DISPLAY,
  DentalOrder,
  DoctorProfile,
} from '../types/dental';
import {
  buildWhatsAppOrderText,
  buildWhatsAppUrl,
  formatArabicDate,
  summarizeTeethChart,
} from '../utils/dentalLogic';
import { DentalArchChart } from './DentalArchChart';

interface OrderCardModalProps {
  order: DentalOrder | null;
  profile: DoctorProfile;
  onClose: () => void;
}

export const OrderCardModal: React.FC<OrderCardModalProps> = ({
  order,
  profile,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);

  useEffect(() => {
    if (!order) {
      setPngUrl(null);
      setPngBlob(null);
      return;
    }

    let cancelled = false;
    setIsRendering(true);
    setShareHint(null);

    const timer = setTimeout(async () => {
      if (!cardRef.current || cancelled) return;
      try {
        const canvas = await html2canvas(cardRef.current, {
          backgroundColor: '#120B07',
          scale: 2,
          useCORS: true,
          logging: false,
          onclone: (clonedDoc) => {
            // Strip any oklch/color-mix rules unsupported by html2canvas 1.4.x
            const styles = clonedDoc.querySelectorAll('style');
            styles.forEach((styleEl) => {
              if (styleEl.textContent && styleEl.textContent.includes('oklch')) {
                styleEl.textContent = styleEl.textContent.replace(
                  /oklch\([^)]*\)/g,
                  '#C19A6E'
                );
              }
            });
          },
        });
        if (cancelled) return;
        const dataUrl = canvas.toDataURL('image/png');
        setPngUrl(dataUrl);
        canvas.toBlob((blob) => {
          if (!cancelled && blob) setPngBlob(blob);
        }, 'image/png');
      } catch {
        if (!cancelled) {
          setShareHint('تعذر توليد الصورة تلقائياً، يمكنك المشاركة النصية عبر واتساب مباشرة.');
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [order]);

  if (!order) return null;

  const summary = summarizeTeethChart(order.teeth_chart, order.bridge_connections);
  const whatsAppText = buildWhatsAppOrderText(order, profile);
  const whatsAppUrl = buildWhatsAppUrl(whatsAppText);

  const handleDownloadPng = () => {
    if (!pngUrl) return;
    const link = document.createElement('a');
    link.href = pngUrl;
    const safeSerial = (order.serial || 'order').replace(/[^a-zA-Z0-9-_]/g, '');
    link.download = `DENTRA-${safeSerial || 'order'}.png`;
    link.click();
  };

  const handleNativeShare = async () => {
    if (pngBlob && typeof navigator !== 'undefined' && navigator.share) {
      try {
        const file = new File([pngBlob], `DENTRA-${order.serial || 'order'}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `أوردر DENTRA — ${order.patient_name}`,
            text: whatsAppText,
            files: [file],
          });
          return;
        }
      } catch {
        // User cancelled or file share unsupported
      }
    }
    handleDownloadPng();
    setShareHint('تم حفظ صورة بطاقة الأوردر عالية الدقة — اضغط الآن على زر واتساب لإرسالها إلى 01130895199.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-card-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#C19A6E]/40 bg-[#1A120C] shadow-2xl my-auto overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#C19A6E]/20 px-5 py-4">
          <div>
            <h2 id="order-card-modal-title" className="text-base sm:text-lg font-bold text-[#F0E4D4]">
              بطاقة أوردر DENTRA عالية الدقة
            </h2>
            <p className="text-xs text-[#A99582]">
              جاهزة للتحميل والمشاركة المباشرة عبر واتساب المعمل ({DENTRA_WHATSAPP_DISPLAY})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق معاينة البطاقة"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* High-Res Capture Target Card (uses standard hex colors for crisp html2canvas rendering) */}
          <div
            ref={cardRef}
            dir="rtl"
            style={{
              backgroundColor: '#120B07',
              color: '#F0E4D4',
              borderColor: '#C19A6E',
            }}
            className="mx-auto w-full rounded-2xl border p-5 sm:p-6 space-y-5"
          >
            {/* Card Brand Header */}
            <div
              style={{ borderColor: 'rgba(193, 154, 110, 0.3)' }}
              className="flex items-center justify-between gap-4 border-b pb-4"
            >
              <div className="flex items-center gap-3">
                <img
                  src={DENTRA_LOGO_PATH}
                  alt="DENTRA Dental Lab Logo"
                  referrerPolicy="no-referrer"
                  style={{ borderColor: '#C19A6E' }}
                  className="h-14 w-14 rounded-full border object-cover"
                />
                <div>
                  <div
                    dir="ltr"
                    style={{ color: '#F0E4D4' }}
                    className="font-luxury text-2xl font-bold tracking-widest leading-none"
                  >
                    DENTRA
                  </div>
                  <div
                    dir="ltr"
                    style={{ color: '#C19A6E' }}
                    className="text-[10px] tracking-[0.26em] mt-1 font-semibold"
                  >
                    DENTAL LAB
                  </div>
                </div>
              </div>

              <div className="text-left">
                <div
                  dir="ltr"
                  style={{ color: '#C19A6E' }}
                  className="font-mono-tabular text-base font-bold"
                >
                  {order.serial || 'NEW-ORDER'}
                </div>
                <div style={{ color: '#A99582' }} className="text-xs mt-0.5">
                  {order.clinic_name || profile.clinicName}
                </div>
              </div>
            </div>

            {/* Brand Motto */}
            <div
              style={{
                backgroundColor: '#1A120C',
                borderColor: 'rgba(193, 154, 110, 0.35)',
                color: '#DFC096',
              }}
              className="rounded-xl border px-4 py-2.5 text-center text-sm font-bold"
            >
              “{DENTRA_MOTTO}”
            </div>

            {/* Patient & Delivery Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div
                style={{
                  backgroundColor: '#1A120C',
                  borderColor: 'rgba(193, 154, 110, 0.22)',
                }}
                className="rounded-xl border p-3.5"
              >
                <div style={{ color: '#A99582' }} className="text-xs">
                  اسم المريض
                </div>
                <div style={{ color: '#F0E4D4' }} className="font-bold mt-1">
                  {order.patient_name}
                </div>
              </div>
              <div
                style={{
                  backgroundColor: '#1A120C',
                  borderColor: 'rgba(193, 154, 110, 0.22)',
                }}
                className="rounded-xl border p-3.5"
              >
                <div style={{ color: '#A99582' }} className="text-xs">
                  موعد التسليم المطلوب
                </div>
                <div style={{ color: '#C19A6E' }} className="font-bold mt-1">
                  {formatArabicDate(order.delivery_date)} ({order.delivery_date})
                </div>
              </div>
            </div>

            {/* Mini Visual Arch + Technical Specifications */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <DentalArchChart
                  selectedTeeth={order.teeth_chart}
                  bridgeMode={order.bridge_mode}
                  connections={order.bridge_connections}
                  onToggleTooth={() => undefined}
                  onToggleConnector={() => undefined}
                  onChangeBridgeMode={() => undefined}
                  onClearSelection={() => undefined}
                  compact
                  readOnly
                />
              </div>

              <div className="space-y-2.5 text-xs sm:text-sm">
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>الأسنان</span>
                  <span className="font-bold text-left">{summary.formattedAr}</span>
                </div>
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>البروتوكول</span>
                  <span dir="ltr" className="font-semibold">
                    {order.protocol}
                  </span>
                </div>
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>الخامة</span>
                  <span dir="ltr" style={{ color: '#C19A6E' }} className="font-bold">
                    {order.material}
                  </span>
                </div>
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>VITA 3D-Master</span>
                  <span dir="ltr" className="font-mono-tabular font-bold">
                    {order.shade}
                  </span>
                </div>
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>نوع المقاس</span>
                  <span dir="ltr" className="font-semibold">
                    {order.impression_type}
                  </span>
                </div>
                <div
                  style={{ borderColor: 'rgba(193, 154, 110, 0.16)' }}
                  className="flex justify-between gap-2 border-b pb-2"
                >
                  <span style={{ color: '#A99582' }}>الإضافات</span>
                  <span className="font-semibold">
                    PMMA: {order.pmma_required ? 'نعم' : 'لا'} · 3D Model:{' '}
                    {order.model_required ? 'نعم' : 'لا'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: '#A99582' }}>مراجعة التصميم</span>
                  <span className="font-semibold">
                    {order.review_design_before_execution ? 'مفعّل قبل التنفيذ' : 'غير مطلوب'}
                  </span>
                </div>
              </div>
            </div>

            {order.notes?.trim() && (
              <div
                style={{
                  backgroundColor: '#1A120C',
                  borderColor: 'rgba(193, 154, 110, 0.22)',
                }}
                className="rounded-xl border p-3.5 text-xs sm:text-sm"
              >
                <span style={{ color: '#C19A6E' }} className="font-bold">
                  ملاحظات فنية:{' '}
                </span>
                <span>{order.notes.trim()}</span>
              </div>
            )}

            <div
              style={{ color: '#A99582', borderColor: 'rgba(193, 154, 110, 0.2)' }}
              className="flex items-center justify-between border-t pt-3 text-[11px]"
            >
              <span>{profile.doctorName || 'بوابة أطباء DENTRA'}</span>
              <span dir="ltr" className="font-mono-tabular">
                WhatsApp: {DENTRA_WHATSAPP_DISPLAY}
              </span>
            </div>
          </div>

          {shareHint && (
            <p className="rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-4 py-2.5 text-xs text-[#DFC096]">
              {shareHint}
            </p>
          )}
        </div>

        {/* Modal Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#C19A6E]/20 bg-[#120B07] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRendering || !pngUrl}
              onClick={handleDownloadPng}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C19A6E]/40 bg-[#1A120C] px-4 py-2 text-xs sm:text-sm font-bold text-[#F0E4D4] hover:border-[#C19A6E] disabled:opacity-50 cursor-pointer"
            >
              {isRendering ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#C19A6E]" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
              )}
              <span>حفظ الصورة (PNG)</span>
            </button>

            <button
              type="button"
              disabled={isRendering}
              onClick={handleNativeShare}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C19A6E]/40 bg-[#1A120C] px-4 py-2 text-xs sm:text-sm font-bold text-[#F0E4D4] hover:border-[#C19A6E] disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
              <span>مشاركة البطاقة</span>
            </button>
          </div>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C19A6E] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#120B07] hover:bg-[#DFC096] transition-colors"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>إرسال عبر واتساب ({DENTRA_WHATSAPP_DISPLAY})</span>
          </a>
        </div>
      </div>
    </div>
  );
};
