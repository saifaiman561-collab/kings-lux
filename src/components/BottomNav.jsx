import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatWhatsAppWaMeUrl } from '../utils/cmsLogic';
import CmsIcon from './CmsIcon';

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { cms, cartSummary, openGiftModal } = useStore();

  const waUrl = formatWhatsAppWaMeUrl(cms?.general?.whatsappNumber, '201043974346');

  const items = [...(cms.bottomNav || [])]
    .filter((item) => item.visible && item.path !== '/offers' && item.title !== 'العروض')
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  if (items.length === 0) return null;

  const handlePress = (item) => {
    if (item.path === '#gifts-modal') {
      openGiftModal();
      return;
    }
    navigate(item.path || '/');
  };

  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#D4A017]/35 bg-[#000000]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className="mx-auto grid max-w-2xl items-end h-16 px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const isWhatsApp =
            item.id === 'nav-whatsapp' || item.icon === 'whatsapp' || item.path === '#whatsapp';
          const isActive =
            !isWhatsApp &&
            item.path !== '#gifts-modal' &&
            (item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path));

          const isCart = item.path === '/cart' || item.icon === 'bag';
          const badgeVal =
            isCart && cartSummary.itemCount > 0
              ? String(cartSummary.itemCount)
              : item.badgeText || '';

          if (item.isCenter && isWhatsApp) {
            return (
              <a
                key={item.id}
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="relative -top-3 flex flex-col items-center justify-center focus:outline-none group"
                aria-label={item.title || 'تواصل عبر واتساب'}
                title={item.title || 'تواصل عبر واتساب'}
              >
                <span className="center-nav-orb flex h-14 w-14 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                  <CmsIcon
                    name="whatsapp"
                    className="h-6 w-6"
                    style={{ color: '#FFF1B8' }}
                  />
                </span>
                <span className="mt-1 text-[9px] sm:text-[10px] font-extrabold text-[#F0C14B] whitespace-nowrap">
                  {item.title || 'تواصل عبر واتساب'}
                </span>
              </a>
            );
          }

          if (item.isCenter) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePress(item)}
                className="relative -top-3 flex flex-col items-center justify-center focus:outline-none group"
                aria-label={item.title}
              >
                <span className="center-nav-orb flex h-14 w-14 items-center justify-center rounded-full transition-transform duration-200 group-active:scale-95">
                  <CmsIcon
                    name={item.icon}
                    className="h-6 w-6"
                    style={{ color: '#FFF1B8' }}
                  />
                </span>
                <span
                  className={`mt-1 text-[10px] font-bold whitespace-nowrap ${
                    isActive ? 'text-[#F0C14B]' : 'text-[#FFF6E8]'
                  }`}
                >
                  {item.title}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePress(item)}
              className="relative flex flex-col items-center justify-center h-16 min-w-[44px] px-1 transition-colors active:scale-95"
              aria-label={item.title}
            >
              <span className="relative flex items-center justify-center">
                <CmsIcon
                  name={item.icon}
                  className="h-5 w-5 transition-colors"
                  style={{ color: isActive ? '#F0C14B' : '#CDB8A4' }}
                />
                {badgeVal && (
                  <span
                    className={`absolute rounded-full flex items-center justify-center font-extrabold text-[#FFF6E8] tabular-nums leading-none ${
                      badgeVal.length > 2
                        ? '-top-2.5 -left-4 px-1.5 py-0.5 text-[8px]'
                        : '-top-1.5 -left-2.5 min-w-[17px] h-[17px] px-1 text-[9px]'
                    }`}
                    style={{
                      backgroundColor: item.badgeColor || (isCart ? '#FF1744' : '#FF2D78'),
                      boxShadow: `0 0 8px ${item.badgeColor || '#FF2D78'}`,
                    }}
                  >
                    {badgeVal}
                  </span>
                )}
              </span>
              <span
                className={`mt-1 text-[10px] font-semibold whitespace-nowrap truncate max-w-full ${
                  isActive ? 'text-[#F0C14B]' : 'text-[#CDB8A4]'
                }`}
              >
                {item.title}
              </span>
              {isActive && (
                <span className="mt-0.5 h-0.5 w-5 rounded-full bg-[#F0C14B]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
