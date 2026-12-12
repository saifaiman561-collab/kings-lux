import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

export default function GiftModal() {
  const navigate = useNavigate();
  const { cms, t, giftModalOpen, dismissGiftModal, setAppliedCoupon } = useStore();
  const [copied, setCopied] = useState(false);

  const gift = cms.giftModal;
  if (!giftModalOpen || !gift) return null;

  const handleApplyAndCopy = () => {
    if (gift.couponCode) {
      setAppliedCoupon(gift.couponCode);
      try {
        navigator.clipboard?.writeText(gift.couponCode)?.catch(() => {});
      } catch {
        // ignore
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleContinue = () => {
    handleApplyAndCopy();
    dismissGiftModal();
    navigate('/categories');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={gift.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl card-kings shadow-[0_24px_60px_rgba(0,0,0,0.95)]">
        {/* Close button */}
        <button
          type="button"
          onClick={dismissGiftModal}
          aria-label={gift.closeText || t('cancel_btn')}
          className="absolute top-3 left-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 border border-[#D4A017]/50 text-[#FFF6E8] hover:border-[#FF2D78]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top Image */}
        <div className="relative h-44 w-full overflow-hidden bg-[#000000]">
          <img
            src={gift.topImageUrl || BRAND_IDENTITY_IMAGE}
            alt={gift.headerBarText}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain object-center"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#140C12] to-transparent" />
        </div>

        {/* Header Bar */}
        {gift.headerBarText && (
          <div className="bg-gradient-to-l from-[#FF2D78] to-[#C2185B] px-4 py-1.5 text-center text-xs font-extrabold text-[#FFF6E8]">
            {gift.headerBarText}
          </div>
        )}

        {/* Body */}
        <div className="p-5 text-center space-y-3.5">
          {gift.giftImageUrl && (
            <div className="mx-auto h-20 w-20 rounded-2xl overflow-hidden border border-[#F0C14B]/50 bg-[#07060A] p-1.5 shadow-[0_0_24px_rgba(255,45,120,0.3)]">
              <img
                src={gift.giftImageUrl}
                alt={gift.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
          )}

          <h2 className="text-lg font-extrabold text-gold-metallic leading-snug">
            {gift.title}
          </h2>
          <p className="text-xs leading-relaxed text-[#CDB8A4]">{gift.bodyText}</p>

          {/* Coupon / Result CTA */}
          {gift.couponCode && (
            <button
              type="button"
              onClick={handleApplyAndCopy}
              className="w-full flex items-center justify-between rounded-2xl border border-[#FF2D78]/70 bg-[#1C1018] px-4 py-3 text-xs transition-all hover:border-[#FF4FA3] shadow-[0_0_16px_rgba(255,45,120,0.22)]"
            >
              <span className="font-bold text-[#FF4FA3]">{gift.ctaText}</span>
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#FFF1B8]">
                <span>{gift.couponCode}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#F0C14B]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#F0C14B]" />
                )}
              </span>
            </button>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={dismissGiftModal}
              className="w-1/3 min-h-[44px] rounded-xl border border-[#D4A017]/35 bg-[#07060A] text-xs font-bold text-[#CDB8A4] hover:text-[#FFF6E8]"
            >
              {gift.closeText}
            </button>
            <button
              type="button"
              onClick={handleContinue}
              className="flex-1 min-h-[44px] rounded-xl btn-gold-metallic text-xs font-extrabold"
            >
              {gift.continueText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
