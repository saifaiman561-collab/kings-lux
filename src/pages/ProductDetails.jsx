import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Maximize2,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Ticket,
} from 'lucide-react';
import ProductImageLightbox from '../components/ProductImageLightbox';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import { computeProductDiscount, formatPrice } from '../utils/cmsLogic';

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cms, t, favorites, toggleFavorite, addToCart, productsLoading } = useStore();
  const currency = cms.general.currency || 'ج.م';

  const product = useMemo(
    () => (cms.products || []).find((p) => p.id === id && p.visible),
    [cms.products, id]
  );

  const images = useMemo(() => {
    const list = (product?.images || []).filter(Boolean);
    return list.length > 0 ? list : [BRAND_IDENTITY_IMAGE];
  }, [product]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setQuantity(1);
    setAddedFeedback(false);
    if (product?.options?.length) {
      const defaults = {};
      product.options.forEach((opt) => {
        if (opt.name && opt.values?.length) {
          defaults[opt.name] = opt.values[0];
        }
      });
      setSelectedOptions(defaults);
    } else {
      setSelectedOptions({});
    }
  }, [product?.id]);

  if (!product && productsLoading) {
    return (
      <main className="mx-auto max-w-5xl px-3 sm:px-6 pt-4 pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 h-[340px] rounded-3xl kings-shimmer" />
          <div className="lg:col-span-6 rounded-3xl card-kings p-6 space-y-4">
            <div className="h-6 w-3/4 rounded-xl kings-shimmer" />
            <div className="h-8 w-1/3 rounded-xl kings-shimmer" />
            <div className="h-24 w-full rounded-2xl kings-shimmer" />
            <div className="h-12 w-full rounded-2xl kings-shimmer" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center pb-28">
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

  const category = (cms.categories || []).find((c) => c.id === product.categoryId);
  const isFav = favorites.includes(product.id);
  const availableStock = Math.max(0, Math.floor(Number(product.stock ?? 0)));
  const isOutOfStock = availableStock <= 0;
  const maxQty = Math.max(1, availableStock);
  const safeImgIdx = activeIndex % images.length;
  const currentImg = images[safeImgIdx] || BRAND_IDENTITY_IMAGE;

  const discountPct = computeProductDiscount(
    product.price,
    product.originalPrice,
    product.discountPercent
  );
  const showOldPrice = Number(product.originalPrice) > Number(product.price);
  const hasCoupon =
    Boolean(product.couponCode) &&
    Number(product.couponPrice) > 0 &&
    Number(product.couponPrice) < Number(product.price);

  const handleCopyCoupon = () => {
    if (!product.couponCode) return;
    navigator.clipboard?.writeText(product.couponCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleAdd = () => {
    if (isOutOfStock) return;
    addToCart(product, selectedOptions, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2600);
  };

  return (
    <main className="mx-auto max-w-5xl px-3 sm:px-6 pt-3 pb-28 space-y-5">
      {/* Top Action Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back_home')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4A017]/45 bg-[#140C12] text-[#F0C14B] active:scale-95"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        {category && (
          <Link
            to={`/category/${category.id}`}
            className="text-xs font-bold text-[#2F7BFF] hover:text-[#F0C14B] truncate"
          >
            {category.name}
          </Link>
        )}

        <button
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={t('favorites_title')}
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all active:scale-90 ${
            isFav
              ? 'border-[#FF4FA3] bg-[#FF2D78]/20 text-[#FF2D78] shadow-[0_0_14px_rgba(255,45,120,0.45)]'
              : 'border-[#D4A017]/40 bg-[#140C12] text-[#CDB8A4]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? 'fill-[#FF2D78]' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Multi-Image Carousel Gallery */}
        <section className="lg:col-span-6 space-y-3">
          <div className="relative flex min-h-[260px] sm:min-h-[340px] max-h-[65vh] w-full items-center justify-center overflow-hidden rounded-3xl card-kings bg-[#07060A] p-2 sm:p-3">
            <img
              src={currentImg}
              alt={product.name}
              referrerPolicy="no-referrer"
              onClick={() => setLightboxOpen(true)}
              className="max-h-[58vh] w-auto max-w-full rounded-2xl object-contain cursor-zoom-in select-none"
            />

            {discountPct > 0 && (
              <span className="absolute top-3 right-3 rounded-xl bg-[#FF2D78] px-2.5 py-1 text-xs font-extrabold text-[#FFF6E8] tabular-nums shadow-[0_0_12px_rgba(255,79,163,0.6)]">
                -{discountPct}%
              </span>
            )}

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="تكبير الصورة"
              className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A017]/45 bg-[#07060A]/85 text-[#F0C14B]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {images.length > 1 && (
              <span className="absolute bottom-3 right-3 rounded-xl border border-[#D4A017]/35 bg-[#07060A]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#FFF1B8] tabular-nums">
                {safeImgIdx + 1} / {images.length}
              </span>
            )}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev - 1 + images.length) % images.length)}
                  aria-label="الصورة السابقة"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A017]/45 bg-[#07060A]/85 text-[#F0C14B]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                  aria-label="الصورة التالية"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A017]/45 bg-[#07060A]/85 text-[#F0C14B]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </>
            )}

            {images.length > 1 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={String(idx + 1)}
                    className={`h-2 rounded-full transition-all ${
                      idx === safeImgIdx ? 'w-5 bg-[#FF2D78]' : 'w-2 bg-[#FFF6E8]/40'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {images.map((url, idx) => (
              <button
                key={`${idx}-${url.slice(-24)}-${url.length}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`عرض صورة ${idx + 1}`}
                className={`h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-2xl border-2 bg-[#07060A] p-1 transition-all ${
                  idx === safeImgIdx
                    ? 'border-[#F0C14B] shadow-[0_0_12px_rgba(240,193,75,0.3)]'
                    : 'border-[#D4A017]/25 opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={url}
                  alt={`${product.name} - ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-xl object-contain"
                />
              </button>
            ))}
          </div>
        </section>

        {/* Product Info, Options, Pricing & Cart CTA */}
        <section className="lg:col-span-6 rounded-3xl card-kings p-4 sm:p-6 space-y-4">
          {/* Rating + Stock */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {Number(product.rating) > 0 && (
              <div className="inline-flex items-center gap-1.5 text-[#CDB8A4] tabular-nums">
                <Star className="h-4 w-4 fill-[#F0C14B] text-[#F0C14B]" />
                <span className="font-extrabold text-[#FFF1B8]">
                  {Number(product.rating).toFixed(1)}
                </span>
                {Number(product.reviewsCount) > 0 && (
                  <span>
                    ({product.reviewsCount} {t('reviews_count_label')})
                  </span>
                )}
              </div>
            )}

            <span
              className={`font-bold tabular-nums ${
                isOutOfStock ? 'text-[#FF1744]' : 'text-[#F0C14B]'
              }`}
            >
              {isOutOfStock
                ? t('out_of_stock')
                : `${t('in_stock_prefix')} (${availableStock})`}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-gold-metallic leading-snug">
            {product.name}
          </h1>

          {/* Price Block */}
          <div className="flex flex-wrap items-baseline gap-3 border-y border-[#FF2D78]/25 py-3">
            <span className="text-2xl font-extrabold text-[#F0C14B] tabular-nums">
              {formatPrice(product.price, currency)}
            </span>
            {showOldPrice && (
              <span className="text-sm text-[#CDB8A4]/75 line-through tabular-nums">
                {formatPrice(product.originalPrice, currency)}
              </span>
            )}
            {discountPct > 0 && (
              <span className="rounded-xl bg-[#FF2D78]/20 border border-[#FF2D78]/60 px-2.5 py-0.5 text-xs font-extrabold text-[#FF4FA3] tabular-nums">
                -{discountPct}%
              </span>
            )}
          </div>

          {/* Coupon Highlight Box */}
          {hasCoupon && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FF2D78]/60 bg-[#07060A]/85 px-3.5 py-2.5 shadow-[0_0_16px_rgba(255,45,120,0.2)]">
              <div className="flex items-center gap-2 min-w-0">
                <Ticket className="h-4 w-4 text-[#FF4FA3] shrink-0" />
                <div className="text-xs">
                  <span className="text-[#CDB8A4]">{t('coupon_box_label')}: </span>
                  <span className="font-extrabold text-[#FFF1B8] tabular-nums">
                    {formatPrice(product.couponPrice, currency)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyCoupon}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF4FA3]/55 bg-[#FF2D78]/20 px-3 py-1.5 text-[11px] font-bold text-[#FFF6E8] shrink-0 active:scale-95"
              >
                <span className="font-mono">{product.couponCode}</span>
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#F0C14B]" />
                    <span className="text-[#FFF1B8]">{t('copied_code')}</span>
                  </>
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#FF4FA3]" />
                )}
              </button>
            </div>
          )}

          {/* Admin-defined Options (Colors / Sizes / etc.) */}
          {Array.isArray(product.options) &&
            product.options.map((opt) => (
              <div key={opt.name} className="space-y-2">
                <span className="block text-xs font-bold text-[#FFF6E8]">
                  {opt.name}:{' '}
                  <span className="text-[#F0C14B]">{selectedOptions[opt.name] || ''}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {(opt.values || []).map((val) => {
                    const active = selectedOptions[opt.name] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setSelectedOptions((prev) => ({ ...prev, [opt.name]: val }))
                        }
                        className={`min-h-[38px] rounded-2xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                          active
                            ? 'border border-[#FF2D78] bg-[#FF2D78]/20 text-[#FFF6E8] shadow-[0_0_12px_rgba(255,45,120,0.35)]'
                            : 'border border-[#D4A017]/30 bg-[#07060A] text-[#CDB8A4] hover:border-[#F0C14B]'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

          {/* Quantity + Add to Cart CTA */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex items-center rounded-2xl border border-[#D4A017]/40 bg-[#07060A]">
              <button
                type="button"
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label={`${t('quantity_label')} -`}
                className="flex h-11 w-10 items-center justify-center text-[#CDB8A4] hover:text-[#F0C14B] disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[2.2rem] text-center text-sm font-extrabold text-[#FFF6E8] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock || quantity >= maxQty}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                aria-label={`${t('quantity_label')} +`}
                className="flex h-11 w-10 items-center justify-center text-[#CDB8A4] hover:text-[#F0C14B] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAdd}
              className={`flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold transition-all active:scale-95 ${
                isOutOfStock
                  ? 'bg-[#1C1018] text-[#CDB8A4]/50 border border-[#D4A017]/20 cursor-not-allowed'
                  : addedFeedback
                  ? 'bg-[#FF2D78] text-[#FFF6E8] shadow-[0_0_18px_rgba(255,45,120,0.55)]'
                  : 'btn-gold-metallic'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>{t('added_to_cart')}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  <span>{isOutOfStock ? t('out_of_stock') : t('add_to_cart')}</span>
                </>
              )}
            </button>
          </div>

          {addedFeedback && (
            <div className="flex items-center justify-between rounded-2xl border border-[#F0C14B]/40 bg-[#07060A]/80 px-4 py-2.5 text-xs">
              <span className="font-bold text-[#FFF1B8]">{t('added_to_cart')}</span>
              <Link to="/cart" className="font-extrabold text-[#2F7BFF] hover:text-[#F0C14B]">
                {t('go_to_cart')}
              </Link>
            </div>
          )}

          {/* Description */}
          {product.description && (
            <div className="space-y-1.5 border-t border-[#D4A017]/20 pt-3">
              <h2 className="text-xs font-extrabold text-[#F0C14B]">{t('description_label')}</h2>
              <p className="text-xs sm:text-sm text-[#CDB8A4] leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {/* Shipping Info from Admin Settings */}
          {cms.general.shippingText && (
            <div className="rounded-2xl border border-[#D4A017]/25 bg-[#07060A]/65 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-[#CDB8A4]">{cms.general.shippingText}</span>
              <span className="font-bold text-[#F0C14B] tabular-nums">
                {Number(cms.general.shippingFee) > 0
                  ? formatPrice(cms.general.shippingFee, currency)
                  : t('free_label')}
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Lightbox Image Modal */}
      {lightboxOpen && (
        <ProductImageLightbox
          images={images}
          activeIndex={safeImgIdx}
          onChangeIndex={setActiveIndex}
          productName={product.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </main>
  );
}
