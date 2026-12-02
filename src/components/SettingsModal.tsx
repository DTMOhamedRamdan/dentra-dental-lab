import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Link2,
  Save,
  Smartphone,
  Stethoscope,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { DoctorProfile } from '../types/dental';
import { resolveLabApiTarget, validateEndpointUrl } from '../utils/dentalLogic';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsModalProps {
  isOpen: boolean;
  profile: DoctorProfile;
  onSave: (nextProfile: DoctorProfile) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  profile,
  onSave,
  onClose,
}) => {
  const [form, setForm] = useState<DoctorProfile>(profile);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateEndpointUrl(form.labEndpointUrl);
    if (!check.valid) {
      setUrlError(check.error || 'رابط غير صالح');
      return;
    }
    setUrlError(null);
    onSave({
      ...form,
      clinicName: form.clinicName.trim() || 'عيادة د. أحمد قمر',
      labEndpointUrl: check.normalized,
    });
    onClose();
  };

  const handleTestConnection = async () => {
    const check = validateEndpointUrl(form.labEndpointUrl);
    if (!check.valid) {
      setUrlError(check.error || 'رابط غير صالح');
      return;
    }
    const resolved = resolveLabApiTarget(
      '/api/lab/health',
      check.normalized,
      Capacitor.isNativePlatform()
    );
    if (resolved.missingRemoteEndpoint) {
      setTestResult(
        'أنت تستخدم نسخة تطبيق الهاتف (APK) — أدخل رابط استضافة معمل DENTRA أولاً لاختبار الاتصال.'
      );
      return;
    }

    setUrlError(null);
    setIsTesting(true);
    setTestResult(null);

    try {
      const headers: Record<string, string> = {};
      if (form.apiKey.trim()) {
        headers['X-API-Key'] = form.apiKey.trim();
      }
      const res = await fetch(resolved.url, { headers });
      if (res.ok) {
        const data = await res.json();
        setTestResult(
          `تم الاتصال بنجاح بسيرفر معمل DENTRA (${data.totalOrders ?? 0} حالة مسجلة).`
        );
      } else {
        setTestResult(`فشل الاتصال (رمز الحالة ${res.status}) — تحقق من الرابط أو مفتاح الربط.`);
      }
    } catch {
      setTestResult('تعذر الوصول إلى الرابط المحدد حالياً — سيتم استخدام قائمة الانتظار (Outbox) عند انقطاع الاتصال.');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#C19A6E]/40 bg-[#1A120C] shadow-2xl my-auto overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#C19A6E]/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Stethoscope className="h-5 w-5 text-[#C19A6E]" aria-hidden="true" />
            <h2 id="settings-modal-title" className="text-base sm:text-lg font-bold text-[#F0E4D4]">
              بيانات الطبيب والربط المباشر بالمعمل
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C19A6E]/25 bg-[#120B07] text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="settings-clinic-name"
                className="block text-xs font-semibold text-[#A99582] mb-1.5"
              >
                اسم العيادة (يُحفظ لمرة واحدة)
              </label>
              <input
                id="settings-clinic-name"
                type="text"
                value={form.clinicName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, clinicName: e.target.value }))
                }
                placeholder="عيادة د. أحمد قمر"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-sm text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-doctor-name"
                className="block text-xs font-semibold text-[#A99582] mb-1.5"
              >
                اسم الطبيب
              </label>
              <input
                id="settings-doctor-name"
                type="text"
                value={form.doctorName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, doctorName: e.target.value }))
                }
                placeholder="د. أحمد قمر"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-sm text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="settings-phone"
                className="block text-xs font-semibold text-[#A99582] mb-1.5"
              >
                رقم هاتف العيادة
              </label>
              <input
                id="settings-phone"
                type="tel"
                dir="ltr"
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
                placeholder="01000000000"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-sm font-mono-tabular text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-address"
                className="block text-xs font-semibold text-[#A99582] mb-1.5"
              >
                العنوان / المنطقة
              </label>
              <input
                id="settings-address"
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                placeholder="القاهرة — التجمع الخامس"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-sm text-[#F0E4D4] focus:border-[#C19A6E] focus:outline-none"
              />
            </div>
          </div>

          {/* Direct Cloud / Cloudflare Tunnel Integration Settings */}
          <div className="border-t border-[#C19A6E]/20 pt-4 space-y-3.5">
            <div className="text-xs font-bold text-[#C19A6E]">
              إعدادات الربط السحابي المباشر مع معمل DENTRA
            </div>

            <div>
              <label
                htmlFor="settings-lab-url"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#A99582] mb-1.5"
              >
                <Link2 className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
                <span>رابط استضافة معمل DENTRA (Lab Endpoint URL)</span>
              </label>
              <input
                id="settings-lab-url"
                type="text"
                dir="ltr"
                value={form.labEndpointUrl}
                onChange={(e) => {
                  setForm((f) => ({ ...f, labEndpointUrl: e.target.value }));
                  setUrlError(null);
                }}
                placeholder="اتركه فارغاً للسيرفر المدمج أو أدخل رابط Cloudflare Tunnel"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-xs sm:text-sm font-mono-tabular text-[#F0E4D4] placeholder:text-[#A99582]/50 focus:border-[#C19A6E] focus:outline-none"
              />
              {urlError && (
                <p className="mt-1 text-xs text-amber-300">{urlError}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-api-key"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#A99582] mb-1.5"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
                <span>مفتاح الربط (API Key)</span>
              </label>
              <input
                id="settings-api-key"
                type="password"
                dir="ltr"
                value={form.apiKey}
                onChange={(e) =>
                  setForm((f) => ({ ...f, apiKey: e.target.value }))
                }
                placeholder="اختياري — يُرسل عبر ترويسة X-API-Key"
                className="w-full min-h-[44px] rounded-xl border border-[#C19A6E]/30 bg-[#120B07] px-3.5 py-2 text-xs sm:text-sm font-mono-tabular text-[#F0E4D4] placeholder:text-[#A99582]/50 focus:border-[#C19A6E] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={isTesting}
                onClick={handleTestConnection}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C19A6E]/35 bg-[#120B07] px-3 py-1.5 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
                <span>{isTesting ? 'جاري الاختبار...' : 'اختبار الاتصال بسيرفر المعمل'}</span>
              </button>
            </div>

            {testResult && (
              <p className="rounded-xl border border-[#C19A6E]/25 bg-[#120B07] px-3.5 py-2.5 text-xs text-[#DFC096]">
                {testResult}
              </p>
            )}
          </div>

          {/* In-App PWA Install Section */}
          {!isInstalled && (
            <div className="border-t border-[#C19A6E]/20 pt-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#F0E4D4]">
                  <Smartphone className="h-4 w-4 text-[#C19A6E]" aria-hidden="true" />
                  <span>تثبيت بوابة DENTRA كتطبيق هاتف (PWA)</span>
                </div>
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={install}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C19A6E] px-3 py-1.5 text-xs font-bold text-[#120B07] hover:bg-[#DFC096] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تثبيت التطبيق</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C19A6E]/40 px-3 py-1.5 text-xs font-semibold text-[#F0E4D4] hover:border-[#C19A6E] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#C19A6E]" aria-hidden="true" />
                    <span>{isIOS ? 'تثبيت على آيفون' : 'خطوات التثبيت على الموبايل'}</span>
                  </button>
                )}
              </div>
              {showIOSGuide && (
                <div className="rounded-xl border border-[#C19A6E]/20 bg-[#120B07] p-3 text-xs text-[#A99582] space-y-1">
                  {isIOS ? (
                    <p>في متصفح Safari، اضغط على زر المشاركة (Share) ثم اختر «إضافة إلى الشاشة الرئيسية».</p>
                  ) : (
                    <p>افتح رابط التطبيق في متصفح Chrome على هاتفك ثم اضغط القائمة (⋮) ← «تثبيت التطبيق».</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[#C19A6E]/20 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#C19A6E]/25 px-4 py-2 text-xs sm:text-sm font-semibold text-[#A99582] hover:text-[#F0E4D4] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C19A6E] px-5 py-2 text-xs sm:text-sm font-extrabold text-[#120B07] hover:bg-[#DFC096] cursor-pointer"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>حفظ البيانات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
