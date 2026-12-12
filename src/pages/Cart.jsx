import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Image as ImageIcon,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Ticket,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import {
  calculateOrderPaymentBreakdown,
  formatPrice,
  readImageFileAsDataUrl,
} from '../utils/cmsLogic';

export default function Cart() {
  const {
    cms,
    t,
    resolvedCartItems,
    cartSummary,
    appliedCoupon,
    setAppliedCoupon,
    updateCartQty,
    removeFromCart,
    clearCart,
    profile,
    placeOrder,
  } = useStore();

  const currency = cms.general.currency || 'ج.م';
  const walletNumber = cms.general.vodafoneCashNumber || cms.general.supportPhone || '01099887766';
  const walletHolder = cms.general.walletHolderName || cms.general.storeName || 'KINGS LUX STORE';

  const [couponInput, setCouponInput] = useState(appliedCoupon || '');
  const [couponNotice, setCouponNotice] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState('details'); // 'details' | 'payment_proof'

  // Step 1 fields (delivery + product payment choice ONLY)
  const [customerName, setCustomerName] = useState(profile.name || '');
  const [customerPhone, setCustomerPhone] = useState(profile.phone || '');
  const [customerCity, setCustomerCity] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [productPaymentMethod, setProductPaymentMethod] = useState('');
  const [formError, setFormError] = useState('');

  // Step 2 fields (revealed ONLY after clicking "تأكيد الطلب")
  const [transferSenderPhone, setTransferSenderPhone] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [shippingProofImage, setShippingProofImage] = useState('');
  const [productsProofImage, setProductsProofImage] = useState('');
  const [proofError, setProofError] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const [placedOrder, setPlacedOrder] = useState(null);

  const breakdown = calculateOrderPaymentBreakdown(
    cartSummary.subtotal,
    cartSummary.discountAmount,
    cartSummary.shippingFee,
    productPaymentMethod === 'vodafone_cash' ? 'vodafone_cash' : 'cod'
  );

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const cleaned = couponInput.trim().toUpperCase();
    setAppliedCoupon(cleaned);
    if (!cleaned) {
      setCouponNotice('');
      return;
    }
    setCouponNotice('checked');
  };

  const handleConfirmOrderStep = (e) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !customerCity.trim() ||
      !customerAddress.trim()
    ) {
      setFormError(t('required_fields_error'));
      return;
    }
    if (productPaymentMethod !== 'cod' && productPaymentMethod !== 'vodafone_cash') {
      setFormError(
        t('payment_method_required_error') || 'يرجى اختيار طريقة دفع ثمن المنتجات قبل تأكيد الطلب'
      );
      return;
    }
    setFormError('');
    setProofError('');
    setCheckoutStep('payment_proof');
  };

  const handleUploadProofFile = async (e, target) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setProofError('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (target === 'products') {
        setProductsProofImage(dataUrl);
      } else {
        setShippingProofImage(dataUrl);
      }
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleCopyWallet = () => {
    try {
      navigator.clipboard?.writeText(walletNumber)?.catch(() => {});
    } catch {
      // ignore clipboard errors
    }
    setCopiedWallet(true);
    window.setTimeout(() => setCopiedWallet(false), 1800);
  };

  const handleSubmitTransferProof = (e) => {
    e.preventDefault();
    if (!shippingProofImage) {
      setProofError(
        t('shipping_proof_required_error') ||
          'يرجى رفع صورة إثبات تحويل رسوم التوصيل لتسجيل الطلب'
      );
      return;
    }
    setProofError('');
    const order = placeOrder({
      name: customerName.trim(),
      phone: customerPhone.trim(),
      city: customerCity.trim(),
      address: customerAddress.trim(),
      productPaymentMethod,
      transferSenderPhone: transferSenderPhone.trim() || customerPhone.trim(),
      transferReference: transferReference.trim(),
      shippingProofImage,
      productsProofImage: productPaymentMethod === 'vodafone_cash' ? productsProofImage : '',
    });
    if (order) {
      setPlacedOrder(order);
      setCheckoutOpen(false);
      setCheckoutStep('details');
      setShippingProofImage('');
      setProductsProofImage('');
      setTransferSenderPhone('');
      setTransferReference('');
    }
  };

  if (placedOrder) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28">
        <div className="rounded-3xl card-kings p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#F0C14B] bg-[#F0C14B]/15 text-[#F0C14B]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="text-xl font-extrabold text-gold-metallic">
            {t('order_success_title')}
          </h1>
          <span className="inline-block rounded-full border border-[#FF4FA3]/55 bg-[#FF2D78]/15 px-3.5 py-1 text-xs font-extrabold text-[#FFF1B8]">
            {placedOrder.status}
          </span>
          <p className="text-xs sm:text-sm text-[#CDB8A4]">
            تم استلام إثبات تحويل رسوم التوصيل، وبعد مراجعة الإدارة سيتم تأكيد الطلب وتجهيزه للتوصيل.
          </p>

          <div className="rounded-2xl border border-[#D4A017]/35 bg-[#07060A]/80 p-4 space-y-2.5 text-xs text-right">
            <div className="flex items-center justify-between">
              <span className="text-[#CDB8A4]">{t('order_number_label')}</span>
              <span className="font-mono font-extrabold text-[#F0C14B]">{placedOrder.id}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#CDB8A4]">رسوم التوصيل (مرفق إثباتها)</span>
              <span className="font-extrabold text-[#FFF1B8] tabular-nums">
                {formatPrice(placedOrder.shippingFee, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#CDB8A4]">
                ثمن المنتجات (
                {placedOrder.productPaymentMethod === 'cod'
                  ? 'الدفع عند الاستلام للمندوب'
                  : 'فودافون كاش عبر المحفظة'}
                )
              </span>
              <span className="font-extrabold text-[#F0C14B] tabular-nums">
                {formatPrice(placedOrder.productsAmount, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#D4A017]/20 pt-2">
              <span className="text-[#FFF6E8] font-bold">{t('total_label')}</span>
              <span className="font-extrabold text-gold-metallic tabular-nums">
                {formatPrice(placedOrder.total, currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              to="/orders"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-2xl btn-gold-metallic px-4 text-xs"
            >
              {t('view_orders_btn')}
            </Link>
            <Link
              to="/"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-2xl border border-[#D4A017]/40 bg-[#07060A] px-4 text-xs font-bold text-[#FFF6E8]"
            >
              {t('back_home')}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (resolvedCartItems.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-8 pb-28 text-center">
        <div className="rounded-3xl card-kings p-8 sm:p-10 space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#07060A] text-[#F0C14B]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-gold-metallic">
            {t('empty_cart')}
          </h1>
          <p className="text-xs text-[#CDB8A4]">{t('empty_cart_sub')}</p>
          <Link
            to="/categories"
            className="inline-flex min-h-[44px] items-center justify-center rounded-2xl btn-gold-metallic px-6 text-xs"
          >
            {t('browse_store')}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-3 sm:px-6 pt-4 pb-28 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-extrabold text-gold-metallic">{t('cart_title')}</h1>
          <span className="rounded-full bg-[#FF1744] px-2 py-0.5 text-[11px] font-extrabold text-[#FFF6E8] tabular-nums">
            {cartSummary.itemCount}
          </span>
        </div>

        <button
          type="button"
          onClick={clearCart}
          className="text-xs font-bold text-[#FF1744] hover:underline"
        >
          {t('clear_cart_btn')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Cart Items */}
        <section className="lg:col-span-7 space-y-3">
          {resolvedCartItems.map((entry) => {
            const { product, optionKey, selectedOptions, quantity } = entry;
            const thumb = product.images?.[0] || BRAND_IDENTITY_IMAGE;
            const optValues = Object.entries(selectedOptions || {});

            return (
              <div
                key={`${product.id}-${optionKey}`}
                className="flex gap-3 rounded-2xl card-kings p-3 sm:p-4"
              >
                <Link to={`/product/${product.id}`} className="shrink-0">
                  <img
                    src={thumb}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="h-22 w-22 rounded-xl object-cover bg-[#07060A] border border-[#D4A017]/25"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${product.id}`}
                      className="text-xs sm:text-sm font-bold text-[#FFF6E8] hover:text-[#F0C14B] line-clamp-2"
                    >
                      {product.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id, optionKey)}
                      aria-label={t('remove_item')}
                      className="text-[#FF1744] hover:opacity-80 p-1 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {optValues.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {optValues.map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-lg bg-[#07060A] border border-[#D4A017]/25 px-2 py-0.5 text-[10px] text-[#CDB8A4]"
                        >
                          {k}: {v}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-sm font-extrabold text-[#F0C14B] tabular-nums">
                      {formatPrice(product.price * quantity, currency)}
                    </span>

                    <div className="flex items-center rounded-xl border border-[#D4A017]/35 bg-[#07060A]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, optionKey, quantity - 1)}
                        aria-label="-"
                        className="flex h-8 w-8 items-center justify-center text-[#CDB8A4] hover:text-[#F0C14B]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.8rem] text-center text-xs font-extrabold text-[#FFF6E8] tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={quantity >= Math.max(1, Number(product.stock || 99))}
                        onClick={() => updateCartQty(product.id, optionKey, quantity + 1)}
                        aria-label="+"
                        className="flex h-8 w-8 items-center justify-center text-[#CDB8A4] hover:text-[#F0C14B] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Coupon + Summary + Two-Step Checkout */}
        <aside className="lg:col-span-5 space-y-4">
          {/* Coupon Box */}
          <form onSubmit={handleApplyCoupon} className="rounded-2xl card-kings p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 text-[#FF4FA3]" />
              <span className="text-xs font-bold text-[#FFF6E8]">{t('coupon_box_label')}</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={t('coupon_placeholder')}
                className="flex-1 min-w-0 rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#FF2D78] focus:outline-none font-mono uppercase"
              />
              <button
                type="submit"
                className="rounded-xl btn-gold-metallic px-4 py-2 text-xs shrink-0"
              >
                {t('apply_coupon_btn')}
              </button>
            </div>
            {couponNotice && appliedCoupon && (
              <p
                className={`text-[11px] font-bold ${
                  cartSummary.appliedCouponValid ? 'text-[#F0C14B]' : 'text-[#FF1744]'
                }`}
              >
                {cartSummary.appliedCouponValid ? t('coupon_applied') : t('coupon_invalid')}
              </p>
            )}
          </form>

          {/* Price Summary */}
          <div className="rounded-3xl card-kings p-4 sm:p-5 space-y-3">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[#CDB8A4]">
                <span>{t('subtotal_label')}</span>
                <span className="font-bold text-[#FFF6E8] tabular-nums">
                  {formatPrice(cartSummary.subtotal, currency)}
                </span>
              </div>

              {cartSummary.discountAmount > 0 && (
                <div className="flex items-center justify-between text-[#FF4FA3]">
                  <span>
                    {t('discount_label')} ({cartSummary.appliedCode})
                  </span>
                  <span className="font-bold tabular-nums">
                    -{formatPrice(cartSummary.discountAmount, currency)}
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between gap-2 text-[#CDB8A4]">
                <div>
                  <span className="block">{t('shipping_label')}</span>
                  {cms.general.shippingText && (
                    <span className="text-[10px] text-[#CDB8A4]/75">
                      {cms.general.shippingText}
                    </span>
                  )}
                </div>
                <span className="font-bold text-[#F0C14B] tabular-nums shrink-0">
                  {cartSummary.shippingFee > 0
                    ? formatPrice(cartSummary.shippingFee, currency)
                    : t('free_label')}
                </span>
              </div>
            </div>

            <div className="border-t border-[#FF2D78]/30 pt-3 flex items-center justify-between">
              <span className="text-sm font-extrabold text-[#FFF6E8]">{t('total_label')}</span>
              <span className="text-lg font-extrabold text-gold-metallic tabular-nums">
                {formatPrice(cartSummary.total, currency)}
              </span>
            </div>

            {!checkoutOpen && (
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(true);
                  setCheckoutStep('details');
                }}
                className="w-full min-h-[46px] rounded-2xl btn-gold-metallic text-sm"
              >
                {t('checkout_btn')}
              </button>
            )}
          </div>

          {/* Step 1: Delivery Details + Product Payment Choice (NO wallet or delivery fee prompt shown yet) */}
          {checkoutOpen && checkoutStep === 'details' && (
            <form
              onSubmit={handleConfirmOrderStep}
              className="rounded-3xl card-kings p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-gold-metallic">
                  {t('checkout_title')}
                </h2>
                <span className="text-[11px] font-bold text-[#CDB8A4]">الخطوة ١ من ٢</span>
              </div>

              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t('customer_name_label')}
                className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={t('customer_phone_label')}
                className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
              />
              <input
                type="text"
                value={customerCity}
                onChange={(e) => setCustomerCity(e.target.value)}
                placeholder={t('customer_city_label')}
                className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
              />
              <textarea
                rows={2}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder={t('customer_address_label')}
                className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
              />

              {/* Product Payment Method Choice */}
              <div className="space-y-2 pt-1 border-t border-[#D4A017]/20">
                <span className="block text-xs font-extrabold text-[#FFF1B8]">
                  طريقة دفع ثمن المنتجات
                </span>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProductPaymentMethod('cod');
                      setFormError('');
                    }}
                    aria-pressed={productPaymentMethod === 'cod'}
                    className={`flex items-start gap-3 rounded-2xl border p-3 text-right transition-all ${
                      productPaymentMethod === 'cod'
                        ? 'border-[#F0C14B] bg-[#1C1018] shadow-[0_0_16px_rgba(240,193,75,0.2)]'
                        : 'border-[#D4A017]/25 bg-[#07060A] hover:border-[#D4A017]/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        productPaymentMethod === 'cod'
                          ? 'bg-[#F0C14B] text-[#07060A]'
                          : 'bg-[#140C12] text-[#F0C14B]'
                      }`}
                    >
                      <Banknote className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-extrabold text-[#FFF6E8]">
                        الدفع عند الاستلام
                      </span>
                      <span className="block text-[11px] text-[#CDB8A4] mt-0.5">
                        يتم دفع ثمن المنتجات للمندوب وقت استلام الطلب
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProductPaymentMethod('vodafone_cash');
                      setFormError('');
                    }}
                    aria-pressed={productPaymentMethod === 'vodafone_cash'}
                    className={`flex items-start gap-3 rounded-2xl border p-3 text-right transition-all ${
                      productPaymentMethod === 'vodafone_cash'
                        ? 'border-[#FF2D78] bg-[#1C1018] shadow-[0_0_16px_rgba(255,45,120,0.22)]'
                        : 'border-[#D4A017]/25 bg-[#07060A] hover:border-[#D4A017]/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        productPaymentMethod === 'vodafone_cash'
                          ? 'bg-[#FF2D78] text-[#FFF6E8]'
                          : 'bg-[#140C12] text-[#FF4FA3]'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-extrabold text-[#FFF6E8]">
                        فودافون كاش
                      </span>
                      <span className="block text-[11px] text-[#CDB8A4] mt-0.5">
                        يتم دفع ثمن المنتجات عبر محفظة فودافون كاش
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {formError && <p className="text-xs font-bold text-[#FF1744]">{formError}</p>}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-2xl btn-gold-metallic text-xs"
                >
                  {t('confirm_order_btn')}
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="min-h-[44px] rounded-2xl border border-[#D4A017]/35 bg-[#07060A] px-4 text-xs font-bold text-[#CDB8A4]"
                >
                  {t('cancel_btn')}
                </button>
              </div>
            </form>
          )}

          {/* Step 2: Revealed ONLY after selecting product payment method AND clicking "تأكيد الطلب" */}
          {checkoutOpen && checkoutStep === 'payment_proof' && (
            <form
              onSubmit={handleSubmitTransferProof}
              className="rounded-3xl card-kings p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-gold-metallic">
                  دفع رسوم التوصيل ورفع الإثبات
                </h2>
                <span className="text-[11px] font-bold text-[#FF4FA3]">الخطوة ٢ من ٢</span>
              </div>

              {/* Separated Required Amounts Summary */}
              <div className="space-y-2.5">
                <div className="rounded-2xl border border-[#FF2D78]/50 bg-[#07060A] p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#FF4FA3]">
                      رسوم التوصيل المطلوبة الآن
                    </span>
                    <span className="text-sm font-extrabold text-[#FFF1B8] tabular-nums">
                      {formatPrice(breakdown.shippingFee, currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#CDB8A4]">
                    يرجى تحويل رسوم التوصيل على رقم المحفظة أدناه ورفع إثبات التحويل لتسجيل الطلب.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#D4A017]/40 bg-[#07060A] p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#F0C14B]">
                      ثمن المنتجات (منفصل عن رسوم التوصيل)
                    </span>
                    <span className="text-sm font-extrabold text-[#FFF6E8] tabular-nums">
                      {formatPrice(breakdown.productsAmount, currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#CDB8A4] leading-relaxed">
                    {productPaymentMethod === 'cod'
                      ? `اختيارك: الدفع عند الاستلام — يُدفع مبلغ ${formatPrice(
                          breakdown.productsAmount,
                          currency
                        )} للمندوب وقت الاستلام.`
                      : `اختيارك: فودافون كاش — يُدفع ثمن المنتجات (${formatPrice(
                          breakdown.productsAmount,
                          currency
                        )}) عن طريق المحفظة بشكل منفصل عن رسوم التوصيل (${formatPrice(
                          breakdown.shippingFee,
                          currency
                        )}).`}
                  </p>
                </div>
              </div>

              {/* Wallet Details (Shown ONLY in Step 2) */}
              <div className="rounded-2xl border border-[#F0C14B]/45 bg-[#1C1018] p-3.5 space-y-2">
                <span className="block text-[11px] font-bold text-[#CDB8A4]">
                  بيانات محفظة فودافون كاش
                </span>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block font-mono text-base font-extrabold text-gold-metallic" dir="ltr">
                      {walletNumber}
                    </span>
                    {walletHolder && (
                      <span className="block text-[11px] text-[#CDB8A4]">{walletHolder}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyWallet}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#F0C14B]/50 bg-[#07060A] px-3 text-[11px] font-bold text-[#F0C14B]"
                  >
                    {copiedWallet ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedWallet ? 'تم النسخ' : 'نسخ الرقم'}</span>
                  </button>
                </div>
              </div>

              {/* Sender Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={transferSenderPhone}
                  onChange={(e) => setTransferSenderPhone(e.target.value)}
                  placeholder="الرقم المحوّل منه (اختياري)"
                  className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
                />
                <input
                  type="text"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="رقم مرجع العملية (اختياري)"
                  className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/60 focus:border-[#F0C14B] focus:outline-none"
                />
              </div>

              {/* Shipping Transfer Proof Upload (Required) */}
              <div className="space-y-2 rounded-2xl border border-[#D4A017]/30 bg-[#07060A] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#FFF6E8]">
                    صورة إثبات تحويل رسوم التوصيل *
                  </span>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-[11px] whitespace-nowrap shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingProof ? 'جاري التحميل...' : 'رفع الإيصال'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadProofFile(e, 'shipping')}
                      className="hidden"
                    />
                  </label>
                </div>

                {shippingProofImage ? (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={shippingProofImage}
                      alt="إثبات تحويل رسوم التوصيل"
                      className="h-20 w-20 rounded-xl border border-[#F0C14B]/50 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setShippingProofImage('')}
                      className="text-[11px] font-bold text-[#FF1744] hover:underline"
                    >
                      حذف الصورة
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-[#CDB8A4]">
                    <ImageIcon className="h-4 w-4 text-[#D4A017]" />
                    <span>أرفق لقطة شاشة لإيصال تحويل {formatPrice(breakdown.shippingFee, currency)}</span>
                  </div>
                )}
              </div>

              {/* Optional Separate Product Payment Proof when Vodafone Cash is chosen */}
              {productPaymentMethod === 'vodafone_cash' && (
                <div className="space-y-2 rounded-2xl border border-[#FF2D78]/35 bg-[#07060A] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#FFF1B8]">
                      إثبات تحويل ثمن المنتجات ({formatPrice(breakdown.productsAmount, currency)}) — اختياري
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#FF2D78]/50 bg-[#1C1018] px-3 py-1.5 text-[11px] font-bold text-[#FF4FA3] whitespace-nowrap shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      <span>رفع إيصال المنتجات</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadProofFile(e, 'products')}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {productsProofImage && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={productsProofImage}
                        alt="إثبات تحويل ثمن المنتجات"
                        className="h-20 w-20 rounded-xl border border-[#FF2D78]/50 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setProductsProofImage('')}
                        className="text-[11px] font-bold text-[#FF1744] hover:underline"
                      >
                        حذف الصورة
                      </button>
                    </div>
                  )}
                </div>
              )}

              {proofError && <p className="text-xs font-bold text-[#FF1744]">{proofError}</p>}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={uploadingProof}
                  className="flex-1 min-h-[44px] rounded-2xl btn-gold-metallic text-xs disabled:opacity-50"
                >
                  إرسال إثبات التحويل وتسجيل الطلب
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutStep('details')}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border border-[#D4A017]/35 bg-[#07060A] px-3.5 text-xs font-bold text-[#CDB8A4]"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>السابق</span>
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}

