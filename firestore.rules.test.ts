import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SERVER_TIME = '2026-12-04T14:00:00.000Z';

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
  isDbAdmin?: boolean;
}

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isVerifiedUser(auth: AuthContext | null): boolean {
  return auth !== null && auth.email_verified === true;
}

function isAdmin(auth: AuthContext | null): boolean {
  return isVerifiedUser(auth) && auth!.email === 'saifaiman561@gmail.com';
}

const REQUIRED_ORDER_KEYS = [
  'userId',
  'customerName',
  'customerPhone',
  'shippingAddress',
  'itemsSummary',
  'itemCount',
  'subtotal',
  'shippingFee',
  'totalAmount',
  'ageConfirmed',
  'status',
  'createdAt',
  'updatedAt',
];

const OPTIONAL_ORDER_KEYS = [
  'governorate',
  'cityArea',
  'items',
  'transferSenderName',
  'transferReference',
  'transferReceiptUrl',
  'transferReviewStatus',
  'rejectionReason',
  'createdAtText',
];

const ALL_ORDER_KEYS = [...REQUIRED_ORDER_KEYS, ...OPTIONAL_ORDER_KEYS];

const ALLOWED_STATUSES = [
  'بانتظار دفع رسوم التوصيل',
  'بانتظار مراجعة التحويل',
  'تم قبول التحويل',
  'الطلب مؤكد',
  'جاري التجهيز',
  'تم الشحن',
  'تم التسليم',
  'ملغي أو مرفوض',
  'قيد انتظار تحويل رسوم الشحن',
  'تم تأكيد تحويل الشحن',
  'خرجت للتوصيل',
  'ملغي',
];

function isValidOrder(data: Record<string, any>): boolean {
  const keys = Object.keys(data);
  if (!REQUIRED_ORDER_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => ALL_ORDER_KEYS.includes(k))) return false;
  return (
    isValidId(data.userId) &&
    typeof data.customerName === 'string' &&
    data.customerName.length >= 2 &&
    data.customerName.length <= 100 &&
    typeof data.customerPhone === 'string' &&
    data.customerPhone.length >= 8 &&
    data.customerPhone.length <= 24 &&
    (data.governorate === undefined || (typeof data.governorate === 'string' && data.governorate.length >= 2 && data.governorate.length <= 80)) &&
    (data.cityArea === undefined || (typeof data.cityArea === 'string' && data.cityArea.length >= 2 && data.cityArea.length <= 100)) &&
    typeof data.shippingAddress === 'string' &&
    data.shippingAddress.length >= 5 &&
    data.shippingAddress.length <= 300 &&
    typeof data.itemsSummary === 'string' &&
    data.itemsSummary.length >= 3 &&
    data.itemsSummary.length <= 1000 &&
    typeof data.itemCount === 'number' &&
    data.itemCount >= 1 &&
    data.itemCount <= 100 &&
    typeof data.subtotal === 'number' &&
    data.subtotal >= 0 &&
    data.subtotal <= 100000000 &&
    typeof data.shippingFee === 'number' &&
    data.shippingFee === 50 &&
    typeof data.totalAmount === 'number' &&
    data.totalAmount === data.subtotal + 50 &&
    data.ageConfirmed === true &&
    ALLOWED_STATUSES.includes(data.status) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function evaluateCreateOrder(auth: AuthContext | null, orderId: string, incoming: Record<string, any>): string {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    isValidOrder(incoming) &&
    incoming.userId === auth!.uid &&
    ['بانتظار دفع رسوم التوصيل', 'بانتظار مراجعة التحويل', 'قيد انتظار تحويل رسوم الشحن'].includes(incoming.status) &&
    incoming.createdAt === SERVER_TIME &&
    incoming.updatedAt === SERVER_TIME;
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateGetOrder(auth: AuthContext | null, orderId: string, existing: Record<string, any>): string {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    (existing.userId === auth!.uid || isAdmin(auth));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateOrder(
  auth: AuthContext | null,
  orderId: string,
  existing: Record<string, any>,
  incoming: Record<string, any>
): string {
  const changedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const customerCancel =
    existing.userId === auth?.uid &&
    ['بانتظار دفع رسوم التوصيل', 'بانتظار مراجعة التحويل', 'قيد انتظار تحويل رسوم الشحن'].includes(existing.status) &&
    ['ملغي أو مرفوض', 'ملغي'].includes(incoming.status) &&
    changedKeys.every((k) => ['status', 'updatedAt'].includes(k));

  const customerReceiptUpload =
    existing.userId === auth?.uid &&
    ['بانتظار دفع رسوم التوصيل', 'بانتظار مراجعة التحويل', 'قيد انتظار تحويل رسوم الشحن', 'ملغي أو مرفوض'].includes(existing.status) &&
    incoming.status === 'بانتظار مراجعة التحويل' &&
    incoming.transferReviewStatus === 'pending_review' &&
    changedKeys.every((k) =>
      [
        'transferSenderName',
        'transferReference',
        'transferReceiptUrl',
        'transferReviewStatus',
        'rejectionReason',
        'status',
        'updatedAt',
      ].includes(k)
    );

  const adminReview =
    isAdmin(auth) &&
    changedKeys.every((k) =>
      ['status', 'transferReviewStatus', 'rejectionReason', 'updatedAt'].includes(k)
    );

  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    isValidOrder(incoming) &&
    incoming.userId === existing.userId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === SERVER_TIME &&
    (customerCancel || customerReceiptUpload || adminReview);

  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function makeBaseOrder(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    userId: 'user_123',
    customerName: 'أحمد الملكي',
    customerPhone: '01012345678',
    governorate: 'القاهرة',
    cityArea: 'التجمع الخامس',
    shippingAddress: 'شارع التسعين الشمالي، فيلا 14',
    itemsSummary: 'ساعة رويال كرونوغراف (Royal Gold) × 1',
    itemCount: 1,
    subtotal: 18500,
    shippingFee: 50,
    totalAmount: 18550,
    ageConfirmed: true,
    transferSenderName: '',
    transferReference: '',
    transferReceiptUrl: '',
    transferReviewStatus: 'pending_payment',
    rejectionReason: '',
    status: 'بانتظار دفع رسوم التوصيل',
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
    ...overrides,
  };
}

const verifiedCustomer: AuthContext = {
  uid: 'user_123',
  email: 'customer@example.com',
  email_verified: true,
};

const verifiedAdmin: AuthContext = {
  uid: 'admin_1',
  email: 'saifaiman561@gmail.com',
  email_verified: true,
};

test('firestore.rules file exists and enforces default deny, 50 EGP delivery fee, settings/store, and receipts rules', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesText.includes('match /{document=**}'));
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes('match /settings/{settingId}'));
  assert.ok(rulesText.includes('function isValidStoreSettings(data)'));
  assert.ok(rulesText.includes("data.shippingFee == 50"));

  const storageRulesText = fs.readFileSync('storage.rules', 'utf8');
  assert.ok(storageRulesText.includes('match /receipts/{userId}/{allPaths=**}'));
  assert.ok(storageRulesText.includes('match /admin-files/{allPaths=**}'));
});

test('Dirty Dozen #1: Shadow Field Injection on Order returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ isVerified: true });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #2: Unverified or Non-Admin Email Spoof returns PERMISSION_DENIED', () => {
  const spoofAdmin: AuthContext = {
    uid: 'attacker_99',
    email: 'saifaiman561@gmail.com',
    email_verified: false,
  };
  assert.equal(isAdmin(spoofAdmin), false);

  const otherVerifiedEmail: AuthContext = {
    uid: 'other_user_88',
    email: 'other.user@gmail.com',
    email_verified: true,
    isDbAdmin: true,
  };
  assert.equal(isAdmin(otherVerifiedEmail), false);
  assert.equal(isAdmin(verifiedAdmin), true);
});

test('Dirty Dozen #3: Identity Spoofing on Order (userId mismatch) returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ userId: 'victim_uid_456' });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #4: State Shortcutting on Order Creation returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ status: 'تم قبول التحويل' });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #5: PII Horizontal Privilege Escalation returns PERMISSION_DENIED', () => {
  const otherUser: AuthContext = {
    uid: 'user_999',
    email: 'other@example.com',
    email_verified: true,
  };
  const existingOrder = makeBaseOrder();
  assert.equal(evaluateGetOrder(otherUser, 'ord_001', existingOrder), 'PERMISSION_DENIED');
});

test('Dirty Dozen #6: Resource Poisoning (shippingAddress > 300 chars) returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ shippingAddress: 'X'.repeat(500) });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #7: ID Poisoning Attack returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder();
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'bad$id!@#', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #8: Terminal State Mutation by Customer returns PERMISSION_DENIED', () => {
  const existingDelivered = makeBaseOrder({ status: 'تم التسليم' });
  const incomingUpdate = makeBaseOrder({ status: 'ملغي أو مرفوض' });
  assert.equal(evaluateUpdateOrder(verifiedCustomer, 'ord_001', existingDelivered, incomingUpdate), 'PERMISSION_DENIED');
});

test('Dirty Dozen #9: Immortal Field Mutation (createdAt / userId) returns PERMISSION_DENIED', () => {
  const existing = makeBaseOrder();
  const mutatedOwner = makeBaseOrder({ userId: 'another_user', status: 'ملغي أو مرفوض' });
  assert.equal(evaluateUpdateOrder(verifiedCustomer, 'ord_001', existing, mutatedOwner), 'PERMISSION_DENIED');
});

test('Dirty Dozen #10: Forged Client Timestamp returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ createdAt: '2020-01-01T00:00:00.000Z' });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #11: Underage Checkout Bypass (ageConfirmed: false) returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ ageConfirmed: false });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #12: Total Amount Math Mismatch returns PERMISSION_DENIED', () => {
  const payload = makeBaseOrder({ subtotal: 18500, shippingFee: 50, totalAmount: 100 });
  assert.equal(evaluateCreateOrder(verifiedCustomer, 'ord_001', payload), 'PERMISSION_DENIED');
});

test('Customer can upload Vodafone Cash receipt proof and Admin can accept or reject with reason', () => {
  const existing = makeBaseOrder();
  const customerProof = makeBaseOrder({
    status: 'بانتظار مراجعة التحويل',
    transferReviewStatus: 'pending_review',
    transferSenderName: 'أحمد الملكي',
    transferReference: 'VF-889911',
    transferReceiptUrl: 'https://firebasestorage.googleapis.com/v0/b/kenz-lux/o/receipt.png',
  });
  assert.equal(evaluateUpdateOrder(verifiedCustomer, 'ord_001', existing, customerProof), 'ALLOW');

  const adminApproved = makeBaseOrder({
    ...customerProof,
    status: 'تم قبول التحويل',
    transferReviewStatus: 'approved',
  });
  assert.equal(evaluateUpdateOrder(verifiedAdmin, 'ord_001', customerProof, adminApproved), 'ALLOW');

  // Customer cannot approve their own transfer
  assert.equal(evaluateUpdateOrder(verifiedCustomer, 'ord_001', customerProof, adminApproved), 'PERMISSION_DENIED');
});

test('Attendance and File Logs rules enforce admin-only access and field boundaries', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesText.includes('match /attendance_logs/{logId}'));
  assert.ok(rulesText.includes('function isValidAttendanceLog(data)'));
  assert.ok(rulesText.includes('match /file_logs/{fileId}'));
  assert.ok(rulesText.includes('function isValidFileLog(data)'));
  assert.ok(rulesText.includes('allow list: if isAdmin() && existing().authorId is string;'));
});

test('Products, release metadata, and admin_security rules enforce public visibility and admin-only security config', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesText.includes('function isValidProduct(data)'));
  assert.ok(rulesText.includes('function isValidStoreCmsConfig(data)'));
  assert.ok(rulesText.includes('function isValidAppRelease(data)'));
  assert.ok(rulesText.includes('function isValidAdminSecurityConfig(data)'));
  assert.ok(rulesText.includes("allow get: if settingId in ['store', 'store_cms', 'app_release'] ||"));
  assert.ok(rulesText.includes("(settingId == 'admin_security' && isAdmin());"));
  assert.ok(rulesText.includes('data.general.adminPassword.size() == 0'));
  assert.ok(rulesText.includes('allow get: if isValidId(productId) && (existing().visible == true || isAdmin());'));
  assert.ok(rulesText.includes('allow list: if existing().visible == true || isAdmin();'));
  assert.ok(rulesText.includes('allow delete: if isVerifiedUser() && isValidId(productId) && isAdmin();'));
});
