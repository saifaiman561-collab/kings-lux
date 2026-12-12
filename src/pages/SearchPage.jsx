import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { searchStoreProducts } from '../utils/cmsLogic';
import ProductCard from '../components/ProductCard';

export default function SearchPage() {
  const navigate = useNavigate();
  const { cms, t } = useStore();
  const [query, setQuery] = useState('');

  const results = searchStoreProducts(cms.products || [], cms.categories || [], query);

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-4 pb-24 space-y-5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back_home')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B]"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F0C14B]" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={cms.general.searchPlaceholder}
            aria-label={t('search_title')}
            className="w-full min-h-[44px] rounded-2xl border border-[#D4A017]/50 bg-[#140C12] pr-10 pl-10 py-2 text-sm text-[#FFF6E8] placeholder-[#CDB8A4]/70 focus:border-[#F0C14B] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('cancel_btn')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#CDB8A4] hover:text-[#FFF6E8]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-3xl card-kings p-10 text-center">
          <p className="text-sm font-bold text-[#CDB8A4]">{t('empty_search')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {results.map((prd) => (
            <ProductCard key={prd.id} product={prd} />
          ))}
        </div>
      )}
    </main>
  );
}
