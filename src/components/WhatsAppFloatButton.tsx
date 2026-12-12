import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatWhatsAppWaMeUrl } from '../utils/cmsLogic';

export default function WhatsAppFloatButton() {
  const { cms, t } = useStore() as {
    cms: { general?: { whatsappNumber?: string } };
    t: (k: string) => string;
  };

  const waUrl = formatWhatsAppWaMeUrl(cms?.general?.whatsappNumber, '201043974346');

  return (
    <a
      href={waUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('whatsapp_btn') || 'تواصل عبر واتساب'}
      title={t('whatsapp_btn') || 'تواصل عبر واتساب'}
      className="fixed bottom-[140px] left-3 sm:bottom-24 sm:left-6 z-30 inline-flex items-center gap-2 rounded-full border border-[#F0C14B]/80 bg-[#140C12]/95 px-3.5 py-2.5 text-xs font-extrabold text-[#FFF1B8] shadow-[0_10px_28px_rgba(0,0,0,0.88),0_0_16px_rgba(240,193,75,0.28)] backdrop-blur-md transition-transform hover:scale-105 hover:border-[#F0C14B] active:scale-95"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#FFF1B8] via-[#F0C14B] to-[#8A6410] text-[#07060A]">
        <MessageCircle className="h-3.5 w-3.5" />
      </span>
      <span>{t('whatsapp_btn') || 'تواصل عبر واتساب'}</span>
    </a>
  );
}
