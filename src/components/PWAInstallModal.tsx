import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;
  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDirectInstall = async () => {
    const ok = await install();
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl border border-[#C19A6E]/40 bg-[#1A120C] shadow-2xl my-auto overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-[#C19A6E]/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-[#C19A6E]" aria-hidden="true" />
            <h2
              id="pwa-install-title"
              className="text-base sm:text-lg font-bold text-[#F0E4D4]"
            >
              تثبيت تطبيق DENTRA على الموبايل (PWA / APK)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التثبيت"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-[#F0E4D4] overflow-y-auto">
          {isInstalled ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-center text-emerald-200 font-semibold">
              التطبيق مثبت بالفعل ويعمل بوضع التطبيق المستقل.
            </div>
          ) : (
            <>
              {isInstallable && (
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#C19A6E] px-4 py-3 text-sm font-extrabold text-[#120B07] hover:bg-[#DFC096] transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>تثبيت التطبيق الآن (ضغطة واحدة)</span>
                </button>
              )}

              {isInIframe && (
                <div className="rounded-xl border border-[#C19A6E]/35 bg-[#120B07] p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[#DFC096]">
                    ملاحظة مهمة: أنت تتصفح التطبيق الآن داخل نافذة المعاينة.
                  </p>
                  <p className="text-xs text-[#A99582] leading-relaxed">
                    لتثبيت بوابة DENTRA عبر المتصفح، افتح الرابط بعد نشر التطبيق من زر Share / Deploy مباشرة في Chrome أو Safari، أو استخرج ملف APK مباشرة من الخطوات بالأسفل.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={currentUrl}
                      aria-label="رابط التطبيق للتثبيت على الموبايل"
                      className="w-full rounded-lg border border-[#C19A6E]/25 bg-[#1A120C] px-3 py-2 text-xs font-mono-tabular text-[#F0E4D4]"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#C19A6E] px-3 py-2 text-xs font-bold text-[#120B07] hover:bg-[#DFC096] cursor-pointer"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C19A6E] hover:text-[#DFC096]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>فتح في تبويب مستقل الآن</span>
                  </a>
                </div>
              )}

              {/* Android APK Build Guide (Capacitor + GitHub Actions) */}
              <div className="rounded-xl border border-[#C19A6E]/45 bg-[#120B07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#DFC096]">
                    تحويل التطبيق إلى ملف APK للأندرويد (جاهز بالمشروع):
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-md border border-[#C19A6E]/35 bg-[#1A120C] px-2 py-0.5 text-[10px] font-mono-tabular text-[#C19A6E]">
                    Capacitor
                  </span>
                </div>
                <a
                  href="/api/export-project.zip"
                  download="dentra-dental-lab-github.zip"
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C19A6E] px-4 py-2.5 text-xs font-extrabold text-[#120B07] hover:bg-[#DFC096] transition-colors"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>تحميل ملف المشروع (.zip) للرفع على GitHub</span>
                </a>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#F0E4D4]/90 leading-relaxed">
                  <li>افتح علامة <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">+</span> في GitHub واختر <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">New repository</span> ثم فك ضغط الملف واسحب المحتويات للرفع.</li>
                  <li>
                    من تبويب <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">Actions</span>، شغّل{' '}
                    <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">Build DENTRA Android APK</span> وحمّل ملف{' '}
                    <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">DENTRA-Dental-Lab.apk</span>.
                  </li>
                  <li>
                    ثبّت الملف على هاتفك، ثم أدخل رابط سيرفر المعمل و{' '}
                    <span dir="ltr" className="inline-block font-mono-tabular text-[#DFC096]">API Key</span> مرة واحدة من الإعدادات.
                  </li>
                </ol>
              </div>

              {/* Android Chrome Steps */}
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  !isIOS
                    ? 'border-[#C19A6E]/40 bg-[#120B07]'
                    : 'border-[#C19A6E]/20 bg-[#120B07]/70'
                }`}
              >
                <div className="text-xs font-bold text-[#C19A6E]">
                  أو عبر متصفح أندرويد (Google Chrome):
                </div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#F0E4D4]/90 leading-relaxed">
                  <li>افتح الرابط المنشور في متصفح Chrome على هاتفك.</li>
                  <li>اضغط على أيقونة القائمة (⋮) في أعلى المتصفح.</li>
                  <li>اختر «تثبيت التطبيق» (Install app) أو «الإضافة إلى الشاشة الرئيسية».</li>
                </ol>
              </div>

              {/* iPhone / iPad Safari Steps */}
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  isIOS
                    ? 'border-[#C19A6E]/40 bg-[#120B07]'
                    : 'border-[#C19A6E]/20 bg-[#120B07]/70'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#C19A6E]">
                  <Share className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>على هواتف آيفون وآيباد (Safari):</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#F0E4D4]/90 leading-relaxed">
                  <li>افتح الرابط المنشور في متصفح Safari.</li>
                  <li>اضغط على زر المشاركة (Share) أسفل الشاشة.</li>
                  <li>مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
                </ol>
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-[#C19A6E]/20 bg-[#120B07] px-5 py-3.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[#C19A6E]/35 px-4 py-2 text-xs font-bold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
