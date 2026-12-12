import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import CmsIcon from './CmsIcon';

export default function StoreHeader() {
  const navigate = useNavigate();
  const { cms, favorites, openGiftModal } = useStore();

  const headerSection = cms.homeSections?.find((s) => s.id === 'header');
  if (headerSection && !headerSection.visible) {
    return null;
  }

  const icons = [...(cms.headerIcons || [])]
    .filter((item) => item.visible)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .slice(0, 3);

  const handleIconClick = (item) => {
    if (item.path === '#gifts-modal') {
      openGiftModal();
      return;
    }
    navigate(item.path || '/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#D4A017]/25 bg-[#07060A]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-2.5 py-2 sm:px-6 sm:gap-4">
        {/* Brand Logo + Store Name */}
        <Link
          to="/"
          className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-h-[38px]"
          aria-label={cms.general.storeName}
        >
          <img
            src={cms.general.logoUrl || BRAND_IDENTITY_IMAGE}
            alt={cms.general.storeName}
            referrerPolicy="no-referrer"
            className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl object-cover border border-[#F0C14B]/70 shadow-[0_0_12px_rgba(240,193,75,0.28)]"
          />
          <span className="text-xs sm:text-lg font-extrabold tracking-wide text-gold-metallic whitespace-nowrap">
            {cms.general.storeName}
          </span>
        </Link>

        {/* Search Trigger Input */}
        <button
          type="button"
          onClick={() => navigate('/search')}
          className="flex-1 min-w-0 min-h-[38px] sm:min-h-[40px] flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#D4A017]/35 bg-[#140C12]/90 px-2.5 sm:px-3 py-1.5 text-right text-[11px] sm:text-xs text-[#CDB8A4] hover:border-[#F0C14B]/70 transition-colors"
        >
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#F0C14B] shrink-0" />
          <span className="truncate">{cms.general.searchPlaceholder}</span>
        </button>

        {/* Up to 3 Circular Optional Action Icons */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {icons.map((item) => {
            const badgeValue =
              item.badgeMode === 'favorites'
                ? favorites.length > 0
                  ? String(favorites.length)
                  : ''
                : item.badgeMode === 'custom'
                ? item.badgeText || ''
                : '';

            const isBlueSecondary = item.icon === 'grid';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleIconClick(item)}
                title={item.title}
                aria-label={item.title}
                className="relative flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-[#D4A017]/35 bg-[#140C12] hover:border-[#FF2D78]/70 transition-all active:scale-95"
              >
                <CmsIcon
                  name={item.icon}
                  className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                  style={{ color: isBlueSecondary ? '#2F7BFF' : '#F0C14B' }}
                />
                {badgeValue && (
                  <span
                    className="absolute -top-1 -left-1 min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center text-[10px] font-bold text-[#FFF6E8] tabular-nums shadow"
                    style={{
                      backgroundColor: item.badgeColor || '#FF2D78',
                      boxShadow: `0 0 8px ${item.badgeColor || '#FF2D78'}`,
                    }}
                  >
                    {badgeValue}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
