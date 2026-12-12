import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export default function PWAInstallBanner() {
  const { canInstallNatively, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showHint, setShowHint] = useState(false);

  const handleInstallClick = async () => {
    if (canInstallNatively) {
      await promptInstall();
      return;
    }
    setShowHint((prev) => !prev);
  };

  return (
    <section className="rounded-3xl card-kings p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#F0C14B]/45 bg-[#07060A] text-[#F0C14B]">
            <Smartphone className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-gold-metallic">
              تطبيق الأندرويد — Kings Lux
            </h2>
            <p className="text-[11px] text-[#CDB8A4]">
              {isInstalled
                ? 'التطبيق مثبّت ويعمل كتطبيق مستقل على جهازك'
                : 'ثبّت المتجر كتطبيق أندرويد مستقل أو حمّل حزمة بناء التطبيق (APK)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-3.5 text-xs"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>تثبيت على الهاتف</span>
            </button>
          )}

          <a
            href="/kings-lux-android-app.zip"
            download="kings-lux-android-app.zip"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-[#F0C14B]/45 bg-[#07060A] px-3.5 text-xs font-bold text-[#FFF1B8] hover:border-[#F0C14B]"
          >
            <Download className="h-3.5 w-3.5 text-[#FF4FA3]" />
            <span>تحميل حزمة الأندرويد (.zip)</span>
          </a>
        </div>
      </div>

      {showHint && !canInstallNatively && !isInstalled && (
        <p className="rounded-2xl border border-[#D4A017]/25 bg-[#07060A]/80 px-3 py-2 text-[11px] text-[#CDB8A4] leading-relaxed">
          {isIOS
            ? 'على آيفون: اضغط زر المشاركة (Share) في سفاري ثم اختر «إضافة إلى الشاشة الرئيسية».'
            : 'على أندرويد Chrome: افتح قائمة المتصفح (⋮) بالأعلى واختر «تثبيت التطبيق» لتثبيت المتجر كتطبيق مستقل على هاتفك.'}
        </p>
      )}
    </section>
  );
}
