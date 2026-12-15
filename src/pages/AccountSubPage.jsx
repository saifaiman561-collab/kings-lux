import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Plus, Star, Trash2, Upload, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import { formatPrice, readImageFileAsDataUrl } from '../utils/cmsLogic';

export default function AccountSubPage({ fixedSub = '' }) {
  const { sub } = useParams();
  const sectionKey = fixedSub || sub || 'orders';
  const navigate = useNavigate();
  const { cms, t, orders, resubmitOrderProof, accountExtras, setAccountExtras } = useStore();
  const currency = cms.general.currency || 'ج.م';

  const [itemTextA, setItemTextA] = useState('');
  const [itemTextB, setItemTextB] = useState('');
  const [ratingVal, setRatingVal] = useState(5);
  const [selectedProdId, setSelectedProdId] = useState('');
  const [proofUploadError, setProofUploadError] = useState('');

  const productsList = useMemo(() => cms.products || [], [cms.products]);
  const effectiveSelectedProdId =
    selectedProdId && productsList.some((p) => p.id === selectedProdId)
      ? selectedProdId
      : productsList[0]?.id || '';

  const pageTitle = useMemo(() => {
    if (sectionKey === 'orders') return t('orders_page_title');
    for (const grp of cms.accountGroups || []) {
      const match = (grp.rows || []).find(
        (r) => r.actionValue === `/account/${sectionKey}`
      );
      if (match) return match.title;
    }
    return t('orders_page_title');
  }, [cms.accountGroups, sectionKey, t]);

  const handleAddReturn = (e) => {
    e.preventDefault();
    if (!itemTextA.trim()) return;
    setAccountExtras((prev) => ({
      ...prev,
      returns: [
        {
          id: `ret-${Date.now()}`,
          orderRef: itemTextA.trim(),
          reason: itemTextB.trim(),
          date: new Date().toLocaleDateString('ar-EG'),
        },
        ...(prev.returns || []),
      ],
    }));
    setItemTextA('');
    setItemTextB('');
  };

  const handleAddReview = (e) => {
    e.preventDefault();
    if (!itemTextA.trim()) return;
    const prod = productsList.find((p) => p.id === effectiveSelectedProdId);
    if (!prod) return;
    setAccountExtras((prev) => ({
      ...prev,
      reviews: [
        {
          id: `rev-${Date.now()}`,
          productName: prod?.name || '',
          rating: ratingVal,
          comment: itemTextA.trim(),
          date: new Date().toLocaleDateString('ar-EG'),
        },
        ...(prev.reviews || []),
      ],
    }));
    setItemTextA('');
  };

  const handleAddCard = (e) => {
    e.preventDefault();
    if (!itemTextA.trim()) return;
    const digits = itemTextA.replace(/\D/g, '').slice(-4) || itemTextA.trim().slice(-4);
    setAccountExtras((prev) => ({
      ...prev,
      cards: [
        {
          id: `crd-${Date.now()}`,
          label: itemTextB.trim() || digits,
          last4: digits,
        },
        ...(prev.cards || []),
      ],
    }));
    setItemTextA('');
    setItemTextB('');
  };

  const handleAddAddress = (e) => {
    e.preventDefault();
    if (!itemTextA.trim()) return;
    setAccountExtras((prev) => ({
      ...prev,
      addresses: [
        {
          id: `adr-${Date.now()}`,
          city: itemTextA.trim(),
          details: itemTextB.trim(),
        },
        ...(prev.addresses || []),
      ],
    }));
    setItemTextA('');
    setItemTextB('');
  };

  return (
    <main className="mx-auto max-w-3xl px-3 sm:px-6 pt-4 pb-28 space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back_home')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B]"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-extrabold text-gold-metallic">{pageTitle}</h1>
      </div>

      {/* Orders View */}
      {sectionKey === 'orders' && (
        <>
          {orders.length === 0 ? (
            <div className="rounded-3xl card-kings p-10 text-center space-y-4">
              <p className="text-sm font-bold text-[#CDB8A4]">{t('empty_orders')}</p>
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center justify-center rounded-2xl btn-gold-metallic px-6 text-xs"
              >
                {t('browse_store')}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => {
                const productsAmount =
                  ord.productsAmount !== undefined
                    ? ord.productsAmount
                    : Math.max(0, (ord.subtotal || 0) - (ord.discountAmount || 0));
                const shippingStatusText =
                  ord.shippingPaymentStatus === 'approved'
                    ? 'تم تأكيد التحويل'
                    : ord.shippingPaymentStatus === 'rejected'
                      ? 'مرفوض'
                      : 'في انتظار المراجعة';
                const productsPayMethodLabel =
                  ord.productPaymentMethod === 'vodafone_cash'
                    ? 'فودافون كاش (عبر المحفظة — منفصل عن التوصيل)'
                    : 'الدفع عند الاستلام (للمندوب)';

                return (
                  <article key={ord.id} className="rounded-3xl card-kings p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-[#D4A017]/20 pb-2.5">
                      <div>
                        <span className="font-mono text-xs font-extrabold text-[#F0C14B]">
                          {ord.id}
                        </span>
                        <span className="block text-[11px] text-[#CDB8A4]">{ord.createdAt}</span>
                      </div>
                      <span className="rounded-full border border-[#FF4FA3]/55 bg-[#FF2D78]/15 px-3 py-1 text-[11px] font-bold text-[#FFF1B8]">
                        {ord.status}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {(ord.items || []).map((it, idx) => (
                        <div key={`${ord.id}-${idx}`} className="flex items-center gap-3 text-xs">
                          <img
                            src={it.image || BRAND_IDENTITY_IMAGE}
                            alt={it.name}
                            className="h-12 w-12 rounded-xl object-cover border border-[#D4A017]/25 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="block font-bold text-[#FFF6E8] truncate">{it.name}</span>
                            <span className="text-[11px] text-[#CDB8A4] tabular-nums">
                              {it.quantity} × {formatPrice(it.price, currency)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Separated Payment Breakdown */}
                    <div className="rounded-2xl border border-[#D4A017]/25 bg-[#07060A]/80 p-3 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#CDB8A4]">
                          رسوم التوصيل ({shippingStatusText})
                        </span>
                        <span className="font-bold text-[#F0C14B] tabular-nums">
                          {formatPrice(ord.shippingFee || 0, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#CDB8A4]">
                          ثمن المنتجات ({productsPayMethodLabel})
                        </span>
                        <span className="font-bold text-[#FFF6E8] tabular-nums">
                          {formatPrice(productsAmount, currency)}
                        </span>
                      </div>
                      {ord.shippingProofImage && (
                        <div className="flex items-center gap-2.5 pt-1.5 border-t border-[#D4A017]/15">
                          <img
                            src={ord.shippingProofImage}
                            alt="إيصال التحويل"
                            className="h-11 w-11 rounded-lg border border-[#D4A017]/40 object-cover shrink-0"
                          />
                          <div className="min-w-0 text-[10px] text-[#CDB8A4]">
                            <span className="block font-bold text-[#FFF1B8]">
                              إثبات تحويل رسوم التوصيل مرفق
                            </span>
                            {ord.transferSenderPhone && (
                              <span>من: {ord.transferSenderPhone}</span>
                            )}
                          </div>
                        </div>
                      )}
                      {ord.adminReviewNote && (
                        <p className="text-[11px] font-bold text-[#FF4FA3] pt-1">
                          ملاحظة الإدارة: {ord.adminReviewNote}
                        </p>
                      )}
                      {ord.shippingPaymentStatus === 'rejected' && (
                        <div className="space-y-1.5">
                          <label className="cursor-pointer mt-2 inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-[11px]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>إعادة رفع إثبات التحويل</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setProofUploadError('');
                                try {
                                  const url = await readImageFileAsDataUrl(file);
                                  resubmitOrderProof(ord.id, { shippingProofImage: url });
                                } catch (err) {
                                  setProofUploadError(
                                    err instanceof Error ? err.message : 'تعذر قراءة الصورة المختارة.'
                                  );
                                } finally {
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          {proofUploadError && (
                            <p className="text-[11px] font-bold text-[#FF1744]">{proofUploadError}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-[#D4A017]/20 pt-2.5 text-xs">
                      <span className="text-[#CDB8A4]">
                        {ord.city} — {ord.customerPhone}
                      </span>
                      <span className="text-sm font-extrabold text-gold-metallic tabular-nums">
                        {formatPrice(ord.total, currency)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Wallet View */}
      {sectionKey === 'wallet' && (
        <section className="rounded-3xl card-kings p-6 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#F0C14B]/50 bg-[#07060A] text-[#F0C14B]">
            <Wallet className="h-7 w-7" />
          </div>
          <p className="text-xs font-bold text-[#CDB8A4]">{t('wallet_balance_label')}</p>
          <p className="text-3xl font-extrabold text-gold-metallic tabular-nums">
            {formatPrice(accountExtras.walletBalance || 0, currency)}
          </p>
        </section>
      )}

      {/* Returns View */}
      {sectionKey === 'returns' && (
        <div className="space-y-4">
          <form onSubmit={handleAddReturn} className="rounded-3xl card-kings p-4 space-y-3">
            <input
              type="text"
              value={itemTextA}
              onChange={(e) => setItemTextA(e.target.value)}
              placeholder={t('order_number_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] focus:border-[#F0C14B] focus:outline-none"
            />
            <input
              type="text"
              value={itemTextB}
              onChange={(e) => setItemTextB(e.target.value)}
              placeholder={t('description_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] focus:border-[#F0C14B] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-5 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{t('submit_btn')}</span>
            </button>
          </form>

          {(accountExtras.returns || []).length === 0 ? (
            <div className="rounded-3xl card-kings p-8 text-center text-xs font-bold text-[#CDB8A4]">
              {t('returns_empty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {accountExtras.returns.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-2xl card-kings p-3.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#F0C14B]">{r.orderRef}</span>
                    {r.reason && <p className="text-[#CDB8A4] mt-0.5">{r.reason}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAccountExtras((prev) => ({
                        ...prev,
                        returns: prev.returns.filter((x) => x.id !== r.id),
                      }))
                    }
                    className="text-[#FF1744] p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reviews View */}
      {sectionKey === 'reviews' && (
        <div className="space-y-4">
          <form onSubmit={handleAddReview} className="rounded-3xl card-kings p-4 space-y-3">
            <select
              value={effectiveSelectedProdId}
              onChange={(e) => setSelectedProdId(e.target.value)}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8]"
            >
              {productsList.length === 0 ? (
                <option value="">لا توجد منتجات متاحة حالياً</option>
              ) : (
                productsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingVal(star)}
                  className="p-1"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= ratingVal ? 'fill-[#F0C14B] text-[#F0C14B]' : 'text-[#CDB8A4]/40'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={itemTextA}
              onChange={(e) => setItemTextA(e.target.value)}
              placeholder={t('description_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-5 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{t('submit_btn')}</span>
            </button>
          </form>

          {(accountExtras.reviews || []).length === 0 ? (
            <div className="rounded-3xl card-kings p-8 text-center text-xs font-bold text-[#CDB8A4]">
              {t('reviews_empty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {accountExtras.reviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl card-kings p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F0C14B]">{rev.productName}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAccountExtras((prev) => ({
                          ...prev,
                          reviews: prev.reviews.filter((x) => x.id !== rev.id),
                        }))
                      }
                      className="text-[#FF1744] p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[#FFF6E8]">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saved Cards View */}
      {sectionKey === 'cards' && (
        <div className="space-y-4">
          <form onSubmit={handleAddCard} className="rounded-3xl card-kings p-4 space-y-3">
            <input
              type="text"
              value={itemTextB}
              onChange={(e) => setItemTextB(e.target.value)}
              placeholder={t('account_name_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8]"
            />
            <input
              type="text"
              maxLength={4}
              value={itemTextA}
              onChange={(e) => setItemTextA(e.target.value)}
              placeholder="****"
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8] font-mono"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-5 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{t('add_new_btn')}</span>
            </button>
          </form>

          {(accountExtras.cards || []).length === 0 ? (
            <div className="rounded-3xl card-kings p-8 text-center text-xs font-bold text-[#CDB8A4]">
              {t('cards_empty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {accountExtras.cards.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl card-kings p-3.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#FFF6E8]">{c.label}</span>
                    <span className="block font-mono text-[#F0C14B]">•••• {c.last4}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAccountExtras((prev) => ({
                        ...prev,
                        cards: prev.cards.filter((x) => x.id !== c.id),
                      }))
                    }
                    className="text-[#FF1744] p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Addresses View */}
      {sectionKey === 'addresses' && (
        <div className="space-y-4">
          <form onSubmit={handleAddAddress} className="rounded-3xl card-kings p-4 space-y-3">
            <input
              type="text"
              value={itemTextA}
              onChange={(e) => setItemTextA(e.target.value)}
              placeholder={t('customer_city_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8]"
            />
            <input
              type="text"
              value={itemTextB}
              onChange={(e) => setItemTextB(e.target.value)}
              placeholder={t('customer_address_label')}
              className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-xs text-[#FFF6E8]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-5 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{t('add_new_btn')}</span>
            </button>
          </form>

          {(accountExtras.addresses || []).length === 0 ? (
            <div className="rounded-3xl card-kings p-8 text-center text-xs font-bold text-[#CDB8A4]">
              {t('addresses_empty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {accountExtras.addresses.map((adr) => (
                <div
                  key={adr.id}
                  className="flex items-center justify-between rounded-2xl card-kings p-3.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#F0C14B]">{adr.city}</span>
                    {adr.details && <p className="text-[#CDB8A4] mt-0.5">{adr.details}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAccountExtras((prev) => ({
                        ...prev,
                        addresses: prev.addresses.filter((x) => x.id !== adr.id),
                      }))
                    }
                    className="text-[#FF1744] p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
