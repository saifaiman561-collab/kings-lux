import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';

export default function FavoritesPage() {
  const navigate = useNavigate();
  const { cms, t, favorites } = useStore();

  const favProducts = (cms.products || []).filter(
    (p) => p.visible && favorites.includes(p.id)
  );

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
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-[#FF2D78] fill-[#FF2D78]" />
          <h1 className="text-xl font-extrabold text-gold-metallic">
            {t('favorites_title')}
          </h1>
        </div>
      </div>

      {favProducts.length === 0 ? (
        <div className="rounded-3xl card-kings p-10 text-center space-y-4">
          <p className="text-sm font-bold text-[#CDB8A4]">{t('empty_favorites')}</p>
          <Link
            to="/categories"
            className="inline-flex min-h-[44px] items-center justify-center rounded-2xl btn-gold-metallic px-6 text-xs"
          >
            {t('browse_store')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {favProducts.map((prd) => (
            <ProductCard key={prd.id} product={prd} />
          ))}
        </div>
      )}
    </main>
  );
}
