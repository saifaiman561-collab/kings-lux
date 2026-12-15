import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import { openSafeExternalUrl } from '../utils/cmsLogic';
import ProductCard from '../components/ProductCard';
import { ProductCardSkeleton, ProductGridSkeleton } from '../components/ProductCardSkeleton';
import CmsIcon from '../components/CmsIcon';

export default function Home() {
  const navigate = useNavigate();
  const { cms, t, openGiftModal, productsLoading } = useStore();
  const [bannerIndex, setBannerIndex] = useState(0);

  const visibleBanners = useMemo(
    () =>
      [...(cms.banners || [])]
        .filter((b) => b.visible)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [cms.banners]
  );

  const visibleCategories = useMemo(
    () =>
      [...(cms.categories || [])]
        .filter((c) => c.visible)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [cms.categories]
  );

  const visibleProducts = useMemo(
    () => (cms.products || []).filter((p) => p.visible),
    [cms.products]
  );

  const visibleBlocks = useMemo(
    () =>
      [...(cms.homeBlocks || [])]
        .filter((blk) => blk.visible)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [cms.homeBlocks]
  );

  const stickyBlocks = useMemo(
    () => visibleBlocks.filter((b) => b.type === 'sticky_bar'),
    [visibleBlocks]
  );

  const flowBlocks = useMemo(
    () => visibleBlocks.filter((b) => b.type !== 'sticky_bar'),
    [visibleBlocks]
  );

  const safeBannerIdx = visibleBanners.length > 0 ? bannerIndex % visibleBanners.length : 0;
  const activeBanner = visibleBanners[safeBannerIdx];

  useEffect(() => {
    if (visibleBanners.length <= 1) return;
    const duration = Math.max(2000, Number(activeBanner?.durationMs) || 4500);
    let timer = null;

    const startTimer = () => {
      if (timer !== null || document.hidden) return;
      timer = window.setInterval(() => {
        setBannerIndex((prev) => (prev + 1) % visibleBanners.length);
      }, duration);
    };

    const stopTimer = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        startTimer();
      }
    };

    startTimer();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [visibleBanners.length, safeBannerIdx, activeBanner?.durationMs]);

  const handleLinkNavigation = (linkType, linkValue) => {
    if (!linkType || linkType === 'none' || !linkValue) return;
    if (linkValue === '#gifts-modal') {
      openGiftModal();
      return;
    }
    if (linkType === 'category') {
      navigate(`/category/${linkValue}`);
    } else if (linkType === 'product') {
      navigate(`/product/${linkValue}`);
    } else if (linkType === 'route') {
      navigate(linkValue);
    } else if (linkType === 'external') {
      openSafeExternalUrl(linkValue);
    }
  };

  const resolveBlockProducts = (block) => {
    if (block.productSource === 'category' && block.categoryId) {
      return visibleProducts.filter((p) => p.categoryId === block.categoryId);
    }
    if (Array.isArray(block.productIds) && block.productIds.length > 0) {
      const map = new Map(visibleProducts.map((p) => [p.id, p]));
      return block.productIds.map((id) => map.get(id)).filter(Boolean);
    }
    return visibleProducts;
  };

  const getSectionToneClasses = (tone) => {
    if (tone === 'cream') {
      return {
        wrapper: 'bg-[#FFF6E8] text-[#07060A] border border-[#D4A017]/60',
        title: 'text-[#8A6410]',
        sub: 'text-[#4A3B31]',
        link: 'text-[#C2185B]',
      };
    }
    if (tone === 'gold') {
      return {
        wrapper:
          'bg-gradient-to-l from-[#1C1018] via-[#271C0B] to-[#140C12] text-[#FFF6E8] border border-[#F0C14B]/55',
        title: 'text-gold-metallic',
        sub: 'text-[#CDB8A4]',
        link: 'text-[#F0C14B]',
      };
    }
    return {
      wrapper: 'card-kings text-[#FFF6E8]',
      title: 'text-gold-metallic',
      sub: 'text-[#CDB8A4]',
      link: 'text-[#F0C14B]',
    };
  };

  const orderedTopSections = useMemo(
    () =>
      [...(cms.homeSections || [])]
        .filter((s) => s.id !== 'header' && s.visible)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [cms.homeSections]
  );

  const renderBannersSection = () => {
    if (visibleBanners.length === 0) return null;
    return (
      <section key="sec-banners" aria-label={activeBanner?.title || 'banners'} className="space-y-2.5">
        <div className="relative overflow-hidden rounded-3xl border border-[#D4A017]/55 bg-[#140C12] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9)]">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(${safeBannerIdx * 100}%)` }}
          >
            {visibleBanners.map((bnr, idx) => (
              <div
                key={bnr.id}
                onClick={() => handleLinkNavigation(bnr.linkType, bnr.linkValue)}
                onKeyDown={(e) => {
                  if (bnr.linkType !== 'none' && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleLinkNavigation(bnr.linkType, bnr.linkValue);
                  }
                }}
                role={bnr.linkType !== 'none' ? 'button' : undefined}
                tabIndex={bnr.linkType !== 'none' ? 0 : undefined}
                className={`relative w-full shrink-0 aspect-[16/9] sm:aspect-[21/9] overflow-hidden ${
                  bnr.linkType !== 'none' ? 'cursor-pointer' : ''
                }`}
              >
                <img
                  src={bnr.imageUrl || BRAND_IDENTITY_IMAGE}
                  alt={bnr.title}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07060A] via-[#07060A]/45 to-transparent" />
                {(bnr.title || bnr.subtitle) && (
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
                    {bnr.title && (
                      <h2 className="text-lg sm:text-2xl font-extrabold text-gold-metallic leading-snug">
                        {bnr.title}
                      </h2>
                    )}
                    {bnr.subtitle && (
                      <p className="mt-1 max-w-xl text-xs sm:text-sm text-[#FFF6E8]/90 line-clamp-2">
                        {bnr.subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Dots */}
          {visibleBanners.length > 1 && (
            <div className="absolute bottom-3 left-4 flex items-center gap-1.5 z-10">
              {visibleBanners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBannerIndex(idx);
                  }}
                  aria-label={b.title || String(idx + 1)}
                  className={`h-2 rounded-full transition-all ${
                    idx === safeBannerIdx
                      ? 'w-6 bg-[#FF2D78] shadow-[0_0_10px_#FF4FA3]'
                      : 'w-2 bg-[#FFF6E8]/40 hover:bg-[#F0C14B]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderCategoriesSection = () => {
    if (visibleCategories.length === 0) return null;
    return (
      <section key="sec-categories" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-gold-metallic">
            {t('categories_title')}
          </h2>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#2F7BFF] hover:text-[#F0C14B] transition-colors"
          >
            <span>{t('see_all')}</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-6 sm:overflow-visible">
          {visibleCategories.map((cat) => (
            <Link
              key={cat.id}
              to={`/category/${cat.id}`}
              className="group flex flex-col items-center gap-2 shrink-0 w-[74px] sm:w-auto"
            >
              {/* Diamond / Clipped-Diamond Gold-Bordered Frame on Black */}
              <div className="relative h-16 w-16 sm:h-20 sm:w-20 p-[2px] diamond-frame bg-gradient-to-br from-[#FFF1B8] via-[#D4A017] to-[#8A6410] shadow-[0_6px_18px_rgba(0,0,0,0.85)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                <div className="h-full w-full diamond-frame bg-[#07060A] overflow-hidden flex items-center justify-center p-1.5">
                  <img
                    src={cat.imageUrl || BRAND_IDENTITY_IMAGE}
                    alt={cat.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-[#FFF6E8] text-center leading-tight line-clamp-2 group-hover:text-[#F0C14B] transition-colors">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>
    );
  };

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-3 pb-36 space-y-6">
      {/* Core ordered top sections: Banners Slider + Diamond Categories */}
      {orderedTopSections.map((sec) => {
        if (sec.id === 'banners') return renderBannersSection();
        if (sec.id === 'categories') return renderCategoriesSection();
        return null;
      })}

      {/* Unlimited Repeatable CMS Home Blocks */}
      {flowBlocks.map((block, blockIdx) => {
        const tone = getSectionToneClasses(block.bgTone);
        const blockProducts = resolveBlockProducts(block);
        const offscreenClass = blockIdx > 0 ? 'cv-auto' : '';

        if (block.type === 'full_banner') {
          return (
            <section
              key={block.id}
              className={`relative overflow-hidden rounded-3xl ${tone.wrapper} ${offscreenClass}`}
            >
              <div className="relative min-h-[168px] sm:min-h-[220px] flex flex-col justify-end p-5 sm:p-7">
                {block.imageUrl && (
                  <>
                    <img
                      src={block.imageUrl}
                      alt={block.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#07060A]/95 via-[#07060A]/55 to-transparent" />
                  </>
                )}
                <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1 max-w-xl">
                    {block.title && (
                      <h2 className="text-lg sm:text-2xl font-extrabold text-gold-metallic">
                        {block.title}
                      </h2>
                    )}
                    {block.subtitle && (
                      <p className="text-xs sm:text-sm text-[#FFF6E8]/90">{block.subtitle}</p>
                    )}
                  </div>
                  {block.buttonText && (
                    <button
                      type="button"
                      onClick={() => handleLinkNavigation(block.linkType, block.linkValue)}
                      className="min-h-[44px] rounded-2xl btn-gold-metallic px-5 py-2.5 text-xs sm:text-sm"
                    >
                      {block.buttonText}
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        }

        if (block.type === 'product_row') {
          return (
            <section
              key={block.id}
              className={`rounded-3xl p-4 sm:p-6 space-y-3.5 ${tone.wrapper} ${offscreenClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className={`text-base sm:text-lg font-extrabold ${tone.title}`}>
                    {block.title}
                  </h2>
                  {block.subtitle && <p className={`text-[11px] ${tone.sub}`}>{block.subtitle}</p>}
                </div>
                {block.buttonText && (
                  <button
                    type="button"
                    onClick={() => handleLinkNavigation(block.linkType, block.linkValue)}
                    className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${tone.link}`}
                  >
                    <span>{block.buttonText}</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory">
                {productsLoading && blockProducts.length === 0 ? (
                  [0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="w-[46%] sm:w-[220px] shrink-0 snap-start">
                      <ProductCardSkeleton />
                    </div>
                  ))
                ) : blockProducts.length === 0 ? (
                  <p className="w-full py-4 text-center text-xs font-bold text-[#CDB8A4]">
                    {t('empty_category')}
                  </p>
                ) : (
                  blockProducts.map((prd) => (
                    <div key={prd.id} className="w-[46%] sm:w-[220px] shrink-0 snap-start">
                      <ProductCard product={prd} />
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        }

        // product_grid (2 cols on mobile, 3-4 on desktop)
        return (
          <section
            key={block.id}
            className={`rounded-3xl p-4 sm:p-6 space-y-4 ${tone.wrapper} ${offscreenClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className={`text-base sm:text-lg font-extrabold ${tone.title}`}>
                  {block.title}
                </h2>
                {block.subtitle && <p className={`text-[11px] ${tone.sub}`}>{block.subtitle}</p>}
              </div>
              {block.buttonText && (
                <button
                  type="button"
                  onClick={() => handleLinkNavigation(block.linkType, block.linkValue)}
                  className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${tone.link}`}
                >
                  <span>{block.buttonText}</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
            </div>

            {productsLoading && blockProducts.length === 0 ? (
              <ProductGridSkeleton count={4} />
            ) : blockProducts.length === 0 ? (
              <p className="py-4 text-center text-xs font-bold text-[#CDB8A4]">
                {t('empty_category')}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
                {blockProducts.map((prd) => (
                  <ProductCard key={prd.id} product={prd} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {/* Sticky Bar Blocks pinned cleanly above BottomNav & elevated center orb */}
      {stickyBlocks.map((sticky) => (
        <div
          key={sticky.id}
          className="fixed bottom-[82px] left-0 right-0 z-30 px-3 pointer-events-none"
        >
          <button
            type="button"
            onClick={() => handleLinkNavigation(sticky.linkType, sticky.linkValue)}
            className="pointer-events-auto mx-auto flex max-w-xl w-full items-center justify-between gap-3 rounded-2xl border border-[#F0C14B]/70 bg-[#140C12]/95 backdrop-blur-md px-4 py-2 text-right shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF2D78]/20 border border-[#FF2D78]/60">
                <CmsIcon
                  name={sticky.icon || 'flame'}
                  className="h-3.5 w-3.5"
                  style={{ color: '#FF4FA3' }}
                />
              </span>
              <span className="text-xs font-bold text-[#FFF6E8] truncate">{sticky.title}</span>
            </span>
            <span className="flex items-center gap-2 shrink-0">
              {sticky.subtitle && (
                <span className="font-mono text-[11px] font-bold text-[#FF4FA3]">
                  {sticky.subtitle}
                </span>
              )}
              {sticky.buttonText && (
                <span className="rounded-xl btn-gold-metallic px-3 py-1 text-[11px]">
                  {sticky.buttonText}
                </span>
              )}
            </span>
          </button>
        </div>
      ))}
    </main>
  );
}
