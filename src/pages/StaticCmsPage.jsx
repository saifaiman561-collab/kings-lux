import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatWhatsAppWaMeUrl } from '../utils/cmsLogic';

export default function StaticCmsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { cms, t } = useStore();

  const page = (cms.staticPages || []).find((p) => p.slug === slug);

  if (!page) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-10 pb-28 text-center">
        <div className="rounded-3xl card-kings p-8 space-y-4">
          <p className="text-sm font-bold text-[#CDB8A4]">{t('product_not_found')}</p>
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-2xl btn-gold-metallic px-6 text-xs"
          >
            {t('back_home')}
          </Link>
        </div>
      </main>
    );
  }

  const whatsappUrl = formatWhatsAppWaMeUrl(cms.general.whatsappNumber, '201043974346');

  return (
    <main className="mx-auto max-w-3xl px-3 sm:px-6 pt-4 pb-28 space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back_home')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B]"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-extrabold text-gold-metallic">{page.title}</h1>
      </div>

      <article className="rounded-3xl card-kings p-5 sm:p-7 space-y-4">
        <p className="text-xs sm:text-sm text-[#FFF6E8]/90 leading-loose whitespace-pre-line">
          {page.content}
        </p>

        {(slug === 'contact' || whatsappUrl || cms.general.supportPhone) && (
          <div className="flex flex-wrap gap-3 border-t border-[#D4A017]/20 pt-4">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl btn-gold-metallic px-5 text-xs"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t('whatsapp_btn')}</span>
            </a>
            {cms.general.supportPhone && (
              <a
                href={`tel:${cms.general.supportPhone}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#D4A017]/45 bg-[#07060A] px-5 text-xs font-bold text-[#F0C14B]"
                dir="ltr"
              >
                <Phone className="h-4 w-4" />
                <span>{cms.general.supportPhone}</span>
              </a>
            )}
          </div>
        )}
      </article>
    </main>
  );
}
