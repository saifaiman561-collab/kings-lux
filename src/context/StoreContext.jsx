import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  browserPopupRedirectResolver,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  OperationType,
} from '../firebase/config';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  APP_VERSION,
  BRAND_IDENTITY_IMAGE,
  DEFAULT_STORE_DATA,
} from '../data/defaultStoreData';
import {
  ORDER_STATUS_LABELS,
  applyAdminTransferDecision,
  calculateOrderPaymentBreakdown,
  compareSemver,
  deleteCmsEntry,
  evaluateCartCoupon,
  incrementSemanticVersion,
  normalizeStoreCmsData,
  pickHighestVersion,
} from '../utils/cmsLogic';
import {
  estimateDocPayloadBytes,
  firestoreDocToProduct,
  sanitizeProductFields,
  uploadProductImageSmart,
} from '../utils/firestoreProducts';

const CMS_STORAGE_KEY = 'kings_lux_cms_v2';
const CMS_FETCH_AT_KEY = 'kings_lux_cms_fetched_at_v2';
const PRODUCTS_CACHE_KEY = 'kings_lux_products_cache_v2';
const PRODUCTS_FETCH_AT_KEY = 'kings_lux_products_fetched_at_v2';
const QUOTA_COOLDOWN_KEY = 'kings_lux_fs_quota_until_v2';
const CART_STORAGE_KEY = 'kings_lux_cart_v2';
const FAV_STORAGE_KEY = 'kings_lux_favorites_v2';
const ORDERS_STORAGE_KEY = 'kings_lux_orders_v2';
const PROFILE_STORAGE_KEY = 'kings_lux_profile_v2';
const EXTRAS_STORAGE_KEY = 'kings_lux_account_extras_v2';
const GIFT_SESSION_KEY = 'kings_lux_gift_dismissed_ver';

const CLIENT_CACHE_TTL_MS = 120 * 1000;
const QUOTA_COOLDOWN_MS = 3 * 60 * 1000;
let memoryQuotaCooldownUntil = 0;

function isFirestoreQuotaError(err) {
  const code = err && typeof err === 'object' ? String(err.code || '') : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'resource-exhausted' ||
    /quota exceeded|resource[-_ ]exhausted|429/i.test(msg)
  );
}

function getQuotaCooldownRemainingMs() {
  const now = Date.now();
  let until = memoryQuotaCooldownUntil;
  try {
    const raw = sessionStorage.getItem(QUOTA_COOLDOWN_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > until) {
        until = parsed;
        memoryQuotaCooldownUntil = parsed;
      }
    }
  } catch {
    // ignore
  }
  return until > now ? until - now : 0;
}

function markFirestoreQuotaExceeded() {
  const wasActive = getQuotaCooldownRemainingMs() > 0;
  const until = Date.now() + QUOTA_COOLDOWN_MS;
  memoryQuotaCooldownUntil = until;
  try {
    sessionStorage.setItem(QUOTA_COOLDOWN_KEY, String(until));
  } catch {
    // ignore
  }
  return !wasActive;
}

function clearFirestoreQuotaCooldown() {
  memoryQuotaCooldownUntil = 0;
  try {
    sessionStorage.removeItem(QUOTA_COOLDOWN_KEY);
  } catch {
    // ignore
  }
}

function readLocalTimestamp(key) {
  try {
    const val = Number(localStorage.getItem(key) || 0);
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function writeLocalTimestamp(key, ms = Date.now()) {
  try {
    localStorage.setItem(key, String(ms));
  } catch {
    // ignore
  }
}

const StoreContext = createContext(null);

function safeLoadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function logFirestoreContext(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
    },
  };
  if (isFirestoreQuotaError(error)) {
    const firstWarning = markFirestoreQuotaExceeded();
    if (firstWarning) {
      console.warn('Firestore quota temporarily exceeded:', path, operationType);
    }
    return errInfo;
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function StoreProvider({ children }) {
  const [cmsConfig, setCmsConfig] = useState(() => {
    const saved = safeLoadJson(CMS_STORAGE_KEY, null);
    if (!saved) return DEFAULT_STORE_DATA;
    const normalized = normalizeStoreCmsData(saved);
    return { ...normalized, products: [] };
  });

  const [firestoreProducts, setFirestoreProducts] = useState(() => {
    const cached = safeLoadJson(PRODUCTS_CACHE_KEY, []);
    return Array.isArray(cached) ? cached : [];
  });
  const [productsLoading, setProductsLoading] = useState(() => {
    const cached = safeLoadJson(PRODUCTS_CACHE_KEY, []);
    return !Array.isArray(cached) || cached.length === 0;
  });
  const [productsError, setProductsError] = useState('');
  const [productSaving, setProductSaving] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  const [cart, setCart] = useState(() => safeLoadJson(CART_STORAGE_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [favorites, setFavorites] = useState(() => safeLoadJson(FAV_STORAGE_KEY, []));
  const [orders, setOrders] = useState(() => safeLoadJson(ORDERS_STORAGE_KEY, []));

  const [profile, setProfile] = useState(() =>
    safeLoadJson(PROFILE_STORAGE_KEY, {
      name: 'عميل Kings Lux',
      phone: '01000000000',
      avatarUrl: BRAND_IDENTITY_IMAGE,
      language: 'العربية',
    })
  );

  const [accountExtras, setAccountExtras] = useState(() =>
    safeLoadJson(EXTRAS_STORAGE_KEY, {
      returns: [],
      reviews: [],
      walletBalance: 0,
      cards: [],
      addresses: [],
    })
  );

  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminSessionToken, setAdminSessionToken] = useState('');
  const adminSessionTokenRef = useRef('');
  const adminUnlockedRef = useRef(false);
  adminUnlockedRef.current = adminUnlocked;

  const [dbSyncStatus, setDbSyncStatus] = useState(() => {
    const quotaActive = getQuotaCooldownRemainingMs() > 0;
    return {
      connected: false,
      remoteVersion: '',
      adminRegistered: false,
      securityDocSynced: false,
      lastSyncAt: null,
      syncing: false,
      quotaExceeded: quotaActive,
      error: quotaActive ? 'تم تجاوز الحد اليومي المجاني لقراءات قاعدة البيانات مؤقتاً.' : '',
    };
  });

  const [cmsDirty, setCmsDirty] = useState(false);
  const [cmsSaving, setCmsSaving] = useState(false);

  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [onlineReconnectTick, setOnlineReconnectTick] = useState(0);
  const pendingCmsSyncRef = useRef(null);
  const lastRemoteCmsHashRef = useRef('');
  const lastLocalSavedCmsRef = useRef(
    (() => {
      try {
        return localStorage.getItem(CMS_STORAGE_KEY) || '';
      } catch {
        return '';
      }
    })()
  );
  const cmsConfigRef = useRef(cmsConfig);
  cmsConfigRef.current = cmsConfig;

  const isFirebaseAdmin = useMemo(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return false;
    return (
      String(firebaseUser.email || '').trim().toLowerCase() ===
      BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
  }, [firebaseUser]);

  // Clean up any legacy client-side unlock key from previous versions
  useEffect(() => {
    try {
      sessionStorage.removeItem('kings_lux_admin_unlocked_v2');
    } catch {
      // ignore
    }
  }, []);

  // Listen to Firebase Authentication state (strictly validate registered admin email)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Re-attach Firestore listeners automatically when network returns online
  useEffect(() => {
    const handleOnline = () => setOnlineReconnectTick((n) => n + 1);
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Quota-aware products loader:
  // - Waits for authReady so admin never triggers duplicate guest+admin reads
  // - Uses 2-minute local TTL cache + one-time getDocs for public visitors
  // - Reserves onSnapshot solely for authenticated admins when quota is available
  useEffect(() => {
    if (!authReady) return undefined;

    let cancelled = false;
    const quotaMsg =
      'تم تجاوز الحد اليومي المجاني لقراءات قاعدة البيانات مؤقتاً؛ يتم عرض آخر نسخة محفوظة لحين تجدد الحصة اليومية.';

    if (getQuotaCooldownRemainingMs() > 0) {
      setProductsLoading(false);
      setProductsError(quotaMsg);
      setDbSyncStatus((prev) => ({
        ...prev,
        quotaExceeded: true,
        error: 'تم تجاوز الحد اليومي لقراءات قاعدة البيانات المجانية (Quota).',
      }));
      return undefined;
    }

    const cachedFetchedAt = readLocalTimestamp(PRODUCTS_FETCH_AT_KEY);
    if (
      !isFirebaseAdmin &&
      onlineReconnectTick === 0 &&
      cachedFetchedAt > 0 &&
      Date.now() - cachedFetchedAt < CLIENT_CACHE_TTL_MS
    ) {
      setProductsLoading(false);
      setProductsError('');
      return undefined;
    }

    setProductsLoading((prev) => (firestoreProducts.length === 0 ? true : prev));
    setProductsError('');

    const applyLoadedProducts = (docs) => {
      const items = docs.map((docSnap) =>
        firestoreDocToProduct(docSnap.id, docSnap.data())
      );
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setFirestoreProducts(items);
      setProductsLoading(false);
      setProductsError('');
      setDbSyncStatus((prev) => ({ ...prev, connected: true, quotaExceeded: false, error: '' }));
      writeLocalTimestamp(PRODUCTS_FETCH_AT_KEY);
      try {
        localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(items));
      } catch {
        // ignore localStorage quota limits
      }
    };

    const handleProductsFailure = (err) => {
      logFirestoreContext(err, OperationType.LIST, 'products');
      setProductsLoading(false);
      if (isFirestoreQuotaError(err)) {
        setProductsError(quotaMsg);
        setDbSyncStatus((prev) => ({
          ...prev,
          quotaExceeded: true,
          error: 'تم تجاوز الحد اليومي لقراءات قاعدة البيانات المجانية (Quota).',
        }));
      } else {
        setProductsError('تعذر تحميل المنتجات من قاعدة البيانات. يرجى المحاولة مجدداً.');
      }
    };

    if (!isFirebaseAdmin) {
      const publicQuery = query(
        collection(db, 'products'),
        where('visible', '==', true),
        limit(60)
      );
      void getDocs(publicQuery)
        .then((snapshot) => {
          if (!cancelled) applyLoadedProducts(snapshot.docs);
        })
        .catch((err) => {
          if (!cancelled) handleProductsFailure(err);
        });
      return () => {
        cancelled = true;
      };
    }

    const adminQuery = query(collection(db, 'products'), limit(60));
    const unsub = onSnapshot(
      adminQuery,
      (snapshot) => {
        if (!cancelled) applyLoadedProducts(snapshot.docs);
      },
      (err) => {
        if (!cancelled) handleProductsFailure(err);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, isFirebaseAdmin, onlineReconnectTick]);

  // Always fetch latest /settings/store_cms directly from server on load/reconnect (1 read, quota-guarded)
  useEffect(() => {
    if (!authReady) return undefined;
    if (getQuotaCooldownRemainingMs() > 0) return undefined;

    let cancelled = false;
    const loadLatestCms = async () => {
      const ref = doc(db, 'settings', 'store_cms');
      try {
        return await getDocFromServer(ref);
      } catch (srvErr) {
        if (isFirestoreQuotaError(srvErr)) throw srvErr;
        return await getDoc(ref);
      }
    };

    void loadLatestCms()
      .then((snap) => {
        if (cancelled) return;
        writeLocalTimestamp(CMS_FETCH_AT_KEY);
        if (!snap.exists()) {
          setDbSyncStatus((prev) => ({ ...prev, connected: true, quotaExceeded: false }));
          return;
        }
        const data = snap.data();
        const normalized = normalizeStoreCmsData(data);
        const prevVersion = cmsConfigRef.current?.general?.version || APP_VERSION;
        const remoteVer = normalized.general.version || APP_VERSION;
        if (compareSemver(remoteVer, prevVersion) !== 0) {
          try {
            localStorage.removeItem(PRODUCTS_FETCH_AT_KEY);
          } catch {
            // ignore
          }
        }
        const { products: _ignored, ...restConfig } = normalized;
        const nextHash = JSON.stringify(restConfig);
        if (nextHash !== lastRemoteCmsHashRef.current) {
          lastRemoteCmsHashRef.current = nextHash;
          const cleanNext = { ...normalized, products: [] };
          cmsConfigRef.current = cleanNext;
          setCmsConfig(cleanNext);
        }
        setDbSyncStatus((prev) => ({
          ...prev,
          connected: true,
          remoteVersion: remoteVer,
          quotaExceeded: false,
          error: '',
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        logFirestoreContext(err, OperationType.GET, 'settings/store_cms');
        if (isFirestoreQuotaError(err)) {
          setDbSyncStatus((prev) => ({
            ...prev,
            quotaExceeded: true,
            error: 'تم تجاوز الحد اليومي لقراءات قاعدة البيانات المجانية (Quota).',
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isFirebaseAdmin, onlineReconnectTick]);

  // On-demand release status check (called only when AdminPanel is unlocked or explicitly retried)
  const refreshDbReleaseStatus = useCallback(async (forceRetry = false) => {
    if (forceRetry) {
      clearFirestoreQuotaCooldown();
      setDbSyncStatus((prev) => ({ ...prev, quotaExceeded: false, error: '' }));
      setOnlineReconnectTick((n) => n + 1);
    } else if (getQuotaCooldownRemainingMs() > 0) {
      return { exists: false, quotaExceeded: true };
    }

    try {
      const snap = await getDoc(doc(db, 'settings', 'app_release'));
      if (!snap.exists()) {
        setDbSyncStatus((prev) => ({
          ...prev,
          connected: true,
          quotaExceeded: false,
          error: '',
        }));
        return { exists: false };
      }
      const data = snap.data() || {};
      setDbSyncStatus((prev) => ({
        ...prev,
        connected: true,
        remoteVersion: typeof data.version === 'string' ? data.version : '',
        securityDocSynced: Boolean(data.adminSecurityHardened),
        quotaExceeded: false,
        error: '',
      }));
      return { exists: true, version: data.version || '' };
    } catch (err) {
      logFirestoreContext(err, OperationType.GET, 'settings/app_release');
      if (isFirestoreQuotaError(err)) {
        setDbSyncStatus((prev) => ({
          ...prev,
          quotaExceeded: true,
          error: 'تم تجاوز الحد اليومي لقراءات قاعدة البيانات المجانية (Quota).',
        }));
        return { exists: false, quotaExceeded: true };
      }
      return { exists: false, error: true };
    }
  }, []);

  // Combined live CMS object (config + real-time Firestore products)
  const cms = useMemo(
    () => ({
      ...cmsConfig,
      products: firestoreProducts,
    }),
    [cmsConfig, firestoreProducts]
  );

  // Cache only non-product CMS layout/settings locally for fast shell paint (skip redundant writes)
  useEffect(() => {
    try {
      const { products: _omitProducts, ...shellConfig } = cmsConfig;
      const serialized = JSON.stringify({ ...shellConfig, products: [] });
      if (serialized === lastLocalSavedCmsRef.current) return;
      localStorage.setItem(CMS_STORAGE_KEY, serialized);
      lastLocalSavedCmsRef.current = serialized;
      setStorageError('');
    } catch {
      setStorageError(
        'تم الوصول إلى الحد الأقصى لمساحة التخزين المحلية في المتصفح؛ سيتم حفظ المنتجات عبر قاعدة البيانات.'
      );
    }
  }, [cmsConfig]);

  // Instant cross-tab local sync when CMS settings are saved in another tab on the same origin
  useEffect(() => {
    const applyExternalSerializedCms = (rawValue) => {
      if (!rawValue) return;
      try {
        const parsed = JSON.parse(rawValue);
        const normalized = normalizeStoreCmsData(parsed);
        const { products: _omit, ...restConfig } = normalized;
        const incomingHash = JSON.stringify(restConfig);
        const { products: _currOmit, ...currRest } = cmsConfigRef.current;
        if (incomingHash === JSON.stringify(currRest)) return;
        setCmsConfig({ ...normalized, products: [] });
      } catch {
        // ignore malformed storage payloads
      }
    };

    const handleStorage = (e) => {
      if (e.key === CMS_STORAGE_KEY && e.newValue) {
        applyExternalSerializedCms(e.newValue);
      }
    };

    window.addEventListener('storage', handleStorage);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('kings_lux_cms_sync');
      channel.onmessage = (event) => {
        if (event?.data?.type === 'CMS_UPDATED' && typeof event.data.payload === 'string') {
          applyExternalSerializedCms(event.data.payload);
        }
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
    };
  }, []);

  // Apply dynamic general theme variables to :root
  useEffect(() => {
    const root = document.documentElement;
    if (cmsConfig.general.bgColor) root.style.setProperty('--bg', cmsConfig.general.bgColor);
    if (cmsConfig.general.surfaceColor)
      root.style.setProperty('--surface', cmsConfig.general.surfaceColor);
    if (cmsConfig.general.primaryGold) root.style.setProperty('--gold', cmsConfig.general.primaryGold);
    if (cmsConfig.general.accentMagenta)
      root.style.setProperty('--magenta', cmsConfig.general.accentMagenta);
  }, [cmsConfig.general]);

  // Auto-open Gift Modal once per sessionVersion when enabled
  useEffect(() => {
    if (!cmsConfig.giftModal?.enabled) return undefined;
    try {
      const dismissedVer = Number(sessionStorage.getItem(GIFT_SESSION_KEY) || 0);
      if (dismissedVer !== Number(cmsConfig.giftModal.sessionVersion || 1)) {
        const timer = window.setTimeout(() => {
          setGiftModalOpen(true);
        }, 550);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore
    }
    return undefined;
  }, [cmsConfig.giftModal?.enabled, cmsConfig.giftModal?.sessionVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(EXTRAS_STORAGE_KEY, JSON.stringify(accountExtras));
    } catch {
      // ignore
    }
  }, [accountExtras]);

  const t = useCallback(
    (key) => {
      return cmsConfig.texts?.[key] ?? key;
    },
    [cmsConfig.texts]
  );

  const openGiftModal = useCallback(() => {
    setGiftModalOpen(true);
  }, []);

  const dismissGiftModal = useCallback(() => {
    setGiftModalOpen(false);
    try {
      sessionStorage.setItem(GIFT_SESSION_KEY, String(cmsConfig.giftModal?.sessionVersion || 1));
    } catch {
      // ignore
    }
  }, [cmsConfig.giftModal?.sessionVersion]);

  const toggleFavorite = useCallback((productId) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const addToCart = useCallback((product, selectedOptions = {}, quantity = 1) => {
    if (!product || Number(product.stock) <= 0) return;
    const optionKey = JSON.stringify(selectedOptions || {});
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.optionKey === optionKey
      );
      const maxStock = Math.max(1, Number(product.stock) || 1);
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx
            ? { ...item, quantity: Math.min(maxStock, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          optionKey,
          selectedOptions,
          quantity: Math.min(maxStock, Math.max(1, quantity)),
        },
      ];
    });
  }, []);

  const updateCartQty = useCallback(
    (productId, optionKey, nextQty) => {
      const prod = firestoreProducts.find((p) => p.id === productId);
      const maxStock = Math.max(1, Number(prod?.stock) || 99);
      if (nextQty <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && i.optionKey === optionKey))
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.optionKey === optionKey
            ? { ...i, quantity: Math.min(maxStock, nextQty) }
            : i
        )
      );
    },
    [firestoreProducts]
  );

  const removeFromCart = useCallback((productId, optionKey) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.optionKey === optionKey))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon('');
  }, []);

  const resolvedCartItems = useMemo(() => {
    return cart
      .map((entry) => {
        const product = firestoreProducts.find((p) => p.id === entry.productId && p.visible);
        if (!product) return null;
        return { ...entry, product };
      })
      .filter(Boolean);
  }, [cart, firestoreProducts]);

  const cartSummary = useMemo(() => {
    const itemCount = resolvedCartItems.reduce((s, i) => s + i.quantity, 0);
    const subtotal = resolvedCartItems.reduce((s, i) => s + i.product.price * i.quantity, 0);
    const couponEval = evaluateCartCoupon(resolvedCartItems, appliedCoupon, cmsConfig.giftModal);
    const discountAmount = couponEval.valid ? couponEval.discountAmount : 0;
    const shippingFee =
      resolvedCartItems.length > 0 ? Number(cmsConfig.general.shippingFee || 0) : 0;
    const total = Math.max(0, subtotal - discountAmount + shippingFee);
    return {
      itemCount,
      subtotal,
      discountAmount,
      shippingFee,
      total,
      appliedCouponValid: couponEval.valid,
      appliedCode: couponEval.appliedCode,
    };
  }, [resolvedCartItems, appliedCoupon, cmsConfig.general.shippingFee, cmsConfig.giftModal]);

  const placeOrder = useCallback(
    (customerInfo) => {
      if (resolvedCartItems.length === 0) return null;
      const productPaymentMethod =
        customerInfo.productPaymentMethod === 'vodafone_cash' ? 'vodafone_cash' : 'cod';
      const breakdown = calculateOrderPaymentBreakdown(
        cartSummary.subtotal,
        cartSummary.discountAmount,
        cartSummary.shippingFee,
        productPaymentMethod
      );
      const productsPaymentStatus =
        productPaymentMethod === 'cod'
          ? 'on_delivery'
          : customerInfo.productsProofImage
            ? 'pending_review'
            : 'awaiting_payment';

      const newOrder = {
        id: `KL-${Math.floor(10000 + Math.random() * 89999)}`,
        createdAt: new Date().toLocaleString('ar-EG'),
        status: ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW,
        customerName: customerInfo.name,
        customerPhone: customerInfo.phone,
        city: customerInfo.city,
        address: customerInfo.address,
        items: resolvedCartItems.map((i) => ({
          productId: i.product.id,
          name: i.product.name,
          image: i.product.images?.[0] || '',
          price: i.product.price,
          quantity: i.quantity,
          selectedOptions: i.selectedOptions,
        })),
        subtotal: cartSummary.subtotal,
        discountAmount: cartSummary.discountAmount,
        productsAmount: breakdown.productsAmount,
        shippingFee: breakdown.shippingFee,
        total: breakdown.total,
        couponCode: cartSummary.appliedCode,
        productPaymentMethod,
        shippingPaymentStatus: 'pending_review',
        productsPaymentStatus,
        transferSenderPhone: customerInfo.transferSenderPhone || '',
        transferReference: customerInfo.transferReference || '',
        shippingProofImage: customerInfo.shippingProofImage || '',
        productsProofImage: customerInfo.productsProofImage || '',
        walletNumberUsed:
          cmsConfig.general.vodafoneCashNumber || cmsConfig.general.supportPhone || '',
        adminReviewNote: '',
      };
      setOrders((prev) => [newOrder, ...prev]);
      clearCart();
      return newOrder;
    },
    [
      resolvedCartItems,
      cartSummary,
      cmsConfig.general.vodafoneCashNumber,
      cmsConfig.general.supportPhone,
      clearCart,
    ]
  );

  const reviewOrder = useCallback((orderId, decision, payload) => {
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId ? applyAdminTransferDecision(ord, decision, payload) : ord
      )
    );
  }, []);

  const resubmitOrderProof = useCallback((orderId, proofPayload) => {
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              ...proofPayload,
              shippingPaymentStatus: 'pending_review',
              status: ORDER_STATUS_LABELS.PENDING_PAYMENT_REVIEW,
              adminReviewNote: '',
            }
          : ord
      )
    );
  }, []);

  const deleteOrder = useCallback((orderId) => {
    setOrders((prev) => prev.filter((ord) => ord.id !== orderId));
  }, []);

  const syncReleaseAndSecurityToDb = useCallback(
    async (explicitUser = null, { force = false, targetVersion = '' } = {}) => {
      const targetUser = explicitUser || firebaseUser;
      const targetEmail = String(targetUser?.email || '').trim().toLowerCase();
      if (!targetUser || !targetUser.emailVerified || targetEmail !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        return { ok: false, error: `غير مصرح. يرجى تسجيل الدخول بالبريد الإداري (${BOOTSTRAPPED_ADMIN_EMAIL}) أولاً.` };
      }
      if (force) {
        clearFirestoreQuotaCooldown();
      } else if (getQuotaCooldownRemainingMs() > 0) {
        const msg =
          'تم تجاوز الحصة اليومية المجانية لقاعدة البيانات مؤقتاً. أعد المحاولة بعد تجدد الحصة اليومية أو ترقية الخطة.';
        setDbSyncStatus((prev) => ({ ...prev, quotaExceeded: true, error: msg }));
        return { ok: false, error: msg };
      }

      const resolvedVersion = pickHighestVersion(
        targetVersion,
        cmsConfigRef.current?.general?.version,
        APP_VERSION
      );
      setDbSyncStatus((prev) => ({ ...prev, syncing: true, error: '' }));
      try {
        const updatedBy = String(targetUser.email || targetUser.uid).slice(0, 120);
        const buildDate = new Date().toISOString().slice(0, 10);
        const currentGeneral = cmsConfigRef.current?.general || {};
        const digitsOnlyPhone = String(currentGeneral.vodafoneCashNumber || '01043974346').replace(/\D/g, '');
        const validVodafone = /^01[0125][0-9]{8}$/.test(digitsOnlyPhone)
          ? digitsOnlyPhone
          : '01043974346';
        const rawHolderName = String(currentGeneral.walletHolderName || 'KINGS LUX STORE').trim().slice(0, 100);
        const validHolderName = rawHolderName.length >= 2 ? rawHolderName : 'KINGS LUX STORE';

        await setDoc(doc(db, 'settings', 'store'), {
          vodafoneCashNumber: validVodafone,
          walletHolderName: validHolderName,
          instaPayAddress: '',
          shippingFee: 50,
          updatedBy,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'settings', 'app_release'), {
          version: resolvedVersion,
          buildDate,
          projectId: String(firebaseConfig.projectId || '').slice(0, 128),
          databaseId: String(firebaseConfig.firestoreDatabaseId || '').slice(0, 160),
          adminSecurityHardened: true,
          pwaEnabled: true,
          updatedBy,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'settings', 'admin_security'), {
          lockOnLeave: true,
          requireGoogleAuth: true,
          requireServerSession: true,
          primaryAdminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
          registeredVersion: resolvedVersion,
          updatedBy,
          updatedAt: serverTimestamp(),
        });

        setDbSyncStatus({
          connected: true,
          remoteVersion: resolvedVersion,
          adminRegistered: true,
          securityDocSynced: true,
          lastSyncAt: new Date().toISOString(),
          syncing: false,
          quotaExceeded: false,
          error: '',
        });
        return { ok: true, version: resolvedVersion };
      } catch (err) {
        logFirestoreContext(err, OperationType.WRITE, 'settings/app_release');
        const quotaHit = isFirestoreQuotaError(err);
        const msg = quotaHit
          ? 'تم تجاوز الحصة اليومية المجانية لقواعد/عمليات قاعدة البيانات. أعد المحاولة بعد تجدد الحصة اليومية أو ترقية الخطة.'
          : 'تعذر مزامنة بيانات الإصدار والأمان في قاعدة البيانات.';
        setDbSyncStatus((prev) => ({
          ...prev,
          syncing: false,
          quotaExceeded: quotaHit || prev.quotaExceeded,
          error: msg,
        }));
        return { ok: false, error: msg };
      }
    },
    [firebaseUser]
  );

  const persistCmsPayloadToFirestore = useCallback(
    async (configToSave, forceWrite = false, explicitVersion = '') => {
      const normalized = normalizeStoreCmsData(configToSave);
      const { products: _dropProducts, ...rawRest } = normalized;
      const resolvedVersion = pickHighestVersion(
        explicitVersion,
        rawRest.general?.version,
        APP_VERSION
      );
      const sanitizedGeneral = {
        ...rawRest.general,
        version: resolvedVersion,
        adminPassword: '',
      };
      const restConfig = {
        ...rawRest,
        general: sanitizedGeneral,
      };
      const hash = JSON.stringify(restConfig);

      try {
        const serialized = JSON.stringify({ ...restConfig, products: [] });
        localStorage.setItem(CMS_STORAGE_KEY, serialized);
        if (typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel('kings_lux_cms_sync');
          channel.postMessage({ type: 'CMS_UPDATED', payload: serialized });
          channel.close();
        }
        setStorageError('');
      } catch {
        setStorageError(
          'تم الوصول إلى الحد الأقصى لمساحة التخزين المحلية في المتصفح؛ سيتم حفظ التعديلات عبر قاعدة البيانات.'
        );
      }

      if (!isFirebaseAdmin || !firebaseUser?.uid) {
        setCmsDirty(false);
        return { ok: true, cloudSynced: false, version: resolvedVersion };
      }

      if (!forceWrite && hash === lastRemoteCmsHashRef.current) {
        setCmsDirty(false);
        return { ok: true, cloudSynced: true, version: resolvedVersion };
      }

      const payload = {
        general: sanitizedGeneral,
        cardVisibility: restConfig.cardVisibility,
        homeSections: (restConfig.homeSections || []).slice(0, 10),
        bottomNav: (restConfig.bottomNav || []).slice(0, 12),
        headerIcons: (restConfig.headerIcons || []).slice(0, 12),
        banners: (restConfig.banners || []).slice(0, 25),
        categories: (restConfig.categories || []).slice(0, 40),
        homeBlocks: (restConfig.homeBlocks || []).slice(0, 40),
        staticPages: (restConfig.staticPages || []).slice(0, 30),
        giftModal: restConfig.giftModal,
        accountGroups: (restConfig.accountGroups || []).slice(0, 20),
        texts: restConfig.texts,
        updatedBy: String(firebaseUser.email || firebaseUser.uid).slice(0, 120),
        updatedAt: serverTimestamp(),
      };

      if (estimateDocPayloadBytes(payload) > 920000) {
        const msg = 'حجم بيانات الإعدادات والبانرات كبير جداً؛ يرجى استخدام صور أصغر حجماً.';
        setStorageError(msg);
        return { ok: false, error: msg };
      }

      if (forceWrite) {
        clearFirestoreQuotaCooldown();
      } else if (getQuotaCooldownRemainingMs() > 0) {
        return {
          ok: false,
          error:
            'تم تجاوز الحد اليومي المجاني لقاعدة البيانات مؤقتاً. التغييرات محفوظة محلياً وستُرفع بعد تجدد الحصة أو ترقية الخطة.',
        };
      }

      try {
        await setDoc(doc(db, 'settings', 'store_cms'), payload);
        lastRemoteCmsHashRef.current = hash;
        writeLocalTimestamp(CMS_FETCH_AT_KEY);
        setStorageError('');
        setCmsDirty(false);
        return { ok: true, cloudSynced: true, version: resolvedVersion };
      } catch (err) {
        logFirestoreContext(err, OperationType.WRITE, 'settings/store_cms');
        const quotaHit = isFirestoreQuotaError(err);
        if (quotaHit) {
          setDbSyncStatus((prev) => ({
            ...prev,
            quotaExceeded: true,
            error: 'تم تجاوز الحد اليومي لقراءات قاعدة البيانات المجانية (Quota).',
          }));
        }
        return {
          ok: false,
          error: quotaHit
            ? 'تم تجاوز الحد اليومي المجاني لقاعدة البيانات مؤقتاً. التغييرات محفوظة محلياً وستُرفع بعد تجدد الحصة أو ترقية الخطة.'
            : 'تعذر حفظ التغييرات في قاعدة البيانات. تأكد من صلاحيات حساب الإدارة واتصالك بالإنترنت.',
        };
      }
    },
    [isFirebaseAdmin, firebaseUser]
  );

  // Sync Store CMS configuration document (/settings/store_cms) cleanly when admin edits settings
  const scheduleCmsCloudSync = useCallback(
    (nextConfig) => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) return;
      if (pendingCmsSyncRef.current) {
        window.clearTimeout(pendingCmsSyncRef.current);
      }
      pendingCmsSyncRef.current = window.setTimeout(async () => {
        pendingCmsSyncRef.current = null;
        await persistCmsPayloadToFirestore(nextConfig, false);
      }, 1200);
    },
    [isFirebaseAdmin, firebaseUser, persistCmsPayloadToFirestore]
  );

  const saveCmsChanges = useCallback(async () => {
    if (pendingCmsSyncRef.current) {
      window.clearTimeout(pendingCmsSyncRef.current);
      pendingCmsSyncRef.current = null;
    }
    setCmsSaving(true);
    try {
      const baseVersion = pickHighestVersion(
        cmsConfigRef.current?.general?.version,
        dbSyncStatus.remoteVersion,
        APP_VERSION
      );
      const nextVersion = incrementSemanticVersion(baseVersion, APP_VERSION);
      const bumpedNormalized = normalizeStoreCmsData({
        ...cmsConfigRef.current,
        general: {
          ...(cmsConfigRef.current?.general || {}),
          version: nextVersion,
        },
      });
      const cleanState = { ...bumpedNormalized, products: [] };
      cmsConfigRef.current = cleanState;
      setCmsConfig(cleanState);

      const cmsRes = await persistCmsPayloadToFirestore(cleanState, true, nextVersion);
      if (!cmsRes?.ok) {
        return cmsRes;
      }
      if (cmsRes.cloudSynced && isFirebaseAdmin && firebaseUser?.uid) {
        const releaseRes = await syncReleaseAndSecurityToDb(firebaseUser, {
          force: true,
          targetVersion: nextVersion,
        });
        if (!releaseRes?.ok) {
          return {
            ok: false,
            cloudSynced: false,
            version: nextVersion,
            error: releaseRes?.error || 'تم حفظ الإعدادات وتعذر تحديث سجل الإصدار والأمان.',
          };
        }
      }
      return { ...cmsRes, version: nextVersion };
    } finally {
      setCmsSaving(false);
    }
  }, [
    persistCmsPayloadToFirestore,
    isFirebaseAdmin,
    firebaseUser,
    syncReleaseAndSecurityToDb,
    dbSyncStatus.remoteVersion,
  ]);

  // Admin CMS mutation methods — immediate UI state + debounced cloud sync
  const updateCms = useCallback(
    (updater) => {
      setCmsDirty(true);
      setCmsConfig((prev) => {
        const rawNext = typeof updater === 'function' ? updater(prev) : updater;
        const nextClean = { ...rawNext, products: [] };
        cmsConfigRef.current = nextClean;
        scheduleCmsCloudSync(nextClean);
        return nextClean;
      });
    },
    [scheduleCmsCloudSync]
  );

  // Firebase Product CRUD Operations
  const createFirestoreProduct = useCallback(
    async (initialData = {}) => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) {
        throw new Error('ADMIN_AUTH_REQUIRED');
      }
      setProductSaving(true);
      try {
        const requestedId =
          typeof initialData.id === 'string' && initialData.id.trim()
            ? initialData.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128)
            : '';
        const newId =
          requestedId || `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const clean = sanitizeProductFields({
          name: 'منتج جديد فاخر',
          description: 'وصف تفصيلي للمنتج الجديد...',
          images: [BRAND_IDENTITY_IMAGE],
          categoryId: cmsConfig.categories?.[0]?.id || '',
          price: 1500,
          originalPrice: 1900,
          discountPercent: 21,
          couponCode: 'KING10',
          couponPrice: 1350,
          rating: 4.9,
          reviewsCount: 12,
          featured: false,
          visible: true,
          stock: 10,
          options: [{ name: 'اللون', values: ['ذهبي', 'أسود'] }],
          ...initialData,
          id: newId,
        });

        const payload = {
          ...clean,
          id: clean.id,
          authorId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (estimateDocPayloadBytes(payload) > 900000) {
          throw new Error('حجم صور المنتج يتجاوز الحد المسموح. يرجى تقليل عدد أو حجم الصور.');
        }

        await setDoc(doc(db, 'products', clean.id), payload);
        return { ...clean, createdAt: Date.now() };
      } catch (err) {
        logFirestoreContext(err, OperationType.CREATE, 'products');
        throw err;
      } finally {
        setProductSaving(false);
      }
    },
    [isFirebaseAdmin, firebaseUser, cmsConfig.categories]
  );

  const updateFirestoreProduct = useCallback(
    async (productId, patch) => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) {
        throw new Error('ADMIN_AUTH_REQUIRED');
      }
      setProductSaving(true);
      try {
        const existing = firestoreProducts.find((p) => p.id === productId);
        let baseData = existing;
        if (!baseData) {
          const snap = await getDoc(doc(db, 'products', productId));
          if (!snap.exists()) throw new Error('المنتج غير موجود في قاعدة البيانات.');
          baseData = firestoreDocToProduct(snap.id, snap.data());
        }

        const merged = { ...baseData, ...patch, id: productId };
        const clean = sanitizeProductFields(merged);

        const updatePayload = {
          name: clean.name,
          description: clean.description,
          images: clean.images,
          categoryId: clean.categoryId,
          price: clean.price,
          originalPrice: clean.originalPrice,
          discountPercent: clean.discountPercent,
          couponCode: clean.couponCode,
          couponPrice: clean.couponPrice,
          rating: clean.rating,
          reviewsCount: clean.reviewsCount,
          featured: clean.featured,
          visible: clean.visible,
          stock: clean.stock,
          options: clean.options,
          updatedAt: serverTimestamp(),
        };

        if (estimateDocPayloadBytes(updatePayload) > 900000) {
          throw new Error('حجم صور المنتج يتجاوز الحد الأقصى لمستند قاعدة البيانات. احذف بعض الصور الكبيرة.');
        }

        await updateDoc(doc(db, 'products', productId), updatePayload);
        return true;
      } catch (err) {
        logFirestoreContext(err, OperationType.UPDATE, `products/${productId}`);
        throw err;
      } finally {
        setProductSaving(false);
      }
    },
    [isFirebaseAdmin, firebaseUser, firestoreProducts]
  );

  const deleteFirestoreProduct = useCallback(
    async (productId) => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) {
        throw new Error('ADMIN_AUTH_REQUIRED');
      }
      setProductSaving(true);
      try {
        await deleteDoc(doc(db, 'products', productId));
        setCmsConfig((prev) => {
          const next = deleteCmsEntry(prev, { type: 'product', id: productId });
          const cleanNext = { ...next, products: [] };
          scheduleCmsCloudSync(cleanNext);
          return cleanNext;
        });
        return true;
      } catch (err) {
        logFirestoreContext(err, OperationType.DELETE, `products/${productId}`);
        throw err;
      } finally {
        setProductSaving(false);
      }
    },
    [isFirebaseAdmin, firebaseUser, scheduleCmsCloudSync]
  );

  const uploadProductImagesToCloud = useCallback(
    async (productId, files, onProgress) => {
      const results = [];
      const failedIndices = [];
      let failedCount = 0;
      const canUseStorage = Boolean(
        isFirebaseAdmin && firebaseUser?.emailVerified
      );

      for (let i = 0; i < files.length; i += 1) {
        try {
          const url = await uploadProductImageSmart(productId, files[i], i, canUseStorage);
          results.push(url);
        } catch {
          failedCount += 1;
          failedIndices.push(i);
        }
        if (typeof onProgress === 'function') {
          onProgress(i + 1, files.length);
        }
      }
      return { uploaded: results, failedCount, failedIndices };
    },
    [isFirebaseAdmin, firebaseUser]
  );

  const exportCmsJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(cms, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kings-lux-store-cms-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [cms]);

  const importCmsJson = useCallback(
    (jsonText) => {
      const parsed = JSON.parse(jsonText);
      const normalized = normalizeStoreCmsData(parsed);
      const clean = { ...normalized, products: [] };
      cmsConfigRef.current = clean;
      setCmsDirty(true);
      setCmsConfig(clean);
      scheduleCmsCloudSync(clean);
    },
    [scheduleCmsCloudSync]
  );

  const resetCmsDefaults = useCallback(() => {
    const clean = { ...DEFAULT_STORE_DATA, products: [] };
    cmsConfigRef.current = clean;
    setCmsDirty(true);
    setCmsConfig(clean);
    scheduleCmsCloudSync(clean);
  }, [scheduleCmsCloudSync]);

  const getAdminAuthHeaders = useCallback(() => {
    const headers = { 'x-requested-with': 'KingsLux' };
    if (adminSessionTokenRef.current) {
      headers.Authorization = `Bearer ${adminSessionTokenRef.current}`;
    }
    return headers;
  }, []);

  const unlockAdmin = useCallback(async (passcode) => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-requested-with': 'KingsLux',
        },
        body: JSON.stringify({ password: String(passcode || '') }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.ok && json?.authenticated) {
        const token = typeof json.token === 'string' ? json.token : '';
        adminSessionTokenRef.current = token;
        setAdminSessionToken(token);
        setAdminUnlocked(true);
        return { ok: true };
      }
      return {
        ok: false,
        error: json?.error || 'كلمة المرور غير صحيحة.',
      };
    } catch {
      return {
        ok: false,
        error: 'تعذر الاتصال بخادم التحقق. حاول مرة أخرى.',
      };
    }
  }, []);

  const changeAdminPassword = useCallback(
    async (currentPassword, newPassword) => {
      try {
        const res = await fetch('/api/admin/change-password', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getAdminAuthHeaders(),
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.ok) {
          if (typeof json.token === 'string' && json.token) {
            adminSessionTokenRef.current = json.token;
            setAdminSessionToken(json.token);
          }
          return {
            ok: true,
            message: json.message || 'تم تحديث كلمة المرور وحفظها بتشفير آمن بنجاح.',
          };
        }
        return {
          ok: false,
          error: json?.error || 'تعذر تحديث كلمة المرور.',
        };
      } catch {
        return {
          ok: false,
          error: 'تعذر الاتصال بالخادم لتحديث كلمة المرور.',
        };
      }
    },
    [getAdminAuthHeaders]
  );

  const exchangeGoogleUserForAdminSession = useCallback(async (user) => {
    const email = String(user?.email || '').trim().toLowerCase();
    const allowed = Boolean(
      user &&
        user.emailVerified &&
        email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    if (!allowed) {
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        error: `تم الدخول بحساب (${user?.email || 'غير معروف'}) ولكنه غير مصرح له بصلاحيات الإدارة. المسموح فقط: ${BOOTSTRAPPED_ADMIN_EMAIL}`,
      };
    }

    const idToken = await user.getIdToken(true);
    const res = await fetch('/api/admin/login-google', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-requested-with': 'KingsLux',
      },
      body: JSON.stringify({ idToken }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.ok && json?.authenticated) {
      const token = typeof json.token === 'string' ? json.token : '';
      adminSessionTokenRef.current = token;
      setAdminSessionToken(token);
      setAdminUnlocked(true);
      return { ok: true, email: user.email };
    }
    return {
      ok: false,
      error: json?.error || 'تعذر توثيق جلسة Google على الخادم.',
    };
  }, []);

  const unlockAdminWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthMessage('');
    try {
      // If the verified authorized admin is already signed into Firebase Auth in this browser, reuse their session cleanly without popup friction; otherwise prompt Google Sign-In
      const existingEmail = String(auth.currentUser?.email || '').trim().toLowerCase();
      let targetUser =
        auth.currentUser &&
        auth.currentUser.emailVerified &&
        existingEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
          ? auth.currentUser
          : null;

      if (!targetUser) {
        const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
        targetUser = result.user;
      }

      if (!targetUser) {
        return { ok: false, error: 'تعذر إتمام تسجيل الدخول بحساب Google.' };
      }

      const sessionRes = await exchangeGoogleUserForAdminSession(targetUser);
      if (!sessionRes.ok) {
        setAuthMessage(sessionRes.error || '');
        return sessionRes;
      }
      setAuthMessage('تم تسجيل الدخول بحساب الإدارة المعتمد بنجاح.');
      return { ok: true };
    } catch (err) {
      const code = err && typeof err === 'object' ? err.code : '';
      let msg = 'تعذر تسجيل الدخول عبر Google. تأكد من السماح بالنوافذ المنبثقة.';
      if (code === 'auth/popup-closed-by-user') {
        msg = 'تم إغلاق نافذة تسجيل الدخول.';
      } else if (code === 'auth/popup-blocked') {
        msg = 'تم حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.';
      } else if (code === 'auth/network-request-failed') {
        msg =
          'تعذر الاتصال بنافذة Google بسبب قيود المتصفح أو ضعف الشبكة. جرّب فتح المتجر في تبويب مستقل.';
      } else if (code === 'auth/unauthorized-domain') {
        msg = 'هذا النطاق غير مصرح له بتسجيل الدخول عبر Google في إعدادات Firebase Auth.';
      }
      setAuthMessage(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthBusy(false);
    }
  }, [exchangeGoogleUserForAdminSession]);

  const signInAdminWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      const user = result.user;
      if (!user) return false;

      const email = String(user.email || '').trim().toLowerCase();
      const allowed = Boolean(
        user.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      );

      if (!allowed) {
        await signOut(auth).catch(() => {});
        setAuthMessage(
          `تم الدخول بحساب (${user.email || 'غير معروف'}) ولكنه غير مصرح له بصلاحيات الإدارة. يرجى استخدام البريد الإداري (${BOOTSTRAPPED_ADMIN_EMAIL}).`
        );
        return false;
      }

      setAuthMessage('تم ربط حساب الإدارة بنجاح — جميع التعديلات تُحفظ في قاعدة البيانات مباشرة.');
      return true;
    } catch (err) {
      const code = err && typeof err === 'object' ? err.code : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthMessage('تم إغلاق نافذة تسجيل الدخول.');
      } else if (code === 'auth/popup-blocked') {
        setAuthMessage('تم حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.');
      } else if (code === 'auth/network-request-failed') {
        setAuthMessage(
          'تعذر الاتصال بنافذة Google بسبب قيود المتصفح أو ضعف الشبكة. جرّب فتح المتجر في تبويب متصفح مستقل أو استخدام متصفح Chrome.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthMessage('هذا النطاق غير مصرح له بتسجيل الدخول عبر Google في إعدادات Firebase Auth.');
      } else {
        setAuthMessage('تعذر تسجيل الدخول عبر Google. تأكد من السماح بالنوافذ المنبثقة.');
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutAdminGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setAuthMessage('');
    } catch (err) {
      console.error('Admin signOut error:', err);
      setAuthMessage('تعذر تسجيل الخروج حالياً. حاول مرة أخرى.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const lockAdmin = useCallback(() => {
    const activeToken = adminSessionTokenRef.current;
    const wasUnlocked = adminUnlockedRef.current || Boolean(activeToken);
    adminSessionTokenRef.current = '';
    setAdminSessionToken('');
    setAdminUnlocked(false);
    if (wasUnlocked) {
      const headers = { 'x-requested-with': 'KingsLux' };
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers,
      }).catch(() => {});
    }
  }, []);

  const resetCustomerSession = useCallback(() => {
    setProfile({
      name: 'عميل Kings Lux',
      phone: '',
      avatarUrl: BRAND_IDENTITY_IMAGE,
      language: 'العربية',
    });
    setCart([]);
    setFavorites([]);
    setAppliedCoupon('');
  }, []);

  const contextValue = useMemo(
    () => ({
      cms,
      t,
      updateCms,
      cmsDirty,
      cmsSaving,
      saveCmsChanges,
      exportCmsJson,
      importCmsJson,
      resetCmsDefaults,
      productsLoading,
      productsError,
      productSaving,
      createFirestoreProduct,
      updateFirestoreProduct,
      deleteFirestoreProduct,
      uploadProductImagesToCloud,
      firebaseUser,
      authReady,
      isFirebaseAdmin,
      authBusy,
      authMessage,
      signInAdminWithGoogle,
      signOutAdminGoogle,
      cart,
      resolvedCartItems,
      cartSummary,
      appliedCoupon,
      setAppliedCoupon,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      favorites,
      toggleFavorite,
      orders,
      placeOrder,
      reviewOrder,
      resubmitOrderProof,
      deleteOrder,
      profile,
      setProfile,
      accountExtras,
      setAccountExtras,
      giftModalOpen,
      openGiftModal,
      dismissGiftModal,
      adminUnlocked,
      adminSessionToken,
      getAdminAuthHeaders,
      unlockAdmin,
      unlockAdminWithGoogle,
      changeAdminPassword,
      lockAdmin,
      dbSyncStatus,
      syncReleaseAndSecurityToDb,
      refreshDbReleaseStatus,
      resetCustomerSession,
      storageError,
    }),
    [
      cms,
      t,
      updateCms,
      cmsDirty,
      cmsSaving,
      saveCmsChanges,
      exportCmsJson,
      importCmsJson,
      resetCmsDefaults,
      productsLoading,
      productsError,
      productSaving,
      createFirestoreProduct,
      updateFirestoreProduct,
      deleteFirestoreProduct,
      uploadProductImagesToCloud,
      firebaseUser,
      authReady,
      isFirebaseAdmin,
      authBusy,
      authMessage,
      signInAdminWithGoogle,
      signOutAdminGoogle,
      cart,
      resolvedCartItems,
      cartSummary,
      appliedCoupon,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      favorites,
      toggleFavorite,
      orders,
      placeOrder,
      reviewOrder,
      resubmitOrderProof,
      deleteOrder,
      profile,
      accountExtras,
      giftModalOpen,
      openGiftModal,
      dismissGiftModal,
      adminUnlocked,
      adminSessionToken,
      getAdminAuthHeaders,
      unlockAdmin,
      unlockAdminWithGoogle,
      changeAdminPassword,
      lockAdmin,
      dbSyncStatus,
      syncReleaseAndSecurityToDb,
      refreshDbReleaseStatus,
      resetCustomerSession,
      storageError,
    ]
  );

  return (
    <StoreContext.Provider value={contextValue}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
