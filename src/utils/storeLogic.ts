export type ProductCategory = 'watches' | 'parfums' | 'jewelry' | 'audio';
export type Model3DType = 'chronograph' | 'parfum' | 'signet' | 'audio';
export type FinishPresetKey = 'royal-gold' | 'obsidian-noir' | 'platinum-ice' | 'rose-imperial';

export type OrderStatus =
  | 'بانتظار دفع رسوم التوصيل'
  | 'بانتظار مراجعة التحويل'
  | 'تم قبول التحويل'
  | 'الطلب مؤكد'
  | 'جاري التجهيز'
  | 'تم الشحن'
  | 'تم التسليم'
  | 'ملغي أو مرفوض'
  | 'قيد انتظار تحويل رسوم الشحن'
  | 'تم تأكيد تحويل الشحن'
  | 'خرجت للتوصيل'
  | 'ملغي';

export type TransferReviewStatus =
  | 'pending_payment'
  | 'pending_review'
  | 'approved'
  | 'rejected';

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'بانتظار دفع رسوم التوصيل',
  'بانتظار مراجعة التحويل',
  'تم قبول التحويل',
  'الطلب مؤكد',
  'جاري التجهيز',
  'تم الشحن',
  'تم التسليم',
  'ملغي أو مرفوض',
];

export const ORDER_TIMELINE_STEPS: OrderStatus[] = [
  'بانتظار دفع رسوم التوصيل',
  'بانتظار مراجعة التحويل',
  'تم قبول التحويل',
  'الطلب مؤكد',
  'جاري التجهيز',
  'تم الشحن',
  'تم التسليم',
];

export const ORDER_STATUS_LEGACY_MAP: Record<string, OrderStatus> = {
  'قيد انتظار تحويل رسوم الشحن': 'بانتظار دفع رسوم التوصيل',
  'تم تأكيد تحويل الشحن': 'تم قبول التحويل',
  'خرجت للتوصيل': 'تم الشحن',
  ملغي: 'ملغي أو مرفوض',
};

export function normalizeOrderStatus(status?: string): OrderStatus {
  if (!status) return 'بانتظار دفع رسوم التوصيل';
  if (ORDER_STATUS_OPTIONS.includes(status as OrderStatus)) {
    return status as OrderStatus;
  }
  return ORDER_STATUS_LEGACY_MAP[status] || 'بانتظار دفع رسوم التوصيل';
}

export const EGYPT_GOVERNORATES: string[] = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'القليوبية',
  'الشرقية',
  'الدقهلية',
  'الغربية',
  'المنوفية',
  'البحيرة',
  'كفر الشيخ',
  'دمياط',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
  'مطروح',
  'جنوب سيناء',
  'شمال سيناء',
  'الوادي الجديد',
];

export const FIXED_SHIPPING_FEE = 50;
export const STORE_WALLET_NUMBER = '01099887766';
export const STORE_INSTAPAY_ADDRESS = 'kingslux@instapay';
export const MAX_PRODUCT_IMAGES = 8;

export interface StoreSettings {
  vodafoneCashNumber: string;
  walletHolderName: string;
  instaPayAddress: string;
  shippingFee: number;
  updatedBy?: string;
}

export interface FinishPreset {
  key: FinishPresetKey;
  labelAr: string;
  labelEn: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
}

export const FINISH_PRESETS: Record<FinishPresetKey, FinishPreset> = {
  'royal-gold': {
    key: 'royal-gold',
    labelAr: 'ذهب ملكي عيار ٢٤',
    labelEn: 'Royal Gold 24K',
    primaryHex: '#E8C15A',
    secondaryHex: '#14080C',
    accentHex: '#F6EFE6',
    metalness: 0.94,
    roughness: 0.16,
  },
  'obsidian-noir': {
    key: 'obsidian-noir',
    labelAr: 'أوبسيديان أسود مطفي',
    labelEn: 'Obsidian Noir',
    primaryHex: '#222228',
    secondaryHex: '#0A0608',
    accentHex: '#E8C15A',
    metalness: 0.78,
    roughness: 0.28,
  },
  'platinum-ice': {
    key: 'platinum-ice',
    labelAr: 'بلاتين جليدي مصقول',
    labelEn: 'Platinum Ice',
    primaryHex: '#E2E8F0',
    secondaryHex: '#14080C',
    accentHex: '#2F6BFF',
    metalness: 0.96,
    roughness: 0.14,
  },
  'rose-imperial': {
    key: 'rose-imperial',
    labelAr: 'ذهب وردي إمبراطوري',
    labelEn: 'Rose Imperial',
    primaryHex: '#E6A89A',
    secondaryHex: '#14080C',
    accentHex: '#F6EFE6',
    metalness: 0.92,
    roughness: 0.18,
  },
};

export interface LuxuryProduct {
  id: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  categoryLabel: string;
  price: number;
  originalPrice?: number;
  shippingFee: number;
  stock: number;
  imageUrl?: string;
  images?: string[];
  modelType: Model3DType;
  defaultFinish: FinishPresetKey;
  description: string;
  specs: string[];
  editionNote: string;
  status: 'active' | 'archived';
  authorId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  price: number;
  shippingFee: number;
  imageUrl?: string;
  modelType: Model3DType;
  selectedFinish: FinishPresetKey;
  quantity: number;
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  governorate?: string;
  cityArea?: string;
  shippingAddress: string;
  ageConfirmed: boolean;
  requireRegionFields?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
}

export const INITIAL_PRODUCTS: LuxuryProduct[] = [
  {
    id: 'royal-chronograph-01',
    name: 'ساعة رويال كرونوغراف توربيون',
    subtitle: 'Calibre KL-01 · هيكل تيتانيوم وذهب عيار ١٨',
    category: 'watches',
    categoryLabel: 'الساعات الفاخرة',
    price: 18500,
    originalPrice: 22500,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 7,
    imageUrl: '',
    images: [],
    modelType: 'chronograph',
    defaultFinish: 'royal-gold',
    description:
      'ساعة ميكانيكية فاخرة بتصميم هيكلي مكشوف (Skeleton Tourbillon) تجمع بين التيتانيوم الأسود المعالج بالـ DLC وإطار مثمن من الذهب المصقول يدوياً مع زجاج ياقوتي مزدوج.',
    specs: [
      'حركة أوتوماتيكية احتياطي طاقة 72 ساعة',
      'زجاج كريستال ياقوتي مقاوم للخدش',
      'مقاومة الماء حتى عمق 100 متر',
      'إصدار مرقم ومحدود بشهادة أصالة ملكية',
    ],
    editionNote: 'إصدار محدود',
    status: 'active',
    authorId: 'system_seed',
  },
  {
    id: 'obsidian-parfum-02',
    name: 'عطر أوبسيديان رويال إكستريت',
    subtitle: 'Extrait de Parfum 100ml · عود كمبودي وعنبر ملكي',
    category: 'parfums',
    categoryLabel: 'العطور الملكية',
    price: 4200,
    originalPrice: 5200,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 14,
    imageUrl: '',
    images: [],
    modelType: 'parfum',
    defaultFinish: 'obsidian-noir',
    description:
      'خلاصة عطرية نادرة بتركيز 38% من دهن العود المعتق والزعفران الإيراني والعنبر الدافئ، محفوظة في زجاجة كريستال سوداء مقطوعة هندسياً مع غطاء تاج معدني ثقيل.',
    specs: [
      'تركيز Extrait de Parfum يدوم أكثر من 36 ساعة',
      'الافتتاحية: البرغموت المدخن والزعفران الأحمر',
      'القلب: الورد الدمشقي وخشب الصندل',
      'القاعدة: العود الملكي والمسك الأسود والعنبر',
    ],
    editionNote: 'الأكثر طلباً',
    status: 'active',
    authorId: 'system_seed',
  },
  {
    id: 'imperial-signet-03',
    name: 'خاتم الإمبراطورية الأونيكس والذهب',
    subtitle: 'حجر أونيكس أسود طبيعي · صياغة يدوية ثقيلة',
    category: 'jewelry',
    categoryLabel: 'المجوهرات والإكسسوارات',
    price: 6800,
    originalPrice: 0,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 5,
    imageUrl: '',
    images: [],
    modelType: 'signet',
    defaultFinish: 'rose-imperial',
    description:
      'خاتم ملكي بتصميم ثماني الأضلاع مرصع بحجر الأونيكس الأسود المصقول محاط بمسامير دقيقة وشعار الملوك البارز، مصمم ليمنح حضوراً استثنائياً.',
    specs: [
      'حجر أونيكس أسود طبيعي مقطوع بدقة ليزرية',
      'بطانة داخلية مريحة مصقولة (Comfort Fit)',
      'مقاوم للأكسدة وتغير اللون مدى الحياة',
      'يأتي في صندوق خشب الأبنوس الفاخر',
    ],
    editionNote: 'صياغة يدوية',
    status: 'active',
    authorId: 'system_seed',
  },
  {
    id: 'titanium-audio-04',
    name: 'سماعة تيتانيوم أكوستيك الملكية',
    subtitle: 'Studio Reference Planar · عزل صوتي هجين',
    category: 'audio',
    categoryLabel: 'الصوتيات الفاخرة',
    price: 12400,
    originalPrice: 14800,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 9,
    imageUrl: '',
    images: [],
    modelType: 'audio',
    defaultFinish: 'platinum-ice',
    description:
      'سماعة رأس مرجعية منحوتة من التيتانيوم المصمت والجلد الطبيعي الفاخر، مزودة بمحركات مغناطيسية مستوية (Planar Magnetic) لتجربة صوتية نقية ثلاثية الأبعاد.',
    specs: [
      'محركات Planar Magnetic بقطر 50 ملم',
      'هيكل تيتانيوم CNC مع وسائد جلد طبيعي',
      'بطارية تدوم حتى 45 ساعة مع شحن فائق السرعة',
      'كابل صوتي مضفر مطلي بالذهب عيار 24',
    ],
    editionNote: 'إصدار خاص',
    status: 'active',
    authorId: 'system_seed',
  },
  {
    id: 'sovereign-chronograph-05',
    name: 'ساعة سيفرن مون فيز بلاتينيوم',
    subtitle: 'Calibre KL-09 · مؤشر أطوار القمر الفلكي',
    category: 'watches',
    categoryLabel: 'الساعات الفاخرة',
    price: 22900,
    originalPrice: 25900,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 3,
    imageUrl: '',
    images: [],
    modelType: 'chronograph',
    defaultFinish: 'platinum-ice',
    description:
      'تحفة ساعاتية تجمع بين تعقيد أطوار القمر الفلكي والكرونوغراف ثنائي الأزرار في علبة مصقولة بلمسة البلاتين الجليدي وعقارب مضيئة.',
    specs: [
      'تعقيد أطوار القمر بدقة 122 سنة',
      'جسور حركة مطلية بالروديوم الأسود',
      'حزام تيتانيوم مدمج بقفل فراشة مزدوج',
      'ضمان دولي شامل لمدة 5 سنوات',
    ],
    editionNote: 'ندرة عالية',
    status: 'active',
    authorId: 'system_seed',
  },
  {
    id: 'royal-amber-elixir-06',
    name: 'إكسير العنبر الإمبراطوري المذهب',
    subtitle: 'Parfum Absolu 75ml · عنبر حوت وفانيليا مدغشقر',
    category: 'parfums',
    categoryLabel: 'العطور الملكية',
    price: 5100,
    originalPrice: 0,
    shippingFee: FIXED_SHIPPING_FEE,
    stock: 11,
    imageUrl: '',
    images: [],
    modelType: 'parfum',
    defaultFinish: 'royal-gold',
    description:
      'تركيبة ملكية دافئة تمزج بين العنبر الأشهب النادر وحبوب التونكا المحمصة والجلد الإيطالي الفاخر في قارورة ذهبية فاخرة.',
    specs: [
      'تعتيق طبيعي في براميل البلوط لمدة 6 أشهر',
      'بخاخ ميكروي يوزع العطر كضباب مخملي',
      'مناسب للسهرات والمناسبات الرسمية الفاخرة',
      'تغليف جلدي مبطن بالحرير الأسود',
    ],
    editionNote: 'حصري للمتجر',
    status: 'active',
    authorId: 'system_seed',
  },
];

export function hasActiveDiscount(product: {
  price?: number;
  originalPrice?: number;
}): boolean {
  const price = Number(product?.price || 0);
  const original = Number(product?.originalPrice || 0);
  return price > 0 && original > price;
}

export function computeDiscountPercent(
  price: number,
  originalPrice?: number
): number {
  const p = Number(price || 0);
  const o = Number(originalPrice || 0);
  if (p <= 0 || o <= p) return 0;
  return Math.round(((o - p) / o) * 100);
}

export function normalizeProductImages(
  imageUrl?: string,
  images?: unknown
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const pushUnique = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const trimmed = raw.trim().slice(0, 2000);
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  };

  pushUnique(imageUrl);
  if (Array.isArray(images)) {
    for (const item of images) {
      if (ordered.length >= MAX_PRODUCT_IMAGES) break;
      pushUnique(item);
    }
  }
  return ordered.slice(0, MAX_PRODUCT_IMAGES);
}

export function buildFirestorePrefixRange(
  searchQuery: string
): { start: string; end: string } | null {
  const trimmed = (searchQuery || '').trim();
  if (!trimmed) return null;
  return {
    start: trimmed,
    end: `${trimmed}\uf8ff`,
  };
}

export function filterProductsByNameOrDescription(
  products: LuxuryProduct[],
  searchQuery: string
): LuxuryProduct[] {
  const query = (searchQuery || '').trim().toLowerCase();
  if (!query) {
    return products.filter((item) => item.status === 'active');
  }
  return products.filter((item) => {
    if (item.status !== 'active') return false;
    const nameMatch = (item.name || '').toLowerCase().includes(query);
    const descMatch = (item.description || '').toLowerCase().includes(query);
    const subtitleMatch = (item.subtitle || '').toLowerCase().includes(query);
    return nameMatch || descMatch || subtitleMatch;
  });
}

export function filterAndSortProducts(
  products: LuxuryProduct[],
  options: {
    category?: string;
    searchQuery?: string;
    sortBy?: 'featured' | 'price-asc' | 'price-desc' | 'discount';
    minPrice?: number | string;
    maxPrice?: number | string;
    availability?: 'all' | 'in-stock' | 'out-of-stock';
  }
): LuxuryProduct[] {
  const category = options.category || 'all';
  const query = (options.searchQuery || '').trim().toLowerCase();
  const sortBy = options.sortBy || 'featured';
  const minPrice =
    options.minPrice !== undefined && options.minPrice !== ''
      ? Number(options.minPrice)
      : null;
  const maxPrice =
    options.maxPrice !== undefined && options.maxPrice !== ''
      ? Number(options.maxPrice)
      : null;
  const availability = options.availability || 'all';

  const filtered = products.filter((item) => {
    if (item.status !== 'active') return false;
    if (category !== 'all' && item.category !== category) return false;
    if (minPrice !== null && Number.isFinite(minPrice) && item.price < minPrice) {
      return false;
    }
    if (maxPrice !== null && Number.isFinite(maxPrice) && item.price > maxPrice) {
      return false;
    }
    const stockNum = Number(item.stock ?? 0);
    if (availability === 'in-stock' && stockNum <= 0) return false;
    if (availability === 'out-of-stock' && stockNum > 0) return false;

    if (query.length > 0) {
      const haystack = `${item.name} ${item.subtitle} ${item.description} ${item.categoryLabel}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  if (sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price);
  }
  if (sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price);
  }
  if (sortBy === 'discount') {
    return [...filtered].sort(
      (a, b) =>
        computeDiscountPercent(b.price, b.originalPrice) -
        computeDiscountPercent(a.price, a.originalPrice)
    );
  }
  return filtered;
}

export function addItemToCart(
  cart: CartItem[],
  product: LuxuryProduct,
  selectedFinish?: FinishPresetKey,
  quantity: number = 1
): CartItem[] {
  const availableStock =
    typeof product.stock === 'number' && Number.isFinite(product.stock)
      ? Math.max(0, Math.floor(product.stock))
      : 20;
  if (availableStock === 0) {
    return cart;
  }

  const maxAllowed = Math.min(20, availableStock);
  const safeQty = Math.max(1, Math.min(maxAllowed, Math.floor(quantity)));
  const finish = selectedFinish || product.defaultFinish;
  const existingIndex = cart.findIndex(
    (item) => item.productId === product.id && item.selectedFinish === finish
  );

  if (existingIndex >= 0) {
    return cart.map((item, idx) =>
      idx === existingIndex
        ? { ...item, quantity: Math.min(maxAllowed, item.quantity + safeQty) }
        : item
    );
  }

  return [
    ...cart,
    {
      productId: product.id,
      name: product.name,
      subtitle: product.subtitle,
      category: product.category,
      price: product.price,
      shippingFee: FIXED_SHIPPING_FEE,
      imageUrl: product.imageUrl || product.images?.[0] || '',
      modelType: product.modelType,
      selectedFinish: finish,
      quantity: safeQty,
    },
  ];
}

export function updateCartItemQuantity(
  cart: CartItem[],
  productId: string,
  selectedFinish: FinishPresetKey,
  newQuantity: number,
  maxStock: number = 20
): CartItem[] {
  if (newQuantity <= 0) {
    return cart.filter(
      (item) => !(item.productId === productId && item.selectedFinish === selectedFinish)
    );
  }
  const safeMax = Math.max(1, Math.min(20, Math.floor(maxStock)));
  const clamped = Math.min(safeMax, Math.floor(newQuantity));
  return cart.map((item) =>
    item.productId === productId && item.selectedFinish === selectedFinish
      ? { ...item, quantity: clamped }
      : item
  );
}

export function validateCartStock(
  cart: CartItem[],
  products: LuxuryProduct[]
): {
  valid: boolean;
  issues: Array<{ productId: string; name: string; requested: number; available: number }>;
} {
  const issues: Array<{
    productId: string;
    name: string;
    requested: number;
    available: number;
  }> = [];

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;
    const available = Math.max(0, Math.floor(Number(product.stock ?? 0)));
    if (available === 0 || item.quantity > available) {
      issues.push({
        productId: item.productId,
        name: item.name,
        requested: item.quantity,
        available,
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function calculateCartTotals(cart: CartItem[]): {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  remainingOnDelivery: number;
  payNowAmount: number;
  payOnDeliveryAmount: number;
  totalAmount: number;
} {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = cart.length === 0 ? 0 : FIXED_SHIPPING_FEE;
  const totalAmount = subtotal + shippingFee;
  const remainingOnDelivery = subtotal;

  return {
    itemCount,
    subtotal,
    shippingFee,
    remainingOnDelivery,
    payNowAmount: shippingFee,
    payOnDeliveryAmount: subtotal,
    totalAmount,
  };
}

export function validateCheckoutForm(input: CheckoutFormInput): ValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};

  const name = (input.customerName || '').trim();
  if (name.length < 2 || name.length > 100) {
    errors.customerName = 'يرجى إدخال اسم العميل بالكامل (٢ إلى ١٠٠ حرف).';
  }

  const phone = (input.customerPhone || '').trim();
  if (phone.length < 8 || phone.length > 24 || !/^[0-9+\-\s()]+$/.test(phone)) {
    errors.customerPhone = 'يرجى إدخال رقم هاتف صحيح للتواصل عند التسليم (٨ إلى ٢٤ رقماً).';
  }

  if (input.requireRegionFields) {
    const gov = (input.governorate || '').trim();
    if (gov.length < 2 || gov.length > 80) {
      errors.governorate = 'يرجى اختيار المحافظة.';
    }
    const cityArea = (input.cityArea || '').trim();
    if (cityArea.length < 2 || cityArea.length > 100) {
      errors.cityArea = 'يرجى إدخال المدينة أو المنطقة (٢ إلى ١٠٠ حرف).';
    }
  }

  const address = (input.shippingAddress || '').trim();
  if (address.length < 5 || address.length > 300) {
    errors.shippingAddress =
      'يرجى كتابة العنوان بالتفصيل (الشارع، رقم العقار، العلامة المميزة - ٥ إلى ٣٠٠ حرف).';
  }

  if (input.ageConfirmed !== true) {
    errors.ageConfirmed = 'يجب الإقرار بأن عمرك 18 عاماً فأكثر والموافقة على شروط الشحن.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateWalletPhone(phone: string): { valid: boolean; error?: string } {
  const cleaned = String(phone || '').trim();
  if (!/^01[0125][0-9]{8}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'يرجى إدخال رقم محفظة فودافون كاش مصري صحيح مكون من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015).',
    };
  }
  return { valid: true };
}

export interface VodafoneTransferInput {
  transferSenderName: string;
  transferReference: string;
  transferReceiptUrl: string;
}

export function validateVodafoneTransferInput(
  input: VodafoneTransferInput,
  hasFile: boolean = false
): {
  valid: boolean;
  errors: Partial<Record<keyof VodafoneTransferInput, string>>;
} {
  const errors: Partial<Record<keyof VodafoneTransferInput, string>> = {};

  const sender = String(input.transferSenderName || '').trim();
  if (sender.length < 2 || sender.length > 120) {
    errors.transferSenderName = 'يرجى إدخال اسم صاحب التحويل بالكامل (٢ إلى ١٢٠ حرفاً).';
  }

  const ref = String(input.transferReference || '').trim();
  if (ref.length < 4 || ref.length > 100) {
    errors.transferReference = 'يرجى إدخال رقم العملية أو رقم المحفظة المحوّل منها (٤ أحرف فأكثر).';
  }

  const url = String(input.transferReceiptUrl || '').trim();
  if (!hasFile && url.length < 8) {
    errors.transferReceiptUrl = 'يرجى رفع صورة إيصال التحويل لإرسالها للمراجعة.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildReceiptStoragePath(
  userId: string,
  fileName: string,
  timestamp: number = Date.now()
): string {
  const safeUid = String(userId || 'customer').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'customer';
  const rawName = String(fileName || 'receipt.jpg').trim();
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'receipt.jpg';
  return `receipts/${safeUid}/${timestamp}-${safeName}`;
}

export interface ProductInventoryInput {
  name: string;
  subtitle?: string;
  category: ProductCategory;
  price: number | string;
  originalPrice?: number | string;
  stock: number | string;
  imageUrl?: string;
  images?: string[];
  modelType?: Model3DType;
  defaultFinish?: FinishPresetKey;
  description: string;
  status?: 'active' | 'archived';
}

export function validateProductInventoryInput(input: ProductInventoryInput): {
  valid: boolean;
  errors: Partial<Record<keyof ProductInventoryInput, string>>;
} {
  const errors: Partial<Record<keyof ProductInventoryInput, string>> = {};

  const name = String(input.name || '').trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = 'يرجى إدخال اسم المنتج (٢ إلى ١٢٠ حرفاً).';
  }

  const price = Number(input.price);
  if (!Number.isFinite(price) || price <= 0 || price > 10000000) {
    errors.price = 'يرجى إدخال سعر بيع صحيح أكبر من صفر.';
  }

  if (input.originalPrice !== undefined && String(input.originalPrice).trim() !== '') {
    const orig = Number(input.originalPrice);
    if (!Number.isFinite(orig) || orig < 0 || orig > 10000000) {
      errors.originalPrice = 'السعر قبل الخصم غير صالح.';
    } else if (orig > 0 && Number.isFinite(price) && orig <= price) {
      errors.originalPrice = 'السعر قبل الخصم يجب أن يكون أكبر من سعر البيع الحالي (أو اتركه 0).';
    }
  }

  const stock = Number(input.stock);
  if (!Number.isFinite(stock) || stock < 0 || !Number.isInteger(stock) || stock > 100000) {
    errors.stock = 'يرجى إدخال كمية مخزون صحيحة (٠ أو أكثر).';
  }

  const desc = String(input.description || '').trim();
  if (desc.length < 5 || desc.length > 1200) {
    errors.description = 'يرجى إدخال وصف تفصيلي للمنتج (٥ إلى ١٢٠٠ حرف).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeInventoryStats(products: LuxuryProduct[]): {
  totalSkus: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalValuation: number;
} {
  let totalUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalValuation = 0;

  for (const item of products) {
    const qty = Math.max(0, Number(item.stock ?? 0));
    const price = Math.max(0, Number(item.price ?? 0));
    totalUnits += qty;
    totalValuation += qty * price;
    if (qty === 0) {
      outOfStockCount += 1;
    } else if (qty <= 3) {
      lowStockCount += 1;
    }
  }

  return {
    totalSkus: products.length,
    totalUnits,
    lowStockCount,
    outOfStockCount,
    totalValuation,
  };
}

export interface AnalyticsOrderLike {
  id: string;
  status: string;
  subtotal: number;
  shippingFee: number;
  transferReviewStatus?: string;
  items?: Array<{ productId?: string; name?: string; quantity?: number; price?: number }>;
  itemsSummary?: string;
}

export function computeOrderAnalytics(
  orders: AnalyticsOrderLike[],
  products: LuxuryProduct[]
): {
  totalOrders: number;
  newOrdersCount: number;
  pendingReviewCount: number;
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  totalSoldProductsValue: number;
  totalCollectedShippingFees: number;
  topSellingProducts: Array<{ name: string; units: number; revenue: number }>;
  lowStockProducts: LuxuryProduct[];
  outOfStockProducts: LuxuryProduct[];
} {
  let newOrdersCount = 0;
  let pendingReviewCount = 0;
  let completedOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let totalSoldProductsValue = 0;
  let totalCollectedShippingFees = 0;

  const productTally = new Map<string, { name: string; units: number; revenue: number }>();

  const confirmedStatuses = new Set<string>([
    'تم قبول التحويل',
    'الطلب مؤكد',
    'جاري التجهيز',
    'تم الشحن',
    'تم التسليم',
  ]);

  for (const ord of orders) {
    const norm = normalizeOrderStatus(ord.status);
    if (norm === 'بانتظار دفع رسوم التوصيل') {
      newOrdersCount += 1;
    } else if (norm === 'بانتظار مراجعة التحويل') {
      pendingReviewCount += 1;
    } else if (norm === 'تم التسليم') {
      completedOrdersCount += 1;
    } else if (norm === 'ملغي أو مرفوض') {
      cancelledOrdersCount += 1;
    }

    if (norm !== 'ملغي أو مرفوض') {
      totalSoldProductsValue += Number(ord.subtotal || 0);
      if (Array.isArray(ord.items)) {
        for (const item of ord.items) {
          const key = item.productId || item.name || 'item';
          const label = item.name || 'منتج ملكي';
          const qty = Math.max(1, Number(item.quantity || 1));
          const rev = qty * Number(item.price || 0);
          const prev = productTally.get(key) || { name: label, units: 0, revenue: 0 };
          prev.units += qty;
          prev.revenue += rev;
          productTally.set(key, prev);
        }
      }
    }

    if (confirmedStatuses.has(norm) || ord.transferReviewStatus === 'approved') {
      totalCollectedShippingFees += Number(ord.shippingFee || FIXED_SHIPPING_FEE);
    }
  }

  const topSellingProducts = Array.from(productTally.values())
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
    .slice(0, 5);

  const lowStockProducts = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 3);
  const outOfStockProducts = products.filter((p) => Number(p.stock) === 0);

  return {
    totalOrders: orders.length,
    newOrdersCount,
    pendingReviewCount,
    completedOrdersCount,
    cancelledOrdersCount,
    totalSoldProductsValue,
    totalCollectedShippingFees,
    topSellingProducts,
    lowStockProducts,
    outOfStockProducts,
  };
}

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

export function validateProductImageFile(file: {
  name?: string;
  size?: number;
  type?: string;
} | null | undefined): { valid: boolean; error?: string } {
  if (!file || !file.name) {
    return { valid: false, error: 'يرجى اختيار ملف صورة صالح.' };
  }
  const mime = String(file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
    return {
      valid: false,
      error: 'صيغة الملف غير مدعومة. يرجى رفع صورة بصيغة JPG أو PNG أو WEBP.',
    };
  }
  const size = Number(file.size ?? 0);
  if (size <= 0) {
    return { valid: false, error: 'ملف الصورة فارغ.' };
  }
  if (size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).',
    };
  }
  return { valid: true };
}

export function buildProductStoragePath(
  fileName: string,
  timestamp: number = Date.now()
): string {
  const rawName = String(fileName || 'product.jpg').trim();
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'product.jpg';
  return `products/${timestamp}-${safeName}`;
}

export function computeExplodedOffset(
  basePosition: [number, number, number],
  explosionVector: [number, number, number],
  explodedFactor: number
): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, explodedFactor));
  return [
    Number((basePosition[0] + explosionVector[0] * clamped).toFixed(4)),
    Number((basePosition[1] + explosionVector[1] * clamped).toFixed(4)),
    Number((basePosition[2] + explosionVector[2] * clamped).toFixed(4)),
  ];
}

export function formatCurrency(amount: number): string {
  return `${Number(amount || 0).toLocaleString('en-US')} ج.م`;
}

// ============================================================================
// Attendance Logs & File Records (سجلات الحضور والملفات)
// ============================================================================

export type AttendanceStatus = 'حاضر' | 'انصراف' | 'متأخر' | 'مأمورية' | 'إجازة';
export const ATTENDANCE_STATUS_OPTIONS: AttendanceStatus[] = [
  'حاضر',
  'انصراف',
  'متأخر',
  'مأمورية',
  'إجازة',
];

export interface AttendanceLog {
  id: string;
  staffName: string;
  roleTitle: string;
  date: string; // YYYY-MM-DD
  checkInTime: string;
  checkOutTime: string;
  status: AttendanceStatus;
  notes: string;
  authorId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceLogInput {
  staffName: string;
  roleTitle: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  notes?: string;
}

export function validateAttendanceLogInput(input: AttendanceLogInput): {
  valid: boolean;
  errors: Partial<Record<keyof AttendanceLogInput, string>>;
} {
  const errors: Partial<Record<keyof AttendanceLogInput, string>> = {};

  const staffName = String(input.staffName || '').trim();
  if (staffName.length < 2 || staffName.length > 100) {
    errors.staffName = 'يرجى إدخال اسم الموظف أو المشرف (٢ إلى ١٠٠ حرف).';
  }

  const roleTitle = String(input.roleTitle || '').trim();
  if (roleTitle.length < 2 || roleTitle.length > 80) {
    errors.roleTitle = 'يرجى إدخال المسمى الوظيفي أو القسم (٢ إلى ٨٠ حرفاً).';
  }

  const date = String(input.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = 'يرجى اختيار تاريخ صحيح بصيغة YYYY-MM-DD.';
  }

  const checkInTime = String(input.checkInTime || '').trim();
  if (checkInTime.length < 1 || checkInTime.length > 16) {
    errors.checkInTime = 'يرجى تحديد وقت الحضور.';
  }

  const checkOutTime = String(input.checkOutTime || '').trim();
  if (checkOutTime.length > 16) {
    errors.checkOutTime = 'صيغة وقت الانصراف غير صالحة.';
  }

  if (!ATTENDANCE_STATUS_OPTIONS.includes(input.status)) {
    errors.status = 'يرجى اختيار حالة حضور صحيحة.';
  }

  const notes = String(input.notes || '').trim();
  if (notes.length > 400) {
    errors.notes = 'الملاحظات يجب ألا تتجاوز ٤٠٠ حرف.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeAttendanceStats(logs: AttendanceLog[]): {
  totalRecords: number;
  presentCount: number;
  checkedOutCount: number;
  lateCount: number;
  missionOrLeaveCount: number;
} {
  let presentCount = 0;
  let checkedOutCount = 0;
  let lateCount = 0;
  let missionOrLeaveCount = 0;

  for (const log of logs) {
    if (log.status === 'حاضر') presentCount += 1;
    else if (log.status === 'انصراف') checkedOutCount += 1;
    else if (log.status === 'متأخر') lateCount += 1;
    else if (log.status === 'مأمورية' || log.status === 'إجازة') missionOrLeaveCount += 1;
  }

  return {
    totalRecords: logs.length,
    presentCount,
    checkedOutCount,
    lateCount,
    missionOrLeaveCount,
  };
}

export type FileLogCategory =
  | 'مستند شحن'
  | 'فاتورة طلب'
  | 'صورة منتج'
  | 'عقد وتصريح'
  | 'ملف عام';

export const FILE_LOG_CATEGORIES: FileLogCategory[] = [
  'مستند شحن',
  'فاتورة طلب',
  'صورة منتج',
  'عقد وتصريح',
  'ملف عام',
];

export interface FileLogRecord {
  id: string;
  fileName: string;
  category: FileLogCategory;
  fileType: string;
  fileSize: number;
  storagePath: string;
  downloadUrl: string;
  uploadedBy: string;
  relatedNote: string;
  authorId: string;
  createdAtText?: string;
}

export interface FileLogInput {
  fileName: string;
  category: FileLogCategory;
  relatedNote?: string;
  downloadUrl?: string;
}

export const MAX_ADMIN_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateAdminDocumentFile(file: {
  name?: string;
  size?: number;
  type?: string;
} | null | undefined): { valid: boolean; error?: string } {
  if (!file || !file.name) {
    return { valid: false, error: 'يرجى اختيار ملف لرفعه وتوثيقه في السجل.' };
  }
  const size = Number(file.size ?? 0);
  if (size <= 0) {
    return { valid: false, error: 'الملف المختار فارغ ولا يمكن رفعه.' };
  }
  if (size > MAX_ADMIN_FILE_BYTES) {
    return {
      valid: false,
      error: 'حجم الملف يتجاوز الحد الأقصى المسموح به (15 ميجابايت).',
    };
  }
  return { valid: true };
}

export function validateFileLogInput(
  input: FileLogInput,
  hasFileOrUrl: boolean
): {
  valid: boolean;
  errors: Partial<Record<keyof FileLogInput | 'file', string>>;
} {
  const errors: Partial<Record<keyof FileLogInput | 'file', string>> = {};

  const fileName = String(input.fileName || '').trim();
  if (fileName.length < 1 || fileName.length > 180) {
    errors.fileName = 'يرجى إدخال اسم الملف (١ إلى ١٨٠ حرفاً).';
  }

  if (!FILE_LOG_CATEGORIES.includes(input.category)) {
    errors.category = 'يرجى اختيار تصنيف ملف صحيح.';
  }

  const relatedNote = String(input.relatedNote || '').trim();
  if (relatedNote.length > 400) {
    errors.relatedNote = 'الملاحظة المرجعية يجب ألا تتجاوز ٤٠٠ حرف.';
  }

  if (!hasFileOrUrl) {
    errors.file = 'يرجى رفع ملف إلى Storage أو إدخال رابط ملف مباشر.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildAdminFileStoragePath(
  fileName: string,
  timestamp: number = Date.now()
): string {
  const rawName = String(fileName || 'document.pdf').trim();
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'document.pdf';
  return `admin-files/${timestamp}-${safeName}`;
}

export function formatFileSize(bytes: number): string {
  const size = Math.max(0, Number(bytes) || 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export function buildAttendanceCsv(logs: AttendanceLog[]): string {
  const header = ['الموظف', 'المسمى الوظيفي', 'التاريخ', 'وقت الحضور', 'وقت الانصراف', 'الحالة', 'ملاحظات'];
  const rows = logs.map((l) =>
    [
      l.staffName,
      l.roleTitle,
      l.date,
      l.checkInTime,
      l.checkOutTime || '-',
      l.status,
      l.notes || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return `\uFEFF${[header.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
}

export function buildFileLogsCsv(files: FileLogRecord[]): string {
  const header = ['اسم الملف', 'التصنيف', 'النوع', 'الحجم', 'المسؤول', 'المرجع', 'رابط التحميل'];
  const rows = files.map((f) =>
    [
      f.fileName,
      f.category,
      f.fileType,
      formatFileSize(f.fileSize),
      f.uploadedBy,
      f.relatedNote || '',
      f.downloadUrl || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return `\uFEFF${[header.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
}
