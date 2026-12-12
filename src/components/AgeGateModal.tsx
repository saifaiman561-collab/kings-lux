import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

interface AgeGateModalProps {
  storeName: string;
  logoUrl?: string;
  onConfirm: () => void;
}

export default function AgeGateModal({
  storeName,
  logoUrl,
  onConfirm,
}: AgeGateModalProps) {
  const [denied, setDenied] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      aria-describedby="age-gate-desc"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#07060A]/95 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-md rounded-3xl card-kings border border-[#F0C14B]/55 p-6 sm:p-7 text-center space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.95)]">
        <div className="mx-auto flex flex-col items-center gap-3">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#F0C14B] bg-[#07060A] shadow-[0_0_24px_rgba(240,193,75,0.3)] overflow-hidden">
            <img
              src={logoUrl || BRAND_IDENTITY_IMAGE}
              alt={storeName}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-35"
            />
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-black tracking-tight text-gold-metallic tabular-nums">
              +18
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF4FA3]">
            <ShieldAlert className="h-4 w-4" />
            <span>تنبيه هام قبل الدخول</span>
          </span>
        </div>

        {!denied ? (
          <>
            <div className="space-y-2">
              <h1
                id="age-gate-title"
                className="text-xl sm:text-2xl font-extrabold text-gold-metallic"
              >
                متجر مخصص للبالغين فوق 18 سنة فقط
              </h1>
              <p
                id="age-gate-desc"
                className="text-xs sm:text-sm leading-relaxed text-[#CDB8A4]"
              >
                يحتوي متجر {storeName} على منتجات مخصصة للبالغين فقط. بالضغط على زر
                الدخول أدناه، تقر وتؤكد أن عمرك 18 عاماً فأكثر وتوافق على تصفح
                المتجر بخصوصية تامة.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onConfirm}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl btn-gold-metallic px-5 text-sm font-extrabold"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>نعم، عمري 18 عاماً فأكثر — دخول المتجر</span>
              </button>

              <button
                type="button"
                onClick={() => setDenied(true)}
                className="w-full min-h-[44px] rounded-2xl border border-[#D4A017]/30 bg-[#07060A] px-4 text-xs font-bold text-[#CDB8A4] hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
              >
                عمري أقل من 18 عاماً
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <h1
              id="age-gate-title"
              className="text-lg font-extrabold text-[#FF1744]"
            >
              الدخول غير مسموح لمن هم دون 18 عاماً
            </h1>
            <p
              id="age-gate-desc"
              className="text-xs sm:text-sm leading-relaxed text-[#CDB8A4]"
            >
              نعتذر عن عدم إتاحة التصفح؛ هذا المتجر مخصص حصرياً للبالغين فوق 18
              سنة.
            </p>
            <button
              type="button"
              onClick={() => setDenied(false)}
              className="w-full min-h-[44px] rounded-2xl border border-[#D4A017]/40 bg-[#07060A] px-4 text-xs font-bold text-[#F0C14B]"
            >
              العودة للتحقق من العمر
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
