import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Phone,
  Smartphone,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../../data/defaultStoreData';
import { ORDER_STATUS_LABELS, formatPrice } from '../../utils/cmsLogic';
import { AdminField, inputCls } from './AdminShared';

const STATUS_FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW, label: 'في انتظار مراجعة الدفع' },
  { key: ORDER_STATUS_LABELS.CONFIRMED_PREPARING, label: 'مؤكد وجاري التجهيز' },
  { key: ORDER_STATUS_LABELS.SHIPPED, label: 'تم الشحن' },
  { key: ORDER_STATUS_LABELS.DELIVERED, label: 'تم التسليم' },
  { key: ORDER_STATUS_LABELS.REJECTED, label: 'مرفوض' },
];

export default function AdminOrdersTab({ onRequestDelete }) {
  const { cms, updateCms, orders, reviewOrder, deleteOrder } = useStore();
  const currency = cms.general.currency || 'ج.م';

  const [statusFilter, setStatusFilter] = useState('all');
  const [noteInputs, setNoteInputs] = useState({});
  const [previewProof, setPreviewProof] = useState(null);

  const setGeneral = (field, val) => {
    updateCms((prev) => ({
      ...prev,
      general: { ...prev.general, [field]: val },
    }));
  };

  const filteredOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter((ord) => ord.status === statusFilter);

  const pendingReviewCount = orders.filter(
    (ord) => ord.shippingPaymentStatus === 'pending_review' || ord.status === ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW
  ).length;

  return (
    <div className="space-y-5">
      {/* Quick Wallet & Shipping Settings */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-gold-metallic">
            إعدادات رسوم التوصيل ورقم المحفظة
          </h2>
          <span className="text-[11px] font-bold text-[#CDB8A4]">
            لا تظهر للعميل إلا بعد اختيار طريقة الدفع وتأكيد الطلب
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <AdminField label={`رسوم التوصيل (${currency})`}>
            <input
              type="number"
              min="0"
              value={cms.general.shippingFee}
              onChange={(e) => setGeneral('shippingFee', Number(e.target.value) || 0)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="رقم محفظة فودافون كاش">
            <input
              type="text"
              dir="ltr"
              value={cms.general.vodafoneCashNumber || ''}
              onChange={(e) => setGeneral('vodafoneCashNumber', e.target.value)}
              placeholder="010xxxxxxxx"
              className={inputCls}
            />
          </AdminField>

          <AdminField label="اسم صاحب المحفظة">
            <input
              type="text"
              value={cms.general.walletHolderName || ''}
              onChange={(e) => setGeneral('walletHolderName', e.target.value)}
              className={inputCls}
            />
          </AdminField>
        </div>
      </section>

      {/* Orders & Transfer Proofs Review */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-gold-metallic">
              الطلبات ومراجعة إثباتات الدفع ({orders.length})
            </h2>
            {pendingReviewCount > 0 && (
              <span className="rounded-full bg-[#FF1744] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFF6E8] tabular-nums">
                {pendingReviewCount} بانتظار المراجعة
              </span>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((flt) => {
            const active = statusFilter === flt.key;
            return (
              <button
                key={flt.key}
                type="button"
                onClick={() => setStatusFilter(flt.key)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#FF2D78] text-[#FFF6E8]'
                    : 'border border-[#D4A017]/30 bg-[#07060A] text-[#CDB8A4] hover:text-[#FFF6E8]'
                }`}
              >
                {flt.label}
              </button>
            );
          })}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#D4A017]/25 bg-[#07060A]/70 p-8 text-center text-xs font-bold text-[#CDB8A4]">
            لا توجد طلبات مطابقة لهذا التصنيف حالياً.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((ord) => {
              const productsAmount =
                ord.productsAmount !== undefined
                  ? ord.productsAmount
                  : Math.max(0, (ord.subtotal || 0) - (ord.discountAmount || 0));
              const isVodafoneProducts = ord.productPaymentMethod === 'vodafone_cash';
              const reviewNote =
                noteInputs[ord.id] !== undefined
                  ? noteInputs[ord.id]
                  : ord.adminReviewNote || '';

              const shippingBadge =
                ord.shippingPaymentStatus === 'approved'
                  ? 'تم تأكيد التحويل'
                  : ord.shippingPaymentStatus === 'rejected'
                    ? 'مرفوض'
                    : 'في انتظار المراجعة';

              const productsStatusLabel = !isVodafoneProducts
                ? 'يدفع للمندوب وقت الاستلام'
                : ord.productsPaymentStatus === 'paid'
                  ? 'تم تأكيد دفع المنتجات'
                  : ord.productsPaymentStatus === 'pending_review'
                    ? 'إيصال المنتجات قيد المراجعة'
                    : 'بانتظار تحويل ثمن المنتجات';

              return (
                <article
                  key={ord.id}
                  className="rounded-2xl border border-[#D4A017]/35 bg-[#07060A]/90 p-4 space-y-3.5"
                >
                  {/* Order Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A017]/20 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-[#F0C14B]">
                          {ord.id}
                        </span>
                        <span className="text-[11px] text-[#CDB8A4]">{ord.createdAt}</span>
                      </div>
                      <p className="text-xs font-bold text-[#FFF6E8] mt-1">
                        {ord.customerName} —{' '}
                        <span className="font-mono text-[#F0C14B]" dir="ltr">
                          {ord.customerPhone}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#CDB8A4]">
                        {ord.city} · {ord.address}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-[#FF4FA3]/55 bg-[#FF2D78]/15 px-3 py-1 text-[11px] font-extrabold text-[#FFF1B8]">
                        {ord.status}
                      </span>
                      <button
                        type="button"
                        aria-label={`حذف الطلب ${ord.id}`}
                        onClick={() => {
                          if (onRequestDelete) {
                            onRequestDelete({
                              type: 'order',
                              id: ord.id,
                              label: `${ord.id} — ${ord.customerName}`,
                            });
                          } else {
                            deleteOrder(ord.id);
                          }
                        }}
                        className="rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 p-1.5 text-[#FF1744]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(ord.items || []).map((it, idx) => (
                      <div
                        key={`${ord.id}-it-${idx}`}
                        className="flex items-center gap-2.5 rounded-xl border border-[#D4A017]/20 bg-[#140C12] p-2 text-xs"
                      >
                        <img
                          src={it.image || BRAND_IDENTITY_IMAGE}
                          alt={it.name}
                          className="h-10 w-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#FFF6E8] truncate">{it.name}</p>
                          <p className="text-[10px] text-[#CDB8A4] tabular-nums">
                            {it.quantity} × {formatPrice(it.price, currency)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Separated Financials & Payment Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Shipping Fee Payment Box */}
                    <div className="rounded-2xl border border-[#D4A017]/30 bg-[#140C12] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#CDB8A4]">رسوم التوصيل (تحويل مسبق)</span>
                        <span className="font-extrabold text-[#F0C14B] tabular-nums">
                          {formatPrice(ord.shippingFee || 0, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#CDB8A4]">حالة مراجعة التحويل:</span>
                        <span
                          className={`font-extrabold ${
                            ord.shippingPaymentStatus === 'approved'
                              ? 'text-[#F0C14B]'
                              : ord.shippingPaymentStatus === 'rejected'
                                ? 'text-[#FF1744]'
                                : 'text-[#FF4FA3]'
                          }`}
                        >
                          {shippingBadge}
                        </span>
                      </div>
                      {ord.transferSenderPhone && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#CDB8A4]">
                          <Phone className="h-3 w-3 text-[#F0C14B]" />
                          <span>محوّل من: {ord.transferSenderPhone}</span>
                          {ord.transferReference && <span>· مرجع: {ord.transferReference}</span>}
                        </div>
                      )}
                      {ord.shippingProofImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              title: `إثبات تحويل رسوم التوصيل — ${ord.id}`,
                              url: ord.shippingProofImage,
                            })
                          }
                          className="w-full flex items-center gap-2.5 rounded-xl border border-[#D4A017]/35 bg-[#07060A] p-2 hover:border-[#F0C14B] text-right"
                        >
                          <img
                            src={ord.shippingProofImage}
                            alt="إثبات تحويل رسوم التوصيل"
                            className="h-12 w-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="block text-[11px] font-bold text-[#FFF1B8]">
                              معاينة إيصال رسوم التوصيل
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#2F7BFF]">
                              <Eye className="h-3 w-3" />
                              <span>اضغط للتكبير</span>
                            </span>
                          </div>
                        </button>
                      )}
                    </div>

                    {/* Products Payment Box */}
                    <div className="rounded-2xl border border-[#D4A017]/30 bg-[#140C12] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#CDB8A4]">ثمن المنتجات (منفصل)</span>
                        <span className="font-extrabold text-[#FFF6E8] tabular-nums">
                          {formatPrice(productsAmount, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#CDB8A4]">الطريقة المختارة:</span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-[#FFF1B8]">
                          {isVodafoneProducts ? (
                            <>
                              <Smartphone className="h-3.5 w-3.5 text-[#FF4FA3]" />
                              <span>فودافون كاش</span>
                            </>
                          ) : (
                            <>
                              <Truck className="h-3.5 w-3.5 text-[#F0C14B]" />
                              <span>الدفع عند الاستلام</span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#CDB8A4]">حالة دفع المنتجات:</span>
                        <span className="font-bold text-[#F0C14B]">{productsStatusLabel}</span>
                      </div>

                      {ord.productsProofImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              title: `إثبات تحويل ثمن المنتجات — ${ord.id}`,
                              url: ord.productsProofImage,
                            })
                          }
                          className="w-full flex items-center gap-2.5 rounded-xl border border-[#FF2D78]/40 bg-[#07060A] p-2 hover:border-[#FF2D78] text-right"
                        >
                          <img
                            src={ord.productsProofImage}
                            alt="إثبات تحويل ثمن المنتجات"
                            className="h-12 w-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="block text-[11px] font-bold text-[#FF4FA3]">
                              معاينة إيصال ثمن المنتجات
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#2F7BFF]">
                              <Eye className="h-3 w-3" />
                              <span>اضغط للتكبير</span>
                            </span>
                          </div>
                        </button>
                      )}

                      {isVodafoneProducts && (
                        <div className="pt-1">
                          <select
                            value={ord.productsPaymentStatus || 'awaiting_payment'}
                            onChange={(e) =>
                              reviewOrder(ord.id, 'mark_products_paid', {
                                productsPaymentStatus: e.target.value,
                              })
                            }
                            aria-label="حالة دفع ثمن المنتجات"
                            className={inputCls}
                          >
                            <option value="awaiting_payment">بانتظار تحويل ثمن المنتجات</option>
                            <option value="pending_review">قيد مراجعة تحويل المنتجات</option>
                            <option value="paid">تم تأكيد دفع ثمن المنتجات</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Admin Decision & Status Controls */}
                  <div className="space-y-2.5 border-t border-[#D4A017]/20 pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={reviewNote}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        placeholder="ملاحظة المراجعة أو سبب الرفض (اختياري)..."
                        className={inputCls}
                      />

                      <select
                        value={ord.status}
                        onChange={(e) =>
                          reviewOrder(ord.id, 'set_status', {
                            status: e.target.value,
                            note: reviewNote,
                          })
                        }
                        aria-label="تحديث حالة الطلب"
                        className={inputCls}
                      >
                        <option value={ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW}>
                          {ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW}
                        </option>
                        <option value={ORDER_STATUS_LABELS.CONFIRMED_PREPARING}>
                          {ORDER_STATUS_LABELS.CONFIRMED_PREPARING}
                        </option>
                        <option value={ORDER_STATUS_LABELS.SHIPPED}>
                          {ORDER_STATUS_LABELS.SHIPPED}
                        </option>
                        <option value={ORDER_STATUS_LABELS.DELIVERED}>
                          {ORDER_STATUS_LABELS.DELIVERED}
                        </option>
                        <option value={ORDER_STATUS_LABELS.REJECTED}>
                          {ORDER_STATUS_LABELS.REJECTED}
                        </option>
                        <option value={ORDER_STATUS_LABELS.CANCELLED}>
                          {ORDER_STATUS_LABELS.CANCELLED}
                        </option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            reviewOrder(ord.id, 'approve_shipping', { note: reviewNote })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl btn-gold-metallic px-3.5 text-xs"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>تأكيد التحويل وتجهيز الطلب</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            reviewOrder(ord.id, 'reject_shipping', { note: reviewNote })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FF1744]/55 bg-[#FF1744]/15 px-3.5 text-xs font-bold text-[#FF1744]"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>رفض التحويل</span>
                        </button>
                      </div>

                      <div className="text-xs font-extrabold text-gold-metallic tabular-nums">
                        الإجمالي الكلي: {formatPrice(ord.total || 0, currency)}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Proof Image Lightbox */}
      {previewProof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewProof(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-[#F0C14B]/50 bg-[#140C12] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#FFF1B8]">
                {previewProof.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                aria-label="إغلاق المعاينة"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4A017]/35 bg-[#07060A] text-[#CDB8A4] hover:text-[#FFF6E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewProof.url}
              alt={previewProof.title}
              className="max-h-[75vh] w-full rounded-2xl object-contain bg-[#07060A]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
