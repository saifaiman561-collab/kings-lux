import {
  APP_VERSION,
  BRAND_IDENTITY_IMAGE,
  DEFAULT_STORE_DATA,
  StoreCmsData,
  StoreGeneralSettings,
  StoreProduct,
} from '../data/defaultStoreData';

export function parseSemverParts(version: unknown): [number, number, number] | null {
  const m = String(version ?? '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareSemver(a: unknown, b: unknown): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function pickHighestVersion(...versions: unknown[]): string {
  let best = parseSemverParts(APP_VERSION) ? APP_VERSION : '2.1.1';
  for (const candidate of versions) {
    const clean = String(candidate ?? '').trim().replace(/^v/i, '');
    if (parseSemverParts(clean) && compareSemver(clean, best) > 0) {
      best = clean;
    }
  }
  return best;
}

export function incrementSemanticVersion(
  currentVersion: unknown,
  floorVersion: string = APP_VERSION
): string {
  const highest = pickHighestVersion(currentVersion, floorVersion);
  const parts = parseSemverParts(highest) || [2, 1, 1];
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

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

const LEGACY_IDENTITY_RE =
  /ساعات|الساعات|عطور|العطور|العود|العنبر|تركيزات عطرية|مجوهرات|باقات الهدايا الملكية|كرت إهداء|cat-parfums|cat-watches|cat-gifts|cat-jewelry|cat-accessories|cat-limited/i;

function containsLegacyOffersTerm(text: unknown): boolean {
  return String(text || '').includes('العروض');
}

function containsLegacyIdentityTerm(text: unknown): boolean {
  return LEGACY_IDENTITY_RE.test(String(text || ''));
}

export function isValidImageUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return true;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/\s/.test(trimmed);
  }
  return false;
}

function sanitizeImageOrFallback(url: unknown, fallback: string): string {
  return isValidImageUrl(url) ? String(url).trim() : fallback;
}

function dedupeByKey<T>(items: T[], getKey: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = getKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function isUnfinishedPlaceholderBanner(bnr: {
  title?: unknown;
  subtitle?: unknown;
  linkType?: unknown;
  linkValue?: unknown;
}): boolean {
  const title = String(bnr.title || '').trim();
  const subtitle = String(bnr.subtitle || '').trim();
  const linkType = String(bnr.linkType || 'none');
  const linkValue = String(bnr.linkValue || '').trim();
  if (!title && !subtitle) return true;
  if (
    title === 'بانر جديد' &&
    (!subtitle || subtitle === 'وصف مختصر للبانر') &&
    (linkType === 'none' || !linkValue)
  ) {
    return true;
  }
  return false;
}

export function normalizeStoreCmsData(raw: unknown): StoreCmsData {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_STORE_DATA;
  }
  const src = raw as Partial<StoreCmsData>;
  const rawGen = (src.general || {}) as Partial<StoreGeneralSettings>;

  const mergedGeneral: StoreGeneralSettings = {
    storeName:
      typeof rawGen.storeName === 'string' && rawGen.storeName.trim()
        ? rawGen.storeName
        : DEFAULT_STORE_DATA.general.storeName,
    logoUrl: sanitizeImageOrFallback(rawGen.logoUrl, BRAND_IDENTITY_IMAGE),
    backgroundImageUrl: sanitizeImageOrFallback(rawGen.backgroundImageUrl, BRAND_IDENTITY_IMAGE),
    primaryGold:
      typeof rawGen.primaryGold === 'string' && rawGen.primaryGold.trim()
        ? rawGen.primaryGold
        : DEFAULT_STORE_DATA.general.primaryGold,
    accentMagenta:
      typeof rawGen.accentMagenta === 'string' && rawGen.accentMagenta.trim()
        ? rawGen.accentMagenta
        : DEFAULT_STORE_DATA.general.accentMagenta,
    surfaceColor:
      typeof rawGen.surfaceColor === 'string' && rawGen.surfaceColor.trim()
        ? rawGen.surfaceColor
        : DEFAULT_STORE_DATA.general.surfaceColor,
    bgColor:
      typeof rawGen.bgColor === 'string' && rawGen.bgColor.trim()
        ? rawGen.bgColor
        : DEFAULT_STORE_DATA.general.bgColor,
    searchPlaceholder:
      !rawGen.searchPlaceholder ||
      containsLegacyIdentityTerm(rawGen.searchPlaceholder) ||
      containsLegacyOffersTerm(rawGen.searchPlaceholder)
        ? DEFAULT_STORE_DATA.general.searchPlaceholder
        : rawGen.searchPlaceholder,
    whatsappNumber:
      !rawGen.whatsappNumber ||
      rawGen.whatsappNumber === '201099887766' ||
      rawGen.whatsappNumber === '01099887766'
        ? '201043974346'
        : rawGen.whatsappNumber,
    supportPhone:
      !rawGen.supportPhone || rawGen.supportPhone === '01099887766'
        ? '01043974346'
        : rawGen.supportPhone,
    vodafoneCashNumber:
      !rawGen.vodafoneCashNumber || rawGen.vodafoneCashNumber === '01099887766'
        ? '01043974346'
        : rawGen.vodafoneCashNumber,
    walletHolderName:
      typeof rawGen.walletHolderName === 'string' && rawGen.walletHolderName.trim()
        ? rawGen.walletHolderName
        : DEFAULT_STORE_DATA.general.walletHolderName,
    shippingFee:
      typeof rawGen.shippingFee === 'number' && Number.isFinite(rawGen.shippingFee)
        ? Math.max(0, rawGen.shippingFee)
        : DEFAULT_STORE_DATA.general.shippingFee,
    shippingText:
      typeof rawGen.shippingText === 'string' && rawGen.shippingText.trim()
        ? rawGen.shippingText
        : DEFAULT_STORE_DATA.general.shippingText,
    currency:
      typeof rawGen.currency === 'string' && rawGen.currency.trim()
        ? rawGen.currency
        : DEFAULT_STORE_DATA.general.currency,
    version: pickHighestVersion(rawGen.version, APP_VERSION),
    // Never store or expose admin passwords inside client/public CMS payloads
    adminPassword: '',
  };

  const rawBottomNav =
    Array.isArray(src.bottomNav) && src.bottomNav.length > 0
      ? src.bottomNav
      : DEFAULT_STORE_DATA.bottomNav;
  const cleanedBottomNav = dedupeByKey(
    rawBottomNav.filter(
      (item) =>
        item &&
        item.id &&
        item.title?.trim() &&
        item.id !== 'nav-offers' &&
        item.path !== '/offers' &&
        !containsLegacyOffersTerm(item.title) &&
        !containsLegacyIdentityTerm(item.title)
    ),
    (item) => item.id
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
  const cleanedHeaderIcons = dedupeByKey(
    rawHeaderIcons.filter(
      (item) =>
        item &&
        item.id &&
        item.title?.trim() &&
        item.path !== '/offers' &&
        !containsLegacyOffersTerm(item.title) &&
        !containsLegacyIdentityTerm(item.title)
    ),
    (item) => item.id
  ).map((item, idx) => ({ ...item, order: idx + 1 }));

  const hasLegacyCategories =
    !Array.isArray(src.categories) ||
    src.categories.length === 0 ||
    src.categories.some((c) => Boolean(c && c.id && LEGACY_CATEGORY_MAP[c.id]));
  const rawCategories = hasLegacyCategories ? DEFAULT_STORE_DATA.categories : src.categories!;
  const normalizedCategories = dedupeByKey(
    rawCategories.filter(
      (c) =>
        c &&
        c.id &&
        c.name?.trim() &&
        !LEGACY_CATEGORY_MAP[c.id] &&
        !containsLegacyIdentityTerm(c.name)
    ),
    (c) => c.id
  ).map((c, idx) => {
    const fallbackCatImg =
      DEFAULT_STORE_DATA.categories.find((d) => d.id === c.id)?.imageUrl ||
      DEFAULT_STORE_DATA.categories[0].imageUrl;
    return {
      ...c,
      imageUrl: sanitizeImageOrFallback(c.imageUrl, fallbackCatImg),
      order: idx + 1,
    };
  });
  const finalCategories =
    normalizedCategories.length > 0 ? normalizedCategories : DEFAULT_STORE_DATA.categories;
  const validCategoryIds = new Set(finalCategories.map((c) => c.id));

  const rawBanners = Array.isArray(src.banners) ? src.banners : DEFAULT_STORE_DATA.banners;
  const cleanedBanners = dedupeByKey(
    rawBanners
      .filter((bnr) => {
        if (!bnr || !bnr.id) return false;
        if (bnr.id === 'bnr-3' || bnr.linkValue === '/offers') return false;
        if (containsLegacyOffersTerm(bnr.title) || containsLegacyOffersTerm(bnr.subtitle)) {
          return false;
        }
        if (isUnfinishedPlaceholderBanner(bnr)) return false;
        // Drop custom legacy watch/perfume/gift banners while allowing bnr-1 / bnr-2 upgrade below
        if (
          bnr.id !== 'bnr-1' &&
          bnr.id !== 'bnr-2' &&
          (containsLegacyIdentityTerm(bnr.title) ||
            containsLegacyIdentityTerm(bnr.subtitle) ||
            containsLegacyIdentityTerm(bnr.linkValue))
        ) {
          return false;
        }
        return true;
      })
      .map((bnr) => {
        if (bnr.id === 'bnr-1' && containsLegacyIdentityTerm(`${bnr.title} ${bnr.subtitle}`)) {
          return { ...DEFAULT_STORE_DATA.banners[0] };
        }
        if (bnr.id === 'bnr-2' && containsLegacyIdentityTerm(`${bnr.title} ${bnr.subtitle}`)) {
          return { ...DEFAULT_STORE_DATA.banners[1] };
        }
        let nextLinkType = bnr.linkType;
        let nextLinkValue =
          bnr.linkType === 'category' && bnr.linkValue && LEGACY_CATEGORY_MAP[bnr.linkValue]
            ? LEGACY_CATEGORY_MAP[bnr.linkValue]
            : bnr.linkValue;
        if (nextLinkType === 'category' && (!nextLinkValue || !validCategoryIds.has(nextLinkValue))) {
          nextLinkType = 'route';
          nextLinkValue = '/categories';
        }
        return {
          ...bnr,
          imageUrl: sanitizeImageOrFallback(bnr.imageUrl, BRAND_IDENTITY_IMAGE),
          linkType: nextLinkType,
          linkValue: nextLinkValue,
        };
      }),
    (bnr) => bnr.id
  ).map((bnr, idx) => ({ ...bnr, order: idx + 1 }));

  const rawBlocks = Array.isArray(src.homeBlocks) ? src.homeBlocks : DEFAULT_STORE_DATA.homeBlocks;
  const cleanedBlocks = dedupeByKey(
    rawBlocks
      .filter(
        (blk) =>
          blk &&
          blk.id &&
          blk.id !== 'blk-sticky-essentials' &&
          blk.linkValue !== '/offers' &&
          !containsLegacyOffersTerm(blk.buttonText) &&
          !containsLegacyOffersTerm(blk.title)
      )
      .map((blk) => {
        const nextProductIds = Array.from(
          new Set(
            Array.isArray(blk.productIds)
              ? blk.productIds.filter((pid) => typeof pid === 'string' && pid && !LEGACY_DEMO_PRODUCT_IDS.has(pid))
              : []
          )
        );
        const normalizedBlockId =
          blk.id === 'blk-parfums-grid' ? 'blk-selected-grid' : blk.id;
        const defaultCounterpart = DEFAULT_STORE_DATA.homeBlocks.find(
          (d) => d.id === normalizedBlockId
        );
        if (
          defaultCounterpart &&
          (blk.id === 'blk-parfums-grid' ||
            containsLegacyIdentityTerm(blk.title) ||
            containsLegacyIdentityTerm(blk.subtitle) ||
            containsLegacyIdentityTerm(blk.linkValue))
        ) {
          return {
            ...defaultCounterpart,
            productIds: nextProductIds,
          };
        }
        const rawCatId =
          blk.categoryId && LEGACY_CATEGORY_MAP[blk.categoryId]
            ? LEGACY_CATEGORY_MAP[blk.categoryId]
            : blk.categoryId;
        const safeCatId = rawCatId && validCategoryIds.has(rawCatId)
          ? rawCatId
          : DEFAULT_STORE_DATA.categories[0].id;
        let nextLinkType = blk.linkType;
        let nextLinkValue =
          blk.linkValue === '/offers'
            ? '/categories'
            : blk.linkType === 'category' && blk.linkValue && LEGACY_CATEGORY_MAP[blk.linkValue]
              ? LEGACY_CATEGORY_MAP[blk.linkValue]
              : blk.linkValue;
        if (nextLinkType === 'category' && (!nextLinkValue || !validCategoryIds.has(nextLinkValue))) {
          nextLinkType = 'route';
          nextLinkValue = '/categories';
        }
        return {
          ...blk,
          id: normalizedBlockId,
          imageUrl: blk.imageUrl ? sanitizeImageOrFallback(blk.imageUrl, '') : '',
          productSource:
            (blk.productSource as string) === 'offers' ? 'selected' : blk.productSource,
          linkType: nextLinkType,
          linkValue: nextLinkValue,
          categoryId: safeCatId,
          productIds: nextProductIds,
        };
      }),
    (blk) => blk.id
  ).map((blk, idx) => ({ ...blk, order: idx + 1 }));

  const mergedGift = { ...DEFAULT_STORE_DATA.giftModal, ...(src.giftModal || {}) };
  mergedGift.topImageUrl = sanitizeImageOrFallback(mergedGift.topImageUrl, BRAND_IDENTITY_IMAGE);
  mergedGift.giftImageUrl = sanitizeImageOrFallback(
    mergedGift.giftImageUrl,
    DEFAULT_STORE_DATA.giftModal.giftImageUrl
  );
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
  const cleanedStaticPages = dedupeByKey(
    rawStaticPages.filter((pg) => pg && pg.slug?.trim() && pg.title?.trim()),
    (pg) => pg.slug
  ).map((pg) => {
    const defPage = DEFAULT_STORE_DATA.staticPages.find((d) => d.slug === pg.slug);
    if (!defPage) return pg;
    if (pg.slug === 'about' && containsLegacyIdentityTerm(pg.content)) {
      return defPage;
    }
    if (pg.slug === 'return_policy' && String(pg.content || '').includes('14 يوماً')) {
      return defPage;
    }
    if (pg.slug === 'faq' && !String(pg.content || '').includes('18')) {
      return defPage;
    }
    if (
      (pg.slug === 'privacy' || pg.slug === 'contact') &&
      (String(pg.content || '').includes('تحسين تجربتك داخل ا') || !String(pg.content || '').trim())
    ) {
      return defPage;
    }
    return pg;
  });

  const rawHomeSections =
    Array.isArray(src.homeSections) && src.homeSections.length > 0
      ? dedupeByKey(
          src.homeSections.filter((s) => s && (s.id === 'header' || s.id === 'banners' || s.id === 'categories')),
          (s) => s.id
        )
      : DEFAULT_STORE_DATA.homeSections;

  return {
    general: mergedGeneral,
    cardVisibility: { ...DEFAULT_STORE_DATA.cardVisibility, ...(src.cardVisibility || {}) },
    homeSections:
      rawHomeSections.length > 0 ? rawHomeSections : DEFAULT_STORE_DATA.homeSections,
    bottomNav: normalizedBottomNav,
    headerIcons: cleanedHeaderIcons,
    banners: cleanedBanners.length > 0 ? cleanedBanners : [DEFAULT_STORE_DATA.banners[0]],
    categories: finalCategories,
    homeBlocks: cleanedBlocks,
    products: Array.isArray(src.products) ? src.products : [],
    staticPages: cleanedStaticPages,
    giftModal: mergedGift,
    accountGroups: Array.isArray(src.accountGroups)
      ? dedupeByKey(src.accountGroups.filter((g) => g && g.id && g.title?.trim()), (g) => g.id)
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
