import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Star, Ticket } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { computeProductDiscount, formatPrice } from '../utils/cmsLogic';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

const ProductCard = React.memo(function ProductCard({ product }) {
  const navigate = useNavigate();
  const { cms, t, favorites, toggleFavorite } = useStore();
  const vis = cms.cardVisibility;
  const currency = cms.general.currency || 'ج.م';

  const isFav = favorites.includes(product.id);
  const discountPct = computeProductDiscount(
    product.price,
    product.originalPrice,
    product.discountPercent
  );
  const primaryImage = product.images?.[0] || BRAND_IDENTITY_IMAGE;
  const showOld = vis.showOldPrice && Number(product.originalPrice) > Number(product.price);
  const showCoupon =
    vis.showCouponBox &&
    Boolean(product.couponCode) &&
    Number(product.couponPrice) > 0 &&
    Number(product.couponPrice) < Number(product.price);

  return (
    <article
      onClick={() => navigate(`/product/${product.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/product/${product.id}`);
        }
      }}
      className="group relative flex flex-col overflow-hidden rounded-2xl card-kings transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#F0C14B]/80 cursor-pointer"
    >
      {/* Product Image Zone */}
      {vis.showImage && (
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#07060A]">
          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#140C12]/80 to-transparent" />

          {/* Discount % Badge */}
          {vis.showDiscount && discountPct > 0 && (
            <span className="absolute top-2.5 right-2.5 rounded-xl bg-[#FF2D78] px-2 py-0.5 text-[10px] font-extrabold text-[#FFF6E8] tabular-nums shadow-[0_0_12px_rgba(255,79,163,0.65)]">
              -{discountPct}%
            </span>
          )}

          {/* Favorite Heart */}
          {vis.showFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(product.id);
              }}
              aria-label={t('favorites_title')}
              className={`absolute top-2 left-2 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-[transform,color,background-color,border-color] duration-150 active:scale-90 ${
                isFav
                  ? 'border-[#FF4FA3] bg-[#FF2D78]/25 text-[#FF2D78] shadow-[0_0_14px_rgba(255,45,120,0.55)]'
                  : 'border-[#D4A017]/35 bg-[#07060A]/75 text-[#CDB8A4] hover:text-[#FF4FA3]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-[#FF2D78]' : ''}`} />
            </button>
          )}
        </div>
      )}

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <div className="space-y-1.5">
          {/* Rating Row */}
          {vis.showRating && Number(product.rating) > 0 && (
            <div className="flex items-center gap-1 text-[11px] text-[#CDB8A4] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#F0C14B] text-[#F0C14B]" />
              <span className="font-bold text-[#FFF1B8]">{Number(product.rating).toFixed(1)}</span>
              {Number(product.reviewsCount) > 0 && (
                <span>({product.reviewsCount})</span>
              )}
            </div>
          )}

          {/* Product Name (Max 2 Lines) */}
          <h3 className="text-xs sm:text-sm font-bold text-[#FFF6E8] leading-snug line-clamp-2 min-h-[2.4em]">
            {product.name}
          </h3>
        </div>

        {/* Pricing + Optional Coupon Highlight Box */}
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-sm sm:text-base font-extrabold text-[#F0C14B] tabular-nums">
              {formatPrice(product.price, currency)}
            </span>
            {showOld && (
              <span className="text-[11px] text-[#CDB8A4]/75 line-through tabular-nums">
                {formatPrice(product.originalPrice, currency)}
              </span>
            )}
          </div>

          {showCoupon && (
            <div className="flex items-center justify-between gap-1 rounded-xl border border-[#FF2D78]/55 bg-[#07060A]/85 px-2.5 py-1.5 text-[10px] shadow-[0_0_12px_rgba(255,45,120,0.18)]">
              <div className="flex items-center gap-1 min-w-0">
                <Ticket className="h-3 w-3 text-[#FF4FA3] shrink-0" />
                <span className="font-extrabold text-[#FFF1B8] tabular-nums truncate">
                  {formatPrice(product.couponPrice, currency)}
                </span>
              </div>
              <span className="font-mono font-bold text-[#FF4FA3] shrink-0">
                {product.couponCode}
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});

export default ProductCard;
