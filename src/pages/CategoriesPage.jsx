import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

export default function CategoriesPage() {
  const navigate = useNavigate();
  const { cms, t } = useStore();

  const categories = [...(cms.categories || [])]
    .filter((c) => c.visible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-4 pb-24 space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back_home')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B]"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-extrabold text-gold-metallic">
          {t('categories_page_title')}
        </h1>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => {
          const count = (cms.products || []).filter(
            (p) => p.visible && p.categoryId === cat.id
          ).length;
          return (
            <Link
              key={cat.id}
              to={`/category/${cat.id}`}
              className="group flex flex-col items-center gap-3 rounded-3xl card-kings p-5 text-center transition-all hover:border-[#F0C14B]"
            >
              <div className="h-24 w-24 p-[2px] diamond-frame bg-gradient-to-br from-[#FFF1B8] via-[#D4A017] to-[#8A6410]">
                <div className="h-full w-full diamond-frame bg-[#07060A] p-2.5 flex items-center justify-center">
                  <img
                    src={cat.imageUrl || BRAND_IDENTITY_IMAGE}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#FFF6E8] group-hover:text-[#F0C14B]">
                  {cat.name}
                </h2>
                <p className="text-[11px] text-[#CDB8A4] tabular-nums">{count}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
