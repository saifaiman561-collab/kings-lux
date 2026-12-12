import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_PRODUCTS,
  FIXED_SHIPPING_FEE,
  buildFirestorePrefixRange,
  filterProductsByNameOrDescription,
  filterAndSortProducts,
  addItemToCart,
  updateCartItemQuantity,
  calculateCartTotals,
  validateCheckoutForm,
  validateProductInventoryInput,
  computeInventoryStats,
  validateProductImageFile,
  buildProductStoragePath,
  computeExplodedOffset,
  validateAttendanceLogInput,
  computeAttendanceStats,
  validateAdminDocumentFile,
  validateFileLogInput,
  buildAdminFileStoragePath,
  formatFileSize,
  buildAttendanceCsv,
  buildFileLogsCsv,
} from './storeLogic';

test('buildFirestorePrefixRange and filterProductsByNameOrDescription match name and description', () => {
  assert.equal(buildFirestorePrefixRange('   '), null);
  const range = buildFirestorePrefixRange('ساعة');
  assert.deepEqual(range, { start: 'ساعة', end: 'ساعة\uf8ff' });

  const byName = filterProductsByNameOrDescription(INITIAL_PRODUCTS, 'رويال كرونوغراف');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].id, 'royal-chronograph-01');

  const byDesc = filterProductsByNameOrDescription(INITIAL_PRODUCTS, 'الزعفران الإيراني');
  assert.equal(byDesc.length, 1);
  assert.equal(byDesc[0].id, 'obsidian-parfum-02');
});

test('filterAndSortProducts filters by category and search query accurately', () => {
  const watches = filterAndSortProducts(INITIAL_PRODUCTS, { category: 'watches' });
  assert.equal(watches.length, 2);
  assert.ok(watches.every((p) => p.category === 'watches'));

  const searched = filterAndSortProducts(INITIAL_PRODUCTS, { searchQuery: 'أوبسيديان' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'obsidian-parfum-02');
});

test('filterAndSortProducts sorts ascending and descending by price', () => {
  const asc = filterAndSortProducts(INITIAL_PRODUCTS, { sortBy: 'price-asc' });
  assert.ok(asc[0].price <= asc[1].price);
  assert.ok(asc[asc.length - 2].price <= asc[asc.length - 1].price);

  const desc = filterAndSortProducts(INITIAL_PRODUCTS, { sortBy: 'price-desc' });
  assert.ok(desc[0].price >= desc[1].price);
});

test('addItemToCart and calculateCartTotals compute subtotal and fixed 50 EGP COD shipping fee', () => {
  const watch = INITIAL_PRODUCTS[0]; // price 18500
  const parfum = INITIAL_PRODUCTS[1]; // price 4200

  let cart = addItemToCart([], watch, 'royal-gold', 1);
  cart = addItemToCart(cart, watch, 'royal-gold', 1); // increments existing item to 2
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);

  cart = addItemToCart(cart, parfum, 'obsidian-noir', 1);
  assert.equal(cart.length, 2);

  const totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 18500 * 2 + 4200);
  assert.equal(totals.shippingFee, FIXED_SHIPPING_FEE);
  assert.equal(totals.shippingFee, 50);
  assert.equal(totals.totalAmount, totals.subtotal + 50);
});

test('updateCartItemQuantity removes item when quantity drops to 0', () => {
  const watch = INITIAL_PRODUCTS[0];
  let cart = addItemToCart([], watch, 'royal-gold', 2);
  cart = updateCartItemQuantity(cart, watch.id, 'royal-gold', 0);
  assert.equal(cart.length, 0);
  assert.equal(calculateCartTotals(cart).shippingFee, 0);
});

test('validateCheckoutForm enforces customerName, customerPhone, shippingAddress, and 18+ age confirmation', () => {
  const invalidResult = validateCheckoutForm({
    customerName: 'أ',
    customerPhone: '123',
    shippingAddress: 'قصر',
    ageConfirmed: false,
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.customerName);
  assert.ok(invalidResult.errors.customerPhone);
  assert.ok(invalidResult.errors.shippingAddress);
  assert.ok(invalidResult.errors.ageConfirmed);

  const validResult = validateCheckoutForm({
    customerName: 'سيف أيمن الملكي',
    customerPhone: '01098765432',
    shippingAddress: 'القاهرة الجديدة، حي النرجس، فيلا 24، التجمع الخامس',
    ageConfirmed: true,
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, {});
});

test('computeExplodedOffset interpolates 3D part separation vectors accurately', () => {
  const start = computeExplodedOffset([0, 1.2, 0], [0, 0.8, 0.4], 0);
  assert.deepEqual(start, [0, 1.2, 0]);

  const half = computeExplodedOffset([0, 1.2, 0], [0, 0.8, 0.4], 0.5);
  assert.deepEqual(half, [0, 1.6, 0.2]);

  const full = computeExplodedOffset([0, 1.2, 0], [0, 0.8, 0.4], 1.5);
  assert.deepEqual(full, [0, 2.0, 0.4]);
});

test('validateProductInventoryInput and computeInventoryStats validate and summarize CRUD inventory', () => {
  const bad = validateProductInventoryInput({
    name: 'س',
    category: 'watches',
    price: 0,
    stock: -1,
    description: 'قصير',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.price);
  assert.ok(bad.errors.stock);
  assert.ok(bad.errors.description);

  const good = validateProductInventoryInput({
    name: 'ساعة توربيون ملكية',
    category: 'watches',
    price: 18500,
    stock: 4,
    description: 'ساعة فاخرة مصنوعة من التيتانيوم والذهب عيار 24.',
  });
  assert.equal(good.valid, true);

  const stats = computeInventoryStats(INITIAL_PRODUCTS);
  assert.equal(stats.totalSkus, INITIAL_PRODUCTS.length);
  assert.ok(stats.totalUnits > 0);
  assert.ok(stats.totalValuation > 0);
});

test('validateProductImageFile and buildProductStoragePath validate image uploads and build Storage paths', () => {
  assert.equal(validateProductImageFile(null).valid, false);
  assert.equal(
    validateProductImageFile({ name: 'doc.pdf', size: 1024, type: 'application/pdf' }).valid,
    false
  );
  assert.equal(
    validateProductImageFile({ name: 'huge.png', size: 9 * 1024 * 1024, type: 'image/png' }).valid,
    false
  );
  assert.equal(
    validateProductImageFile({ name: 'watch.png', size: 120000, type: 'image/png' }).valid,
    true
  );

  const storagePath = buildProductStoragePath('royal watch #1.png', 1700000000000);
  assert.equal(storagePath, 'products/1700000000000-royal_watch__1.png');
});

test('validateAttendanceLogInput and computeAttendanceStats validate and summarize shift logs', () => {
  const invalid = validateAttendanceLogInput({
    staffName: 'م',
    roleTitle: 'أ',
    date: '2026/11/07',
    checkInTime: '',
    status: 'حاضر',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.staffName);
  assert.ok(invalid.errors.roleTitle);
  assert.ok(invalid.errors.date);
  assert.ok(invalid.errors.checkInTime);

  const valid = validateAttendanceLogInput({
    staffName: 'أحمد منصور',
    roleTitle: 'أمين المخزن الرئيسي',
    date: '2026-12-04',
    checkInTime: '09:00',
    checkOutTime: '',
    status: 'حاضر',
    notes: 'استلام شحنة ساعات جديدة',
  });
  assert.equal(valid.valid, true);

  const stats = computeAttendanceStats([
    {
      id: 'att-1',
      staffName: 'أحمد منصور',
      roleTitle: 'أمين المخزن',
      date: '2026-12-04',
      checkInTime: '09:00',
      checkOutTime: '',
      status: 'حاضر',
      notes: '',
      authorId: 'admin',
    },
    {
      id: 'att-2',
      staffName: 'سارة كريم',
      roleTitle: 'خدمة العملاء',
      date: '2026-12-04',
      checkInTime: '09:30',
      checkOutTime: '17:00',
      status: 'انصراف',
      notes: '',
      authorId: 'admin',
    },
  ]);
  assert.equal(stats.totalRecords, 2);
  assert.equal(stats.presentCount, 1);
  assert.equal(stats.checkedOutCount, 1);

  const csv = buildAttendanceCsv([
    {
      id: 'att-1',
      staffName: 'أحمد منصور',
      roleTitle: 'أمين المخزن',
      date: '2026-12-04',
      checkInTime: '09:00',
      checkOutTime: '',
      status: 'حاضر',
      notes: 'مناوبة صباحية',
      authorId: 'admin',
    },
  ]);
  assert.ok(csv.includes('أحمد منصور'));
  assert.ok(csv.includes('2026-12-04'));
});

test('validateAdminDocumentFile, validateFileLogInput, buildAdminFileStoragePath, and buildFileLogsCsv work accurately', () => {
  assert.equal(validateAdminDocumentFile(null).valid, false);
  assert.equal(
    validateAdminDocumentFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }).valid,
    false
  );
  assert.equal(
    validateAdminDocumentFile({ name: 'huge.zip', size: 20 * 1024 * 1024, type: 'application/zip' }).valid,
    false
  );
  assert.equal(
    validateAdminDocumentFile({ name: 'invoice.pdf', size: 256000, type: 'application/pdf' }).valid,
    true
  );

  assert.equal(
    validateFileLogInput({ fileName: 'بوليصة شحن', category: 'مستند شحن' }, false).valid,
    false
  );
  assert.equal(
    validateFileLogInput({ fileName: 'بوليصة شحن', category: 'مستند شحن' }, true).valid,
    true
  );

  assert.equal(
    buildAdminFileStoragePath('shipping manifest #12.pdf', 1700000000000),
    'admin-files/1700000000000-shipping_manifest__12.pdf'
  );
  assert.equal(formatFileSize(1536), '1.5 KB');

  const csv = buildFileLogsCsv([
    {
      id: 'file-1',
      fileName: 'بوليصة شحن #401',
      category: 'مستند شحن',
      fileType: 'application/pdf',
      fileSize: 204800,
      storagePath: 'admin-files/doc.pdf',
      downloadUrl: 'https://example.com/doc.pdf',
      uploadedBy: 'saifaiman561@gmail.com',
      relatedNote: 'طلب KL-1001',
      authorId: 'admin',
    },
  ]);
  assert.ok(csv.includes('بوليصة شحن #401'));
  assert.ok(csv.includes('مستند شحن'));
});

test('discount helpers, multi-image normalization, stock caps, wallet validation, and analytics work accurately', async () => {
  const mod = await import('./storeLogic');

  assert.equal(mod.hasActiveDiscount({ price: 18500, originalPrice: 22500 }), true);
  assert.equal(mod.hasActiveDiscount({ price: 5000, originalPrice: 0 }), false);
  assert.equal(mod.computeDiscountPercent(18500, 22500), 18);

  const imgs = mod.normalizeProductImages('https://example.com/1.jpg', [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    ' https://example.com/3.jpg ',
  ]);
  assert.deepEqual(imgs, [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
  ]);

  const outOfStockProd = { ...INITIAL_PRODUCTS[0], id: 'oos-1', stock: 0 };
  assert.equal(addItemToCart([], outOfStockProd, 'royal-gold', 1).length, 0);

  const stockCheck = mod.validateCartStock(
    [{ productId: 'oos-1', name: 'ساعة', subtitle: '', category: 'watches', price: 1000, shippingFee: 50, modelType: 'chronograph', selectedFinish: 'royal-gold', quantity: 1 }],
    [outOfStockProd]
  );
  assert.equal(stockCheck.valid, false);
  assert.equal(stockCheck.issues.length, 1);

  assert.equal(mod.validateWalletPhone('01099887766').valid, true);
  assert.equal(mod.validateWalletPhone('12345').valid, false);

  const badTransfer = mod.validateVodafoneTransferInput(
    { transferSenderName: 'س', transferReference: '12', transferReceiptUrl: '' },
    false
  );
  assert.equal(badTransfer.valid, false);
  assert.ok(badTransfer.errors.transferSenderName);
  assert.ok(badTransfer.errors.transferReference);
  assert.ok(badTransfer.errors.transferReceiptUrl);

  const analytics = mod.computeOrderAnalytics(
    [
      {
        id: 'KL-1',
        status: 'تم التسليم',
        subtotal: 18500,
        shippingFee: 50,
        transferReviewStatus: 'approved',
        items: [{ productId: 'royal-chronograph-01', name: 'ساعة رويال', quantity: 2, price: 18500 }],
      },
      {
        id: 'KL-2',
        status: 'بانتظار مراجعة التحويل',
        subtotal: 4200,
        shippingFee: 50,
        transferReviewStatus: 'pending_review',
        items: [{ productId: 'obsidian-parfum-02', name: 'عطر أوبسيديان', quantity: 1, price: 4200 }],
      },
    ],
    INITIAL_PRODUCTS
  );
  assert.equal(analytics.totalOrders, 2);
  assert.equal(analytics.completedOrdersCount, 1);
  assert.equal(analytics.pendingReviewCount, 1);
  assert.equal(analytics.totalCollectedShippingFees, 50);
  assert.equal(analytics.totalSoldProductsValue, 22700);
});


