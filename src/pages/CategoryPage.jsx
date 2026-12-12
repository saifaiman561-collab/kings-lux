import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sortProducts } from '../utils/cmsLogic';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ProductCardSkeleton';

export default function CategoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cms, t, productsLoading } = useStore();
  const [sortMode, setSortMode] = useState('newest');

  const category = (cms.categories || []).find((c) => c.id === id);
  const rawItems = (cms.products || []).filter(
    (p) => p.visible && (!id || id === 'all' || p.categoryId === id)
  );
  const sortedItems = sortProducts(rawItems, sortMode);

  const sortOptions = [
    { key: 'newest', label: t('sort_newest') },
    { key: 'price_asc', label: t('sort_price_asc') },
    { key: 'price_desc', label: t('sort_price_desc') },
    { key: 'discount', label: t('sort_discount') },
  ];

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-4 pb-24 space-y-5">
      {/* Back Header + Category Name */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={t('back_home')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B]"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-extrabold text-gold-metallic truncate">
            {category?.name || t('categories_page_title')}
          </h1>
        </div>
        <span className="text-xs font-bold text-[#CDB8A4] tabular-nums shrink-0">
          {sortedItems.length}
        </span>
      </div>

      {/* Sort Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {sortOptions.map((opt) => {
          const active = sortMode === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSortMode(opt.key)}
              className={`min-h-[40px] px-4 py-1.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
                active
                  ? 'btn-gold-metallic'
                  : 'border border-[#D4A017]/30 bg-[#140C12] text-[#CDB8A4] hover:text-[#FFF6E8]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Products Grid or Admin-controlled Empty Message */}
      {productsLoading && sortedItems.length === 0 ? (
        <ProductGridSkeleton count={4} />
      ) : sortedItems.length === 0 ? (
        <div className="rounded-3xl card-kings p-10 text-center space-y-4">
          <p className="text-sm font-bold text-[#CDB8A4]">{t('empty_category')}</p>
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-2xl btn-gold-metallic px-6 text-xs"
          >
            {t('back_home')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {sortedItems.map((prd) => (
            <ProductCard key={prd.id} product={prd} />
          ))}
        </div>
      )}
    </main>
  );
}
