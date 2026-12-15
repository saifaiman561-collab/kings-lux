import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STORE_DATA } from '../data/defaultStoreData';
import {
  ORDER_STATUS_LABELS,
  applyAdminTransferDecision,
  calculateOrderPaymentBreakdown,
  compareSemver,
  computeProductDiscount,
  deleteCmsEntry,
  evaluateCartCoupon,
  formatPrice,
  formatWhatsAppWaMeUrl,
  incrementSemanticVersion,
  normalizeAdminPasscode,
  normalizeStoreCmsData,
  pickHighestVersion,
  promoteImageToPrimary,
  reorderListByIndex,
  sanitizeExternalUrl,
  searchStoreProducts,
  sortProducts,
} from './cmsLogic';

import type { StoreProduct } from '../data/defaultStoreData';

const SAMPLE_PRODUCTS: StoreProduct[] = [
  {
    id: 'test-couples-1',
    name: 'لعبة زوجية رومانسية فاخرة',
    description: 'طقم ألعاب زوجية خاص بالمتزوجين',
    images: ['https://example.com/couples-1.webp', 'https://example.com/couples-2.webp'],
    categoryId: 'cat-couples-games',
    price: 8950,
    originalPrice: 11200,
    discountPercent: 20,
    couponCode: 'KING10',
    couponPrice: 8055,
    rating: 4.9,
    reviewsCount: 128,
    featured: true,
    visible: true,
    stock: 12,
    options: [{ name: 'اللون', values: ['ذهبي'] }],
    createdAt: 1733500000006,
  },
  {
    id: 'test-lingerie-1',
    name: 'لانجيري حريري فاخر أسود',
    description: 'خامة ناعمة وتصميم أنيق',
    images: ['https://example.com/lingerie-1.webp'],
    categoryId: 'cat-lingerie',
    price: 2850,
    originalPrice: 3600,
    discountPercent: 21,
    couponCode: 'ROYAL15',
    couponPrice: 2420,
    rating: 4.8,
    reviewsCount: 94,
    featured: true,
    visible: true,
    stock: 18,
    options: [],
    createdAt: 1733500000005,
  },
];

test('DEFAULT_STORE_DATA ships with zero demo products and unified 50 EGP shipping fee', () => {
  assert.deepEqual(DEFAULT_STORE_DATA.products, []);
  assert.equal(DEFAULT_STORE_DATA.general.shippingFee, 50);
});

test('formatPrice and computeProductDiscount calculate values accurately', () => {
  assert.equal(formatPrice(8950, 'ج.م'), '8,950 ج.م');
  assert.equal(computeProductDiscount(800, 1000), 20);
  assert.equal(computeProductDiscount(1000, 0, 15), 15);
  assert.equal(computeProductDiscount(1000, 900, 0), 0);
});

test('reorderListByIndex reorders items and updates order property cleanly', () => {
  const input = [
    { id: 'a', order: 1 },
    { id: 'b', order: 2 },
    { id: 'c', order: 3 },
  ];
  const moved = reorderListByIndex(input, 0, 2);
  assert.deepEqual(
    moved.map((x) => `${x.id}:${x.order}`),
    ['b:1', 'c:2', 'a:3']
  );
  // Out-of-bounds returns original reference
  assert.equal(reorderListByIndex(input, -1, 1), input);
});

test('sortProducts sorts by newest, price_asc, price_desc, and discount', () => {
  const asc = sortProducts(SAMPLE_PRODUCTS, 'price_asc');
  assert.ok(asc[0].price <= asc[1].price);

  const desc = sortProducts(SAMPLE_PRODUCTS, 'price_desc');
  assert.ok(desc[0].price >= desc[1].price);

  const disc = sortProducts(SAMPLE_PRODUCTS, 'discount');
  const d0 = computeProductDiscount(disc[0].price, disc[0].originalPrice, disc[0].discountPercent);
  const dLast = computeProductDiscount(
    disc[disc.length - 1].price,
    disc[disc.length - 1].originalPrice,
    disc[disc.length - 1].discountPercent
  );
  assert.ok(d0 >= dLast);
});

test('searchStoreProducts matches name, description, category name, and coupon code', () => {
  const { categories } = DEFAULT_STORE_DATA;
  const byCat = searchStoreProducts(SAMPLE_PRODUCTS, categories, 'لانجيري');
  assert.ok(byCat.length >= 1);

  const byCoupon = searchStoreProducts(SAMPLE_PRODUCTS, categories, 'KING10');
  assert.equal(byCoupon.length, 1);
  assert.equal(byCoupon[0].id, 'test-couples-1');
});

test('evaluateCartCoupon applies product-specific coupons and gift modal percent coupons', () => {
  const watch = SAMPLE_PRODUCTS[0]; // price 8950, couponCode KING10, couponPrice 8055
  const giftMatch = evaluateCartCoupon(
    [{ product: watch, quantity: 1 }],
    'royal15',
    DEFAULT_STORE_DATA.giftModal
  );
  assert.equal(giftMatch.valid, true);
  assert.equal(giftMatch.appliedCode, 'ROYAL15');
  assert.equal(giftMatch.discountAmount, Math.round((8950 * 15) / 100));

  const prodMatch = evaluateCartCoupon([{ product: watch, quantity: 2 }], 'KING10');
  assert.equal(prodMatch.valid, true);
  assert.equal(prodMatch.discountAmount, (8950 - 8055) * 2);

  const invalid = evaluateCartCoupon([{ product: watch, quantity: 1 }], 'NOPE');
  assert.equal(invalid.valid, false);
  assert.equal(invalid.discountAmount, 0);
});

test('normalizeStoreCmsData safely merges partial imports with default schema and empty products', () => {
  const merged = normalizeStoreCmsData({
    general: { storeName: 'CUSTOM LUX', shippingFee: 40 },
    texts: { add_to_cart: 'اشترِ الآن' },
  });
  assert.equal(merged.general.storeName, 'CUSTOM LUX');
  assert.equal(merged.general.shippingFee, 40);
  assert.equal(merged.texts.add_to_cart, 'اشترِ الآن');
  assert.ok(merged.bottomNav.length >= 5);
  assert.deepEqual(merged.products, []);

  const withEmptyPages = normalizeStoreCmsData({ staticPages: [] });
  assert.deepEqual(withEmptyPages.staticPages, []);
});

test('deleteCmsEntry removes products, banners, static pages, and static page content cleanly', () => {
  const testStore = {
    ...DEFAULT_STORE_DATA,
    products: SAMPLE_PRODUCTS,
    homeBlocks: DEFAULT_STORE_DATA.homeBlocks.map((b, i) =>
      i === 0 ? { ...b, productIds: [SAMPLE_PRODUCTS[0].id] } : b
    ),
  };
  const firstProd = SAMPLE_PRODUCTS[0];
  const afterProdDelete = deleteCmsEntry(testStore, {
    type: 'product',
    id: firstProd.id,
  });
  assert.equal(
    afterProdDelete.products.some((p) => p.id === firstProd.id),
    false
  );
  assert.equal(
    afterProdDelete.homeBlocks.some((b) => (b.productIds || []).includes(firstProd.id)),
    false
  );

  const firstBanner = DEFAULT_STORE_DATA.banners[0];
  const afterBannerDelete = deleteCmsEntry(testStore, {
    type: 'banner',
    id: firstBanner.id,
  });
  assert.equal(
    afterBannerDelete.banners.some((b) => b.id === firstBanner.id),
    false
  );
  assert.deepEqual(
    afterBannerDelete.banners.map((b) => b.order),
    afterBannerDelete.banners.map((_, idx) => idx + 1)
  );

  const firstPage = DEFAULT_STORE_DATA.staticPages[0];
  const afterContentClear = deleteCmsEntry(testStore, {
    type: 'staticPageContent',
    id: firstPage.slug,
  });
  const clearedPage = afterContentClear.staticPages.find((p) => p.slug === firstPage.slug);
  assert.ok(clearedPage);
  assert.equal(clearedPage.content, '');

  const afterPageDelete = deleteCmsEntry(testStore, {
    type: 'staticPage',
    id: firstPage.slug,
  });
  assert.equal(
    afterPageDelete.staticPages.some((p) => p.slug === firstPage.slug),
    false
  );
});

test('calculateOrderPaymentBreakdown keeps product payment separated from delivery fee for COD and Vodafone Cash', () => {
  const cod = calculateOrderPaymentBreakdown(2000, 200, 75, 'cod');
  assert.equal(cod.productsAmount, 1800);
  assert.equal(cod.shippingFee, 75);
  assert.equal(cod.dueUpfrontShipping, 75);
  assert.equal(cod.dueOnDeliveryProducts, 1800);
  assert.equal(cod.dueViaWalletProducts, 0);
  assert.equal(cod.total, 1875);

  const vc = calculateOrderPaymentBreakdown(2000, 200, 75, 'vodafone_cash');
  assert.equal(vc.productsAmount, 1800);
  assert.equal(vc.shippingFee, 75);
  assert.equal(vc.dueUpfrontShipping, 75);
  assert.equal(vc.dueOnDeliveryProducts, 0);
  assert.equal(vc.dueViaWalletProducts, 1800);
  assert.equal(vc.total, 1875);
});

test('applyAdminTransferDecision transitions orders cleanly between review, confirmation, and rejection', () => {
  const sampleOrder = {
    id: 'KL-12345',
    createdAt: '2026-12-09',
    status: ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW,
    customerName: 'سيف',
    customerPhone: '01012345678',
    city: 'القاهرة',
    address: 'مدينة نصر',
    items: [],
    subtotal: 1000,
    discountAmount: 0,
    productsAmount: 1000,
    shippingFee: 75,
    total: 1075,
    couponCode: '',
    productPaymentMethod: 'vodafone_cash' as const,
    shippingPaymentStatus: 'pending_review' as const,
    productsPaymentStatus: 'awaiting_payment' as const,
    transferSenderPhone: '01012345678',
    transferReference: 'REF-1',
    shippingProofImage: 'data:image/webp;base64,test',
    walletNumberUsed: '01099887766',
  };

  const approved = applyAdminTransferDecision(sampleOrder, 'approve_shipping', {
    note: 'تم التحقق من التحويل',
  });
  assert.equal(approved.shippingPaymentStatus, 'approved');
  assert.equal(approved.status, ORDER_STATUS_LABELS.CONFIRMED_PREPARING);
  assert.equal(approved.adminReviewNote, 'تم التحقق من التحويل');

  const productsPaid = applyAdminTransferDecision(approved, 'mark_products_paid');
  assert.equal(productsPaid.productsPaymentStatus, 'paid');

  const rejected = applyAdminTransferDecision(sampleOrder, 'reject_shipping', {
    note: 'الصورة غير واضحة',
  });
  assert.equal(rejected.shippingPaymentStatus, 'rejected');
  assert.equal(rejected.status, ORDER_STATUS_LABELS.REJECTED);
  assert.equal(rejected.adminReviewNote, 'الصورة غير واضحة');
});

test('promoteImageToPrimary moves selected image to index 0 without dropping other images', () => {
  const imgs = ['img-a', 'img-b', 'img-c', 'img-d'];
  assert.deepEqual(promoteImageToPrimary(imgs, 2), ['img-c', 'img-a', 'img-b', 'img-d']);
  assert.equal(promoteImageToPrimary(imgs, 0), imgs);
  assert.equal(promoteImageToPrimary(imgs, 9), imgs);
  assert.equal(promoteImageToPrimary(imgs, -1), imgs);
});

test('normalizeAdminPasscode converts Arabic-Indic digits and client CMS never exposes adminPassword', () => {
  assert.equal(DEFAULT_STORE_DATA.general.adminPassword, '');
  assert.equal(normalizeAdminPasscode('١٩١٩٩١'), '191991');
  assert.equal(normalizeAdminPasscode(' 191991 '), '191991');

  const migrated = normalizeStoreCmsData({
    general: { adminPassword: '1234', version: '2.0.0' },
  });
  assert.equal(migrated.general.adminPassword, '');
  assert.equal(migrated.general.version, '2.1.1');
});

test('formatWhatsAppWaMeUrl redirects Egyptian and international numbers accurately to 01043974346', () => {
  assert.equal(DEFAULT_STORE_DATA.general.whatsappNumber, '201043974346');
  assert.equal(DEFAULT_STORE_DATA.general.supportPhone, '01043974346');
  assert.equal(formatWhatsAppWaMeUrl('01043974346'), 'https://wa.me/201043974346');
  assert.equal(formatWhatsAppWaMeUrl('٠١٠٤٣٩٧٤٣٤٦'), 'https://wa.me/201043974346');
  assert.equal(formatWhatsAppWaMeUrl('+20 104 397 4346'), 'https://wa.me/201043974346');
  assert.equal(formatWhatsAppWaMeUrl(''), 'https://wa.me/201043974346');

  const upgraded = normalizeStoreCmsData({
    general: {
      whatsappNumber: '201099887766',
      supportPhone: '01099887766',
      vodafoneCashNumber: '01099887766',
    },
  });
  assert.equal(upgraded.general.whatsappNumber, '201043974346');
  assert.equal(upgraded.general.supportPhone, '01043974346');
  assert.equal(upgraded.general.vodafoneCashNumber, '01043974346');
  assert.equal(DEFAULT_STORE_DATA.general.vodafoneCashNumber, '01043974346');
});

test('sanitizeExternalUrl accepts safe schemes and blocks javascript/data URIs', () => {
  assert.equal(sanitizeExternalUrl('https://kingslux.store/promo'), 'https://kingslux.store/promo');
  assert.equal(sanitizeExternalUrl('tel:+201043974346'), 'tel:+201043974346');
  assert.equal(sanitizeExternalUrl('mailto:info@kingslux.store'), 'mailto:info@kingslux.store');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeExternalUrl('not-a-valid-url'), '');
});

test('adult store structure enforces exact 6 categories, removes Offers, and centers WhatsApp in BottomNav', () => {
  assert.deepEqual(
    DEFAULT_STORE_DATA.categories.map((c) => c.name),
    [
      'الألعاب الزوجية',
      'دمية وأعضاء',
      'ألعاب عضوية للاستمناء',
      'لانجيري',
      'منشطات جنسية',
      'مزلقات لزيادة المتعة',
    ]
  );

  const centerItem = DEFAULT_STORE_DATA.bottomNav.find((n) => n.isCenter);
  assert.ok(centerItem);
  assert.equal(centerItem?.id, 'nav-whatsapp');
  assert.equal(centerItem?.title, 'تواصل عبر واتساب');
  assert.equal(
    DEFAULT_STORE_DATA.bottomNav.some((n) => n.path === '/offers' || n.title.includes('العروض')),
    false
  );

  const migrated = normalizeStoreCmsData({
    bottomNav: [
      { id: 'nav-home', title: 'الرئيسية', icon: 'home', path: '/', order: 1, visible: true, badgeColor: '#F0C14B', isCenter: false },
      { id: 'nav-cart', title: 'السلة', icon: 'bag', path: '/cart', order: 2, visible: true, badgeColor: '#FF1744', isCenter: false },
      { id: 'nav-offers', title: 'العروض', icon: 'flame', path: '/offers', order: 3, visible: true, badgeColor: '#FF2D78', isCenter: true },
      { id: 'nav-account', title: 'حسابي', icon: 'user', path: '/account', order: 4, visible: true, badgeColor: '#F0C14B', isCenter: false },
    ],
    categories: [{ id: 'cat-watches', name: 'الساعات الفاخرة', imageUrl: 'x', order: 1, visible: true }],
  });

  assert.equal(
    migrated.bottomNav.some((n) => n.path === '/offers' || n.title.includes('العروض')),
    false
  );
  const migratedCenter = migrated.bottomNav.find((n) => n.isCenter);
  assert.equal(migratedCenter?.id, 'nav-whatsapp');
  assert.equal(migratedCenter?.title, 'تواصل عبر واتساب');
  assert.equal(migrated.categories.length, 6);
  assert.equal(migrated.categories[0].name, 'الألعاب الزوجية');
  assert.equal(migrated.categories[5].name, 'مزلقات لزيادة المتعة');
});

test('v2.1.1 cleanup removes legacy oud/perfume/gift banners, unfinished placeholders, broken links, and duplicates', () => {
  const dirtyPayload = {
    general: {
      version: '2.1.0',
      logoUrl: 'not-a-valid-image-url',
      unusedLegacyFlag: true,
    },
    banners: [
      {
        id: 'bnr-1',
        title: 'KINGS LUX — للبالغين فوق 18 عاماً',
        subtitle: 'تشكيلة خاصة',
        imageUrl: '/assets/aistudio/file_00000000b0fc81f48afd5dd0de5077ed_5682389a.png',
        linkType: 'category',
        linkValue: 'cat-couples-games',
        durationMs: 4500,
        order: 1,
        visible: true,
      },
      {
        id: 'bnr-2',
        title: 'ليالي العود والعنبر',
        subtitle: 'تركيزات عطرية عالية الثبات وتغليف هدايا مذهب',
        imageUrl: 'data:image/jpeg;base64,old',
        linkType: 'category',
        linkValue: 'cat-parfums',
        durationMs: 4500,
        order: 2,
        visible: true,
      },
      {
        id: 'bnr-1797061934419',
        title: 'بانر جديد',
        subtitle: 'وصف مختصر للبانر',
        imageUrl: '/assets/aistudio/file_00000000b0fc81f48afd5dd0de5077ed_5682389a.png',
        linkType: 'none',
        linkValue: '',
        durationMs: 4500,
        order: 3,
        visible: true,
      },
      {
        id: 'bnr-1',
        title: 'Duplicate Banner',
        subtitle: 'dup',
        imageUrl: 'broken',
        linkType: 'none',
        linkValue: '',
        durationMs: 4500,
        order: 4,
        visible: true,
      },
    ],
    homeBlocks: [
      {
        id: 'blk-mid-banner',
        type: 'full_banner',
        title: 'باقات الهدايا الملكية',
        subtitle: 'تغليف مخملي فاخر مع كرت إهداء خاص',
        buttonText: 'استكشف',
        imageUrl: 'bad-url',
        linkType: 'category',
        linkValue: 'cat-gifts',
        productSource: 'selected',
        categoryId: 'cat-gifts',
        productIds: ['prd-watch-1', 'prd-valid-1', 'prd-valid-1'],
        bgTone: 'gold',
        order: 1,
        visible: true,
      },
      {
        id: 'blk-parfums-grid',
        type: 'product_grid',
        title: 'تشكيلة المتجر المختارة',
        subtitle: 'أسعار محدثة',
        buttonText: 'عرض',
        imageUrl: '',
        linkType: 'category',
        linkValue: 'cat-parfums',
        productSource: 'selected',
        categoryId: 'cat-lingerie',
        productIds: [],
        bgTone: 'black',
        order: 2,
        visible: true,
      },
    ],
  };

  const cleaned = normalizeStoreCmsData(dirtyPayload);
  assert.equal(cleaned.general.version, '2.1.1');
  assert.equal('unusedLegacyFlag' in cleaned.general, false);
  assert.ok(cleaned.general.logoUrl.startsWith('/'));
  assert.equal(cleaned.banners.length, 2);
  assert.equal(cleaned.banners[1].id, 'bnr-2');
  assert.equal(cleaned.banners[1].title.includes('العطور') || cleaned.banners[1].title.includes('العود'), false);
  assert.equal(cleaned.banners.some((b) => b.id === 'bnr-1797061934419'), false);
  assert.equal(cleaned.homeBlocks.some((b) => b.id === 'blk-parfums-grid'), false);
  const midBlock = cleaned.homeBlocks.find((b) => b.id === 'blk-mid-banner');
  assert.ok(midBlock);
  assert.equal(midBlock?.title.includes('الهدايا الملكية'), false);
  assert.deepEqual(midBlock?.productIds, ['prd-valid-1']);
  assert.equal(cleaned.homeBlocks.find((b) => b.id === 'blk-selected-grid')?.linkValue, '/categories');
});

test('semantic version helpers compare, preserve higher remote versions, and auto-increment cleanly', () => {
  assert.equal(compareSemver('2.1.2', '2.1.1'), 1);
  assert.equal(compareSemver('2.1.0', '2.1.1'), -1);
  assert.equal(pickHighestVersion('2.1.0', '2.1.3', '2.1.1'), '2.1.3');
  assert.equal(incrementSemanticVersion('2.1.1', '2.1.1'), '2.1.2');
  assert.equal(incrementSemanticVersion('2.1.4', '2.1.1'), '2.1.5');
  assert.equal(incrementSemanticVersion('2.0.0', '2.1.1'), '2.1.2');

  const preservedHigher = normalizeStoreCmsData({ general: { version: '2.1.5' } });
  assert.equal(preservedHigher.general.version, '2.1.5');
});



