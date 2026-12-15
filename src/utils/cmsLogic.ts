import {
  APP_VERSION,
  DEFAULT_STORE_DATA,
  StoreCmsData,
  StoreProduct,
} from '../data/defaultStoreData';

export function formatPrice(amount: number, currency: string = 'ج.م'): string {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  return `${num.toLocaleString('en-US')} ${currency}`;
}

export function normalizeAdminPasscode(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatWhatsAppWaMeUrl(
  rawPhone: unknown,
  fallbackDigits: string = '201043974346'
): string {
  let digits = normalizeAdminPasscode(rawPhone).replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (!digits) {
    digits = fallbackDigits;
  } else if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `2${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function sanitizeExternalUrl(rawUrl: unknown): string {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (
      protocol === 'https:' ||
      protocol === 'http:' ||
      protocol === 'tel:' ||
      protocol === 'mailto:'
    ) {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function openSafeExternalUrl(rawUrl: unknown): boolean {
  const safeHref = sanitizeExternalUrl(rawUrl);
  if (!safeHref || typeof document === 'undefined') return false;
  const anchor = document.createElement('a');
  anchor.href = safeHref;
  if (safeHref.startsWith('http://') || safeHref.startsWith('https://')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return true;
}

export function reorderListByIndex<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((item, idx) =>
    typeof item === 'object' && item !== null && 'order' in item
      ? { ...item, order: idx + 1 }
      : item
  );
}

export function promoteImageToPrimary(images: string[], index: number): string[] {
  if (!Array.isArray(images) || index <= 0 || index >= images.length) {
    return images;
  }
  const selected = images[index];
  return [selected, ...images.filter((_, idx) => idx !== index)];
}

export function computeProductDiscount(
  price: number,
  originalPrice: number,
  explicitPercent?: number
): number {
  const p = Number(price) || 0;
  const o = Number(originalPrice) || 0;
  if (o > p && p > 0) {
    return Math.round(((o - p) / o) * 100);
  }
  const exp = Number(explicitPercent) || 0;
  return exp > 0 ? Math.min(95, Math.round(exp)) : 0;
}

export function sortProducts(
  items: StoreProduct[],
  sortMode: 'newest' | 'price_asc' | 'price_desc' | 'discount'
): StoreProduct[] {
  const arr = [...items];
  if (sortMode === 'price_asc') {
    return arr.sort((a, b) => a.price - b.price);
  }
  if (sortMode === 'price_desc') {
    return arr.sort((a, b) => b.price - a.price);
  }
  if (sortMode === 'discount') {
    return arr.sort(
      (a, b) =>
        computeProductDiscount(b.price, b.originalPrice, b.discountPercent) -
        computeProductDiscount(a.price, a.originalPrice, a.discountPercent)
    );
  }
  return arr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function searchStoreProducts(
  products: StoreProduct[],
  categories: Array<{ id: string; name: string }>,
  query: string
): StoreProduct[] {
  const trimmed = String(query || '').trim().toLowerCase();
  const visible = products.filter((p) => p.visible);
  if (!trimmed) return visible;

  const catMap = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
  return visible.filter((p) => {
    const catName = catMap.get(p.categoryId) || '';
    const hay = `${p.name} ${p.description} ${catName} ${p.couponCode}`.toLowerCase();
    return hay.includes(trimmed);
  });
}

export function evaluateCartCoupon(
  cartItems: Array<{ product: StoreProduct; quantity: number }>,
  couponCode: string,
  giftConfig?: { couponCode?: string; discountPercent?: number }
): { valid: boolean; discountAmount: number; appliedCode: string } {
  const code = String(couponCode || '').trim().toUpperCase();
  if (!code || cartItems.length === 0) {
    return { valid: false, discountAmount: 0, appliedCode: '' };
  }

  let discountAmount = 0;
  let matchedAnyProduct = false;

  for (const item of cartItems) {
    const prodCode = String(item.product.couponCode || '').trim().toUpperCase();
    const couponPrice = Number(item.product.couponPrice || 0);
    if (prodCode && prodCode === code && couponPrice > 0 && couponPrice < item.product.price) {
      discountAmount += (item.product.price - couponPrice) * item.quantity;
      matchedAnyProduct = true;
    }
  }

  if (matchedAnyProduct) {
    return { valid: true, discountAmount: Math.round(discountAmount), appliedCode: code };
  }

  const giftCode = String(giftConfig?.couponCode || '').trim().toUpperCase();
  const giftPct = Number(giftConfig?.discountPercent || 0);
  if (giftCode && giftCode === code && giftPct > 0 && giftPct <= 80) {
    const subtotal = cartItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    return {
      valid: true,
      discountAmount: Math.round((subtotal * giftPct) / 100),
      appliedCode: code,
    };
  }

  return { valid: false, discountAmount: 0, appliedCode: '' };
}

const LEGACY_DEMO_PRODUCT_IDS = new Set([
  'prd-watch-1',
  'prd-parfum-1',
  'prd-ring-1',
  'prd-acc-1',
  'prd-watch-2',
  'prd-parfum-2',
]);

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  'cat-watches': 'cat-couples-games',
  'cat-parfums': 'cat-lingerie',
  'cat-jewelry': 'cat-dolls-organs',
  'cat-accessories': 'cat-solo-toys',
  'cat-gifts': 'cat-lubricants',
  'cat-limited': 'cat-enhancers',
};

function containsLegacyOffersTerm(text: unknown): boolean {
  return String(text || '').includes('العروض');
}

export function normalizeStoreCmsData(raw: unknown): StoreCmsData {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_STORE_DATA;
  }
  const src = raw as Partial<StoreCmsData>;

  const mergedGeneral = { ...DEFAULT_STORE_DATA.general, ...(src.general || {}) };
  // Never store or expose admin passwords inside client/public CMS payloads
  mergedGeneral.adminPassword = '';
  if (!mergedGeneral.version || /^1\.|^2\.0\.0$/.test(String(mergedGeneral.version).trim())) {
    mergedGeneral.version = APP_VERSION;
  }
  if (
    !mergedGeneral.whatsappNumber ||
    mergedGeneral.whatsappNumber === '201099887766' ||
    mergedGeneral.whatsappNumber === '01099887766'
  ) {
    mergedGeneral.whatsappNumber = '201043974346';
  }
  if (!mergedGeneral.supportPhone || mergedGeneral.supportPhone === '01099887766') {
    mergedGeneral.supportPhone = '01043974346';
  }
  if (!mergedGeneral.vodafoneCashNumber || mergedGeneral.vodafoneCashNumber === '01099887766') {
    mergedGeneral.vodafoneCashNumber = '01043974346';
  }
  if (
    !mergedGeneral.searchPlaceholder ||
    mergedGeneral.searchPlaceholder.includes('ساعات') ||
    containsLegacyOffersTerm(mergedGeneral.searchPlaceholder)
  ) {
    mergedGeneral.searchPlaceholder = DEFAULT_STORE_DATA.general.searchPlaceholder;
  }

  const rawBottomNav =
    Array.isArray(src.bottomNav) && src.bottomNav.length > 0
      ? src.bottomNav
      : DEFAULT_STORE_DATA.bottomNav;
  const cleanedBottomNav = rawBottomNav.filter(
    (item) =>
      item &&
      item.id !== 'nav-offers' &&
      item.path !== '/offers' &&
      !containsLegacyOffersTerm(item.title)
  );
  const hasWhatsAppNav = cleanedBottomNav.some(
    (item) => item.id === 'nav-whatsapp' || item.icon === 'whatsapp' || item.path === '#whatsapp'
  );
  let normalizedBottomNav = cleanedBottomNav;
  if (!hasWhatsAppNav) {
    const waDefault = DEFAULT_STORE_DATA.bottomNav.find((x) => x.id === 'nav-whatsapp')!;
    const midIdx = Math.floor(cleanedBottomNav.length / 2);
    normalizedBottomNav = [
      ...cleanedBottomNav.slice(0, midIdx),
      waDefault,
      ...cleanedBottomNav.slice(midIdx),
    ];
  }
  normalizedBottomNav = normalizedBottomNav.map((item, idx) => ({
    ...item,
    order: idx + 1,
    isCenter:
      item.id === 'nav-whatsapp' || item.icon === 'whatsapp' || item.path === '#whatsapp'
        ? true
        : Boolean(item.isCenter),
  }));

  const rawHeaderIcons = Array.isArray(src.headerIcons)
    ? src.headerIcons
    : DEFAULT_STORE_DATA.headerIcons;
  const cleanedHeaderIcons = rawHeaderIcons
    .filter(
      (item) =>
        item &&
        item.path !== '/offers' &&
        !containsLegacyOffersTerm(item.title)
    )
    .map((item, idx) => ({ ...item, order: idx + 1 }));

  const hasLegacyCategories =
    !Array.isArray(src.categories) ||
    src.categories.length === 0 ||
    src.categories.some((c) => Boolean(c && c.id && LEGACY_CATEGORY_MAP[c.id]));
  const normalizedCategories = hasLegacyCategories
    ? DEFAULT_STORE_DATA.categories
    : src.categories!;

  const rawBanners = Array.isArray(src.banners) ? src.banners : DEFAULT_STORE_DATA.banners;
  const cleanedBanners = rawBanners
    .filter(
      (bnr) =>
        bnr &&
        bnr.id !== 'bnr-3' &&
        bnr.linkValue !== '/offers' &&
        !containsLegacyOffersTerm(bnr.title) &&
        !containsLegacyOffersTerm(bnr.subtitle)
    )
    .map((bnr, idx) => {
      if (bnr.id === 'bnr-1' && (bnr.title === 'فخامة تليق بالملوك' || bnr.subtitle?.includes('ساعات'))) {
        return { ...DEFAULT_STORE_DATA.banners[0], order: idx + 1 };
      }
      if (bnr.id === 'bnr-2' && bnr.title?.includes('عطور')) {
        return { ...DEFAULT_STORE_DATA.banners[1], order: idx + 1 };
      }
      const mappedLinkValue =
        bnr.linkType === 'category' && bnr.linkValue && LEGACY_CATEGORY_MAP[bnr.linkValue]
          ? LEGACY_CATEGORY_MAP[bnr.linkValue]
          : bnr.linkValue;
      return {
        ...bnr,
        linkValue: mappedLinkValue,
        order: idx + 1,
      };
    });

  const rawBlocks = Array.isArray(src.homeBlocks) ? src.homeBlocks : DEFAULT_STORE_DATA.homeBlocks;
  const cleanedBlocks = rawBlocks
    .filter(
      (blk) =>
        blk &&
        blk.id !== 'blk-sticky-essentials' &&
        blk.linkValue !== '/offers' &&
        !containsLegacyOffersTerm(blk.buttonText) &&
        !containsLegacyOffersTerm(blk.title)
    )
    .map((blk, idx) => {
      const nextProductIds = Array.isArray(blk.productIds)
        ? blk.productIds.filter((pid) => !LEGACY_DEMO_PRODUCT_IDS.has(pid))
        : [];
      const defaultCounterpart = DEFAULT_STORE_DATA.homeBlocks.find((d) => d.id === blk.id);
      if (
        defaultCounterpart &&
        (blk.title?.includes('الساعات') ||
          blk.title?.includes('العود') ||
          blk.subtitle?.includes('عطور'))
      ) {
        return {
          ...defaultCounterpart,
          productIds: nextProductIds,
          order: idx + 1,
        };
      }
      const mappedCatId =
        blk.categoryId && LEGACY_CATEGORY_MAP[blk.categoryId]
          ? LEGACY_CATEGORY_MAP[blk.categoryId]
          : blk.categoryId;
      return {
        ...blk,
        productSource:
          (blk.productSource as string) === 'offers' ? 'selected' : blk.productSource,
        linkValue: blk.linkValue === '/offers' ? '/categories' : blk.linkValue,
        categoryId: mappedCatId,
        productIds: nextProductIds,
        order: idx + 1,
      };
    });

  const mergedGift = { ...DEFAULT_STORE_DATA.giftModal, ...(src.giftModal || {}) };
  if (containsLegacyOffersTerm(mergedGift.continueText)) {
    mergedGift.continueText = DEFAULT_STORE_DATA.giftModal.continueText;
  }

  const mergedTexts = { ...DEFAULT_STORE_DATA.texts, ...(src.texts || {}) };
  if (containsLegacyOffersTerm(mergedTexts.empty_cart_sub)) {
    mergedTexts.empty_cart_sub = DEFAULT_STORE_DATA.texts.empty_cart_sub;
  }
  if (containsLegacyOffersTerm(mergedTexts.browse_store)) {
    mergedTexts.browse_store = DEFAULT_STORE_DATA.texts.browse_store;
  }

  const rawStaticPages = Array.isArray(src.staticPages)
    ? src.staticPages
    : DEFAULT_STORE_DATA.staticPages;
  const cleanedStaticPages = rawStaticPages.map((pg) => {
    if (pg?.slug === 'about' && (pg.content?.includes('الساعات') || pg.content?.includes('العطور'))) {
      return DEFAULT_STORE_DATA.staticPages.find((d) => d.slug === 'about') || pg;
    }
    return pg;
  });

  return {
    general: mergedGeneral,
    cardVisibility: { ...DEFAULT_STORE_DATA.cardVisibility, ...(src.cardVisibility || {}) },
    homeSections:
      Array.isArray(src.homeSections) && src.homeSections.length > 0
        ? src.homeSections
        : DEFAULT_STORE_DATA.homeSections,
    bottomNav: normalizedBottomNav,
    headerIcons: cleanedHeaderIcons,
    banners: cleanedBanners,
    categories: normalizedCategories,
    homeBlocks: cleanedBlocks,
    products: Array.isArray(src.products) ? src.products : [],
    staticPages: cleanedStaticPages,
    giftModal: mergedGift,
    accountGroups: Array.isArray(src.accountGroups)
      ? src.accountGroups
      : DEFAULT_STORE_DATA.accountGroups,
    texts: mergedTexts,
  };
}

export type CmsDeleteType = 'product' | 'banner' | 'staticPage' | 'staticPageContent';

export interface CmsDeleteTarget {
  type: CmsDeleteType;
  id: string;
  label?: string;
}

export function deleteCmsEntry(
  cms: StoreCmsData,
  target: CmsDeleteTarget
): StoreCmsData {
  if (!target || !target.id) return cms;

  if (target.type === 'product') {
    return {
      ...cms,
      products: (cms.products || []).filter((p) => p.id !== target.id),
      homeBlocks: (cms.homeBlocks || []).map((blk) =>
        Array.isArray(blk.productIds)
          ? { ...blk, productIds: blk.productIds.filter((pid) => pid !== target.id) }
          : blk
      ),
    };
  }

  if (target.type === 'banner') {
    return {
      ...cms,
      banners: (cms.banners || [])
        .filter((b) => b.id !== target.id)
        .map((b, idx) => ({ ...b, order: idx + 1 })),
    };
  }

  if (target.type === 'staticPage') {
    return {
      ...cms,
      staticPages: (cms.staticPages || []).filter((p) => p.slug !== target.id),
    };
  }

  if (target.type === 'staticPageContent') {
    return {
      ...cms,
      staticPages: (cms.staticPages || []).map((p) =>
        p.slug === target.id ? { ...p, content: '' } : p
      ),
    };
  }

  return cms;
}

export type ProductPaymentMethod = 'cod' | 'vodafone_cash';
export type PaymentReviewStatus = 'pending_review' | 'approved' | 'rejected';
export type ProductsPaymentStatus = 'on_delivery' | 'awaiting_payment' | 'pending_review' | 'paid';

export const ORDER_STATUS_LABELS = {
  PENDING_PAYMENT_REVIEW: 'في انتظار مراجعة الدفع',
  CONFIRMED_PREPARING: 'تم تأكيد الطلب وجاري التجهيز',
  SHIPPED: 'تم الشحن للتوصيل',
  DELIVERED: 'تم التسليم',
  REJECTED: 'مرفوض - يرجى مراجعة التحويل',
  CANCELLED: 'ملغي',
} as const;

export function calculateOrderPaymentBreakdown(
  subtotal: number,
  discountAmount: number,
  shippingFee: number,
  productPaymentMethod: ProductPaymentMethod
) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const safeDiscount = Math.max(0, Math.min(safeSubtotal, Number(discountAmount) || 0));
  const productsAmount = Math.max(0, safeSubtotal - safeDiscount);
  const safeShippingFee = Math.max(0, Number(shippingFee) || 0);
  const total = productsAmount + safeShippingFee;

  return {
    productsAmount,
    shippingFee: safeShippingFee,
    total,
    productPaymentMethod,
    dueUpfrontShipping: safeShippingFee,
    dueOnDeliveryProducts: productPaymentMethod === 'cod' ? productsAmount : 0,
    dueViaWalletProducts: productPaymentMethod === 'vodafone_cash' ? productsAmount : 0,
  };
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  status: string;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  items: Array<{
    productId: string;
    name: string;
    image: string;
    price: number;
    quantity: number;
    selectedOptions?: Record<string, string>;
  }>;
  subtotal: number;
  discountAmount: number;
  productsAmount: number;
  shippingFee: number;
  total: number;
  couponCode: string;
  productPaymentMethod: ProductPaymentMethod;
  shippingPaymentStatus: PaymentReviewStatus;
  productsPaymentStatus: ProductsPaymentStatus;
  transferSenderPhone: string;
  transferReference: string;
  shippingProofImage: string;
  productsProofImage?: string;
  walletNumberUsed: string;
  adminReviewNote?: string;
}

export function applyAdminTransferDecision(
  order: OrderRecord,
  decision: 'approve_shipping' | 'reject_shipping' | 'mark_products_paid' | 'set_status',
  payload?: { status?: string; note?: string; productsPaymentStatus?: ProductsPaymentStatus }
): OrderRecord {
  if (decision === 'approve_shipping') {
    return {
      ...order,
      shippingPaymentStatus: 'approved',
      status: ORDER_STATUS_LABELS.CONFIRMED_PREPARING,
      adminReviewNote: payload?.note !== undefined ? payload.note : order.adminReviewNote || '',
    };
  }
  if (decision === 'reject_shipping') {
    return {
      ...order,
      shippingPaymentStatus: 'rejected',
      status: ORDER_STATUS_LABELS.REJECTED,
      adminReviewNote: payload?.note || order.adminReviewNote || 'تعذر التحقق من إيصال تحويل رسوم التوصيل',
    };
  }
  if (decision === 'mark_products_paid') {
    return {
      ...order,
      productsPaymentStatus: payload?.productsPaymentStatus || 'paid',
    };
  }
  if (decision === 'set_status' && payload?.status) {
    return {
      ...order,
      status: payload.status,
      adminReviewNote: payload?.note !== undefined ? payload.note : order.adminReviewNote,
    };
  }
  return order;
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('يرجى اختيار ملف صورة صالح.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', 0.85));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.readAsDataURL(file);
  });
}
