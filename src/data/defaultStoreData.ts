export const APP_VERSION = '2.1.1';

export const BRAND_IDENTITY_IMAGE =
  '/assets/aistudio/file_00000000b0fc81f48afd5dd0de5077ed_5682389a.png';

export function buildLuxuryCategorySvg(type: string): string {
  const palette = {
    couples_games: { accent: '#F0C14B', secondary: '#FF2D78' },
    dolls_organs: { accent: '#FFF1B8', secondary: '#FF4FA3' },
    solo_toys: { accent: '#F0C14B', secondary: '#FF2D78' },
    lingerie: { accent: '#FFF1B8', secondary: '#FF4FA3' },
    enhancers: { accent: '#F0C14B', secondary: '#FF1744' },
    lubricants: { accent: '#FFF1B8', secondary: '#FF2D78' },
    gifts: { accent: '#FFF1B8', secondary: '#FF2D78' },
  }[type] || { accent: '#F0C14B', secondary: '#FF2D78' };

  let glyph = '';
  if (type === 'couples_games') {
    glyph = `
      <circle cx="84" cy="102" r="28" fill="none" stroke="url(#g)" stroke-width="5.5"/>
      <circle cx="116" cy="102" r="28" fill="none" stroke="${palette.secondary}" stroke-width="4.5" opacity="0.9"/>
      <path d="M100 66 C100 56, 114 54, 114 64 C114 72, 100 82, 100 82 C100 82, 86 72, 86 64 C86 54, 100 56, 100 66 Z" fill="url(#g)"/>
    `;
  } else if (type === 'dolls_organs') {
    glyph = `
      <path d="M84 54 C84 44, 116 44, 116 54 C116 68, 106 76, 106 86 C106 96, 122 108, 120 124 C118 140, 108 148, 100 148 C92 148, 82 140, 80 124 C78 108, 94 96, 94 86 C94 76, 84 68, 84 54 Z" fill="#140C12" stroke="url(#g)" stroke-width="4.5"/>
      <ellipse cx="100" cy="154" rx="34" ry="8" fill="none" stroke="${palette.secondary}" stroke-width="2.5"/>
      <circle cx="100" cy="116" r="8" fill="${palette.secondary}" fill-opacity="0.35" stroke="#FFF1B8" stroke-width="1.5"/>
    `;
  } else if (type === 'solo_toys') {
    glyph = `
      <path d="M74 146 C80 116, 106 92, 116 64 C122 48, 138 52, 132 68 C122 98, 96 120, 92 146 Z" fill="#140C12" stroke="url(#g)" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="122" cy="62" r="14" fill="none" stroke="${palette.secondary}" stroke-width="2.5" stroke-dasharray="4 3"/>
      <path d="M62 104 Q72 90 82 104" fill="none" stroke="${palette.secondary}" stroke-width="3" stroke-linecap="round"/>
      <path d="M126 116 Q136 102 146 116" fill="none" stroke="url(#g)" stroke-width="3" stroke-linecap="round"/>
    `;
  } else if (type === 'lingerie') {
    glyph = `
      <path d="M74 52 L74 72 M126 52 L126 72" stroke="url(#g)" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M66 74 Q84 86 100 78 Q116 86 134 74 L126 118 Q100 132 74 118 Z" fill="#140C12" stroke="url(#g)" stroke-width="4" stroke-linejoin="round"/>
      <path d="M74 118 L66 146 Q100 156 134 146 L126 118" fill="${palette.secondary}" fill-opacity="0.24" stroke="${palette.secondary}" stroke-width="2.5"/>
      <circle cx="100" cy="84" r="5" fill="#FFF1B8"/>
    `;
  } else if (type === 'enhancers') {
    glyph = `
      <rect x="86" y="46" width="28" height="16" rx="4" fill="url(#g)"/>
      <path d="M70 68 L130 68 L138 144 C138 150 132 154 126 154 L74 154 C68 154 62 150 62 144 Z" fill="#140C12" stroke="url(#g)" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M100 90 C100 82, 114 80, 114 90 C114 100, 100 112, 100 112 C100 112, 86 100, 86 90 C86 80, 100 82, 100 90 Z" fill="${palette.secondary}" stroke="#FFF1B8" stroke-width="2"/>
      <line x1="82" y1="130" x2="118" y2="130" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
    `;
  } else if (type === 'lubricants') {
    glyph = `
      <rect x="90" y="42" width="20" height="18" rx="4" fill="url(#g)"/>
      <rect x="82" y="58" width="36" height="12" rx="4" fill="${palette.secondary}"/>
      <rect x="68" y="72" width="64" height="78" rx="20" fill="#140C12" stroke="url(#g)" stroke-width="4.5"/>
      <path d="M100 88 C100 88, 116 108, 116 119 C116 128, 109 135, 100 135 C91 135, 84 128, 84 119 C84 108, 100 88, 100 88 Z" fill="${palette.secondary}" fill-opacity="0.35" stroke="url(#g)" stroke-width="2.5"/>
    `;
  } else {
    glyph = `
      <rect x="58" y="82" width="84" height="62" rx="8" fill="#140C12" stroke="url(#g)" stroke-width="4"/>
      <rect x="52" y="68" width="96" height="20" rx="6" fill="url(#g)"/>
      <line x1="100" y1="68" x2="100" y2="144" stroke="${palette.secondary}" stroke-width="6"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="320" height="320">
    <defs>
      <radialGradient id="bg" cx="50%" cy="40%" r="70%">
        <stop offset="0%" stop-color="#28121E"/>
        <stop offset="65%" stop-color="#140C12"/>
        <stop offset="100%" stop-color="#07060A"/>
      </radialGradient>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF1B8"/>
        <stop offset="50%" stop-color="#F0C14B"/>
        <stop offset="100%" stop-color="#8A6410"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#bg)"/>
    ${glyph}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildLuxuryBannerSvg(
  _headline: string,
  _subline: string,
  accentHex: string = '#FF2D78'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520" width="1200" height="520">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#07060A"/>
        <stop offset="48%" stop-color="#1C1018"/>
        <stop offset="100%" stop-color="#0A0608"/>
      </linearGradient>
      <radialGradient id="glow" cx="25%" cy="50%" r="55%">
        <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${accentHex}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="goldGlow" cx="76%" cy="38%" r="48%">
        <stop offset="0%" stop-color="#F0C14B" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="#F0C14B" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="goldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#8A6410"/>
        <stop offset="50%" stop-color="#FFF1B8"/>
        <stop offset="100%" stop-color="#D4A017"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="520" fill="url(#bg)"/>
    <rect width="1200" height="520" fill="url(#glow)"/>
    <rect width="1200" height="520" fill="url(#goldGlow)"/>
    <rect x="24" y="24" width="1152" height="472" rx="28" fill="none" stroke="url(#goldStroke)" stroke-width="2" opacity="0.55"/>
    <path d="M 60 410 Q 600 310 1140 410" fill="none" stroke="${accentHex}" stroke-width="2.5" opacity="0.65"/>
    <g transform="translate(240, 210)" opacity="0.88">
      <polygon points="0,-95 95,0 0,95 -95,0" fill="#140C12" stroke="url(#goldStroke)" stroke-width="3"/>
      <polygon points="0,-64 64,0 0,64 -64,0" fill="none" stroke="${accentHex}" stroke-width="2" opacity="0.8"/>
      <polygon points="-36,16 -24,-22 0,2 24,-22 36,16" fill="url(#goldStroke)"/>
      <circle cx="-24" cy="-26" r="4.5" fill="#FFF1B8"/>
      <circle cx="0" cy="-4" r="5" fill="#FFF1B8"/>
      <circle cx="24" cy="-26" r="4.5" fill="#FFF1B8"/>
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface BottomNavItem {
  id: string;
  title: string;
  icon: 'home' | 'bag' | 'flame' | 'user' | 'gift' | 'grid' | 'heart' | 'tag' | 'whatsapp';
  path: string;
  order: number;
  visible: boolean;
  badgeColor: string;
  badgeText?: string;
  isCenter?: boolean;
}

export interface HeaderIconItem {
  id: string;
  title: string;
  icon: 'heart' | 'gift' | 'grid' | 'bell' | 'tag';
  path: string;
  order: number;
  visible: boolean;
  badgeColor: string;
  badgeMode: 'favorites' | 'custom' | 'none';
  badgeText?: string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkType: 'category' | 'product' | 'route' | 'external' | 'none';
  linkValue: string;
  durationMs: number;
  order: number;
  visible: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  imageUrl: string;
  order: number;
  visible: boolean;
}

export type HomeBlockType = 'full_banner' | 'product_row' | 'product_grid' | 'sticky_bar';
export type HomeBlockBgTone = 'black' | 'gold' | 'cream';

export interface HomeBlockItem {
  id: string;
  type: HomeBlockType;
  title: string;
  subtitle?: string;
  buttonText?: string;
  imageUrl?: string;
  icon?: 'sparkles' | 'flame' | 'gift' | 'tag' | 'crown';
  linkType: 'category' | 'product' | 'route' | 'external' | 'none';
  linkValue: string;
  productSource: 'selected' | 'category';
  categoryId?: string;
  productIds: string[];
  bgTone: HomeBlockBgTone;
  order: number;
  visible: boolean;
}

export interface ProductOptionGroup {
  name: string;
  values: string[];
}

export interface ProductCardVisibility {
  showImage: boolean;
  showFavorite: boolean;
  showRating: boolean;
  showDiscount: boolean;
  showOldPrice: boolean;
  showCouponBox: boolean;
}

export interface StoreProduct {
  id: string;
  name: string;
  description: string;
  images: string[];
  categoryId: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  couponCode: string;
  couponPrice: number;
  rating: number;
  reviewsCount: number;
  featured: boolean;
  visible: boolean;
  stock: number;
  options: ProductOptionGroup[];
  createdAt: number;
}

export interface StaticPageEntry {
  slug: string;
  title: string;
  content: string;
}

export interface GiftModalConfig {
  enabled: boolean;
  topImageUrl: string;
  headerBarText: string;
  title: string;
  bodyText: string;
  giftImageUrl: string;
  ctaText: string;
  discountPercent: number;
  couponCode: string;
  closeText: string;
  continueText: string;
  sessionVersion: number;
}

export interface AccountRowItem {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  icon:
    | 'package'
    | 'rotate'
    | 'heart'
    | 'star'
    | 'wallet'
    | 'card'
    | 'share'
    | 'globe'
    | 'map'
    | 'shield'
    | 'help'
    | 'info'
    | 'headphones';
  actionType: 'route' | 'page' | 'external' | 'modal';
  actionValue: string;
  visible: boolean;
  order: number;
}

export interface AccountGroupItem {
  id: string;
  title: string;
  order: number;
  visible: boolean;
  rows: AccountRowItem[];
}

export interface HomeSectionLayoutItem {
  id: 'header' | 'banners' | 'categories';
  title: string;
  order: number;
  visible: boolean;
}

export interface StoreGeneralSettings {
  storeName: string;
  logoUrl: string;
  backgroundImageUrl: string;
  primaryGold: string;
  accentMagenta: string;
  surfaceColor: string;
  bgColor: string;
  searchPlaceholder: string;
  whatsappNumber: string;
  supportPhone: string;
  vodafoneCashNumber: string;
  walletHolderName: string;
  shippingFee: number;
  shippingText: string;
  currency: string;
  version: string;
  adminPassword: string;
}

export interface StoreCmsData {
  general: StoreGeneralSettings;
  cardVisibility: ProductCardVisibility;
  homeSections: HomeSectionLayoutItem[];
  bottomNav: BottomNavItem[];
  headerIcons: HeaderIconItem[];
  banners: BannerItem[];
  categories: CategoryItem[];
  homeBlocks: HomeBlockItem[];
  products: StoreProduct[];
  staticPages: StaticPageEntry[];
  giftModal: GiftModalConfig;
  accountGroups: AccountGroupItem[];
  texts: Record<string, string>;
}

export const DEFAULT_STORE_DATA: StoreCmsData = {
  general: {
    storeName: 'KINGS LUX',
    logoUrl: BRAND_IDENTITY_IMAGE,
    backgroundImageUrl: BRAND_IDENTITY_IMAGE,
    primaryGold: '#F0C14B',
    accentMagenta: '#FF2D78',
    surfaceColor: '#140C12',
    bgColor: '#07060A',
    searchPlaceholder: 'ابحث في المنتجات والأقسام...',
    whatsappNumber: '201043974346',
    supportPhone: '01043974346',
    vodafoneCashNumber: '01043974346',
    walletHolderName: 'KINGS LUX STORE',
    shippingFee: 50,
    shippingText: 'توصيل سريع مؤمّن لباب المنزل',
    currency: 'ج.م',
    version: APP_VERSION,
    adminPassword: '',
  },
  cardVisibility: {
    showImage: true,
    showFavorite: true,
    showRating: true,
    showDiscount: true,
    showOldPrice: true,
    showCouponBox: true,
  },
  homeSections: [
    { id: 'header', title: 'الهيدر وشريط البحث', order: 1, visible: true },
    { id: 'banners', title: 'سلايدر البانرات', order: 2, visible: true },
    { id: 'categories', title: 'صف الأقسام الماسي', order: 3, visible: true },
  ],
  bottomNav: [
    {
      id: 'nav-home',
      title: 'الرئيسية',
      icon: 'home',
      path: '/',
      order: 1,
      visible: true,
      badgeColor: '#F0C14B',
      badgeText: '',
      isCenter: false,
    },
    {
      id: 'nav-cart',
      title: 'السلة',
      icon: 'bag',
      path: '/cart',
      order: 2,
      visible: true,
      badgeColor: '#FF1744',
      badgeText: '',
      isCenter: false,
    },
    {
      id: 'nav-whatsapp',
      title: 'تواصل عبر واتساب',
      icon: 'whatsapp',
      path: '#whatsapp',
      order: 3,
      visible: true,
      badgeColor: '#F0C14B',
      badgeText: '',
      isCenter: true,
    },
    {
      id: 'nav-account',
      title: 'حسابي',
      icon: 'user',
      path: '/account',
      order: 4,
      visible: true,
      badgeColor: '#F0C14B',
      badgeText: '',
      isCenter: false,
    },
    {
      id: 'nav-gifts',
      title: 'الهدايا',
      icon: 'gift',
      path: '#gifts-modal',
      order: 5,
      visible: true,
      badgeColor: '#FF2D78',
      badgeText: 'جديد',
      isCenter: false,
    },
  ],
  headerIcons: [
    {
      id: 'hdr-fav',
      title: 'المفضلة',
      icon: 'heart',
      path: '/favorites',
      order: 1,
      visible: true,
      badgeColor: '#FF2D78',
      badgeMode: 'favorites',
      badgeText: '',
    },
    {
      id: 'hdr-gift',
      title: 'الهدايا',
      icon: 'gift',
      path: '#gifts-modal',
      order: 2,
      visible: true,
      badgeColor: '#FF1744',
      badgeMode: 'custom',
      badgeText: '1',
    },
    {
      id: 'hdr-cats',
      title: 'الأقسام',
      icon: 'grid',
      path: '/categories',
      order: 3,
      visible: true,
      badgeColor: '#2F7BFF',
      badgeMode: 'none',
      badgeText: '',
    },
  ],
  banners: [
    {
      id: 'bnr-1',
      title: 'KINGS LUX — للبالغين فوق 18 عاماً',
      subtitle: 'تشكيلة خاصة مختارة بعناية وخصوصية تامة وتغليف سري فاخر',
      imageUrl: BRAND_IDENTITY_IMAGE,
      linkType: 'category',
      linkValue: 'cat-couples-games',
      durationMs: 4500,
      order: 1,
      visible: true,
    },
    {
      id: 'bnr-2',
      title: 'تشكيلة اللانجيري والعناية الخاصة',
      subtitle: 'خامات فاخرة وتصاميم مختارة بخصوصية وسرية تامة في التوصيل',
      imageUrl: buildLuxuryBannerSvg('تشكيلة فاخرة خاصة', 'خصوصية تامة وتغليف سري فاخر', '#FF2D78'),
      linkType: 'category',
      linkValue: 'cat-lingerie',
      durationMs: 4500,
      order: 2,
      visible: true,
    },
  ],
  categories: [
    {
      id: 'cat-couples-games',
      name: 'الألعاب الزوجية',
      imageUrl: buildLuxuryCategorySvg('couples_games'),
      order: 1,
      visible: true,
    },
    {
      id: 'cat-dolls-organs',
      name: 'دمية وأعضاء',
      imageUrl: buildLuxuryCategorySvg('dolls_organs'),
      order: 2,
      visible: true,
    },
    {
      id: 'cat-solo-toys',
      name: 'ألعاب عضوية للاستمناء',
      imageUrl: buildLuxuryCategorySvg('solo_toys'),
      order: 3,
      visible: true,
    },
    {
      id: 'cat-lingerie',
      name: 'لانجيري',
      imageUrl: buildLuxuryCategorySvg('lingerie'),
      order: 4,
      visible: true,
    },
    {
      id: 'cat-enhancers',
      name: 'منشطات جنسية',
      imageUrl: buildLuxuryCategorySvg('enhancers'),
      order: 5,
      visible: true,
    },
    {
      id: 'cat-lubricants',
      name: 'مزلقات لزيادة المتعة',
      imageUrl: buildLuxuryCategorySvg('lubricants'),
      order: 6,
      visible: true,
    },
  ],
  homeBlocks: [
    {
      id: 'blk-featured-row',
      type: 'product_row',
      title: 'المختارات المميزة',
      subtitle: 'قطع مختارة بعناية وبخصوصية تامة (+18)',
      buttonText: 'شوف الكل',
      imageUrl: '',
      icon: 'crown',
      linkType: 'route',
      linkValue: '/categories',
      productSource: 'selected',
      categoryId: 'cat-couples-games',
      productIds: [],
      bgTone: 'black',
      order: 1,
      visible: true,
    },
    {
      id: 'blk-mid-banner',
      type: 'full_banner',
      title: 'خصوصية وتغليف سري بالكامل',
      subtitle: 'شحن آمن ومؤمّن بدون أي علامات خارجية — للبالغين فوق 18 سنة فقط',
      buttonText: 'استكشف الأقسام',
      imageUrl: buildLuxuryBannerSvg('خصوصية تامة', 'تغليف سري أسود ومختوم', '#FF2D78'),
      icon: 'gift',
      linkType: 'route',
      linkValue: '/categories',
      productSource: 'selected',
      categoryId: 'cat-lingerie',
      productIds: [],
      bgTone: 'gold',
      order: 2,
      visible: true,
    },
    {
      id: 'blk-selected-grid',
      type: 'product_grid',
      title: 'تشكيلة المتجر',
      subtitle: 'تصفح أحدث المنتجات المتوفرة',
      buttonText: 'تصفح الأقسام',
      imageUrl: '',
      icon: 'sparkles',
      linkType: 'route',
      linkValue: '/categories',
      productSource: 'selected',
      categoryId: 'cat-lubricants',
      productIds: [],
      bgTone: 'black',
      order: 3,
      visible: true,
    },
  ],
  products: [],
  staticPages: [
    {
      slug: 'return_policy',
      title: 'سياسة الاسترجاع والاستبدال',
      content:
        'نظراً لطبيعة المنتجات الخاصة وحرصاً على السلامة والخصوصية، يقبل الاستبدال أو الاسترجاع فقط في حالة وجود عيب مصنعي أو تلف عند الاستلام مع بقاء الغلاف الأصلي محكم الإغلاق.',
    },
    {
      slug: 'faq',
      title: 'عندك سؤال؟ الأسئلة الشائعة',
      content:
        '• هل التغليف سري؟ نعم، يتم شحن جميع الطلبات في عبوات داكنة محكمة بدون أي تفاصيل عن المحتوى من الخارج.\n• كم تستغرق مدة التوصيل؟ تصل الطلبات داخل القاهرة والجيزة خلال 24 إلى 48 ساعة، وباقي المحافظات خلال 2 إلى 4 أيام عمل.\n• لمن هذا المتجر؟ جميع المنتجات مخصصة للبالغين فوق 18 عاماً فقط.',
    },
    {
      slug: 'privacy',
      title: 'إشعار الخصوصية',
      content:
        'نلتزم بحماية بياناتك الشخصية من الاسم ورقم الهاتف والعنوان واستخدامها حصرياً لتجهيز طلباتك وتوصيلها بسرية تامة، دون مشاركتها مع أي أطراف خارجية.',
    },
    {
      slug: 'about',
      title: 'عن متجر Kings Lux',
      content:
        'متجر متخصص للبالغين فوق 18 عاماً في توفير الألعاب الزوجية، اللانجيري، المنشطات والمزلقات المختارة بعناية وبأعلى معايير الجودة والخصوصية التامة.',
    },
    {
      slug: 'contact',
      title: 'خدمة العملاء والتواصل',
      content:
        'فريق خدمة العملاء متاح يومياً للرد على استفساراتكم ومساعدتكم بسرية وخصوصية تامة عبر الواتساب أو الهاتف المباشر.',
    },
  ],
  giftModal: {
    enabled: true,
    topImageUrl: BRAND_IDENTITY_IMAGE,
    headerBarText: 'هدية ترحيبية خاصة',
    title: 'احصل على خصم فوري على طلبك الآن',
    bodyText: 'استخدم الكود المرفق داخل السلة للاستمتاع بخصم خاص عند إتمام الطلب.',
    giftImageUrl: buildLuxuryCategorySvg('gifts'),
    ctaText: 'احصل على خصم 15%',
    discountPercent: 15,
    couponCode: 'ROYAL15',
    closeText: 'لاحقاً',
    continueText: 'تصفح الأقسام الآن',
    sessionVersion: 1,
  },
  accountGroups: [
    {
      id: 'grp-my-stuff',
      title: 'حاجاتي',
      order: 1,
      visible: true,
      rows: [
        {
          id: 'row-orders',
          title: 'طلباتي',
          subtitle: 'متابعة حالة الطلبات الحالية والسابقة',
          badgeText: '',
          icon: 'package',
          actionType: 'route',
          actionValue: '/orders',
          visible: true,
          order: 1,
        },
        {
          id: 'row-returns',
          title: 'مرتجعاتي',
          subtitle: 'طلبات الاستبدال والاسترجاع',
          badgeText: '',
          icon: 'rotate',
          actionType: 'route',
          actionValue: '/account/returns',
          visible: true,
          order: 2,
        },
        {
          id: 'row-likes',
          title: 'منتجات عجباني',
          subtitle: 'المقتنيات المحفوظة في المفضلة',
          badgeText: '',
          icon: 'heart',
          actionType: 'route',
          actionValue: '/favorites',
          visible: true,
          order: 3,
        },
        {
          id: 'row-reviews',
          title: 'رأيي في المنتجات',
          subtitle: 'تقييماتك وملاحظاتك على مشترياتك',
          badgeText: '',
          icon: 'star',
          actionType: 'route',
          actionValue: '/account/reviews',
          visible: true,
          order: 4,
        },
      ],
    },
    {
      id: 'grp-payments',
      title: 'الدفع والفلوس',
      order: 2,
      visible: true,
      rows: [
        {
          id: 'row-wallet',
          title: 'محفظتي',
          subtitle: 'الرصيد المتاح ونقاط المكافآت',
          badgeText: '0 ج.م',
          icon: 'wallet',
          actionType: 'route',
          actionValue: '/account/wallet',
          visible: true,
          order: 1,
        },
        {
          id: 'row-cards',
          title: 'كروت الدفع البنكي',
          subtitle: 'إدارة البطاقات المحفوظة',
          badgeText: 'جديد',
          icon: 'card',
          actionType: 'route',
          actionValue: '/account/cards',
          visible: true,
          order: 2,
        },
      ],
    },
    {
      id: 'grp-account',
      title: 'حسابي',
      order: 3,
      visible: true,
      rows: [
        {
          id: 'row-share',
          title: 'شارك مع حبايبك',
          subtitle: 'أرسل رابط المتجر لأصدقائك',
          badgeText: '',
          icon: 'share',
          actionType: 'modal',
          actionValue: 'share',
          visible: true,
          order: 1,
        },
        {
          id: 'row-lang',
          title: 'اللغة',
          subtitle: 'لغة عرض واجهة المتجر',
          badgeText: 'العربية',
          icon: 'globe',
          actionType: 'modal',
          actionValue: 'language',
          visible: true,
          order: 2,
        },
        {
          id: 'row-addresses',
          title: 'عناويني',
          subtitle: 'عناوين التوصيل المحفوظة',
          badgeText: '',
          icon: 'map',
          actionType: 'route',
          actionValue: '/account/addresses',
          visible: true,
          order: 3,
        },
      ],
    },
    {
      id: 'grp-help',
      title: 'نساعدك ازاي',
      order: 4,
      visible: true,
      rows: [
        {
          id: 'row-return-policy',
          title: 'سياسة الاسترجاع',
          subtitle: '',
          badgeText: '',
          icon: 'shield',
          actionType: 'page',
          actionValue: 'return_policy',
          visible: true,
          order: 1,
        },
        {
          id: 'row-faq',
          title: 'عندك سؤال؟',
          subtitle: '',
          badgeText: '',
          icon: 'help',
          actionType: 'page',
          actionValue: 'faq',
          visible: true,
          order: 2,
        },
        {
          id: 'row-privacy',
          title: 'إشعار الخصوصية',
          subtitle: '',
          badgeText: '',
          icon: 'info',
          actionType: 'page',
          actionValue: 'privacy',
          visible: true,
          order: 3,
        },
        {
          id: 'row-support',
          title: 'عايز أتكلم مع خدمة العملاء',
          subtitle: '',
          badgeText: '',
          icon: 'headphones',
          actionType: 'page',
          actionValue: 'contact',
          visible: true,
          order: 4,
        },
      ],
    },
  ],
  texts: {
    categories_title: 'جميع الأقسام',
    see_all: 'شوف الكل',
    add_to_cart: 'أضف للسلة',
    added_to_cart: 'تمت الإضافة للسلة',
    buy_now: 'إتمام الطلب',
    empty_category: 'لا توجد منتجات في هذا القسم حالياً',
    empty_search: 'لا توجد نتائج مطابقة لبحثك',
    empty_cart: 'سلتك فارغة حالياً',
    empty_cart_sub: 'استكشف الأقسام وأضف القطع التي تناسبك',
    browse_store: 'تصفح الأقسام',
    empty_favorites: 'لا توجد منتجات في المفضلة بعد',
    empty_orders: 'لا توجد طلبات مسجلة حتى الآن',
    product_not_found: 'المنتج غير متوفر حالياً',
    back_home: 'العودة للرئيسية',
    quantity_label: 'الكمية',
    description_label: 'الوصف والتفاصيل',
    coupon_box_label: 'بالكوبون',
    coupon_code_prefix: 'كود',
    apply_coupon_btn: 'تطبيق',
    coupon_placeholder: 'أدخل كود الخصم',
    coupon_applied: 'تم تفعيل الخصم بنجاح',
    coupon_invalid: 'كود الخصم غير صالح لهذه السلة',
    subtotal_label: 'المجموع',
    discount_label: 'الخصم',
    shipping_label: 'التوصيل',
    total_label: 'الإجمالي',
    checkout_btn: 'إتمام الطلب',
    checkout_title: 'بيانات التوصيل',
    customer_name_label: 'الاسم بالكامل',
    customer_phone_label: 'رقم الموبايل',
    customer_city_label: 'المحافظة والمدينة',
    customer_address_label: 'العنوان بالتفصيل',
    confirm_order_btn: 'تأكيد الطلب',
    order_success_title: 'تم تسجيل طلبك بنجاح',
    order_success_desc: 'يمكنك متابعة طلبك في أي وقت من صفحة طلباتي',
    sort_newest: 'الأحدث',
    sort_price_asc: 'السعر: الأقل',
    sort_price_desc: 'السعر: الأعلى',
    sort_discount: 'أعلى خصم',
    out_of_stock: 'غير متوفر حالياً',
    in_stock_prefix: 'متوفر بالمخزون',
    search_title: 'البحث',
    favorites_title: 'منتجات عجباني',
    categories_page_title: 'جميع الأقسام',
    orders_page_title: 'طلباتي',
    account_edit_btn: 'تعديل البيانات',
    account_save_btn: 'حفظ',
    account_logout_btn: 'تسجيل الخروج',
    account_version_prefix: 'الإصدار',
    remove_item: 'حذف',
    copy_code: 'نسخ الكود',
    copied_code: 'تم النسخ',
    reviews_count_label: 'تقييم',
    free_label: 'مجاني',
    whatsapp_btn: 'تواصل عبر واتساب',
    admin_entry_label: 'لوحة التحكم',
    cancel_btn: 'إلغاء',
    submit_btn: 'إرسال',
    delete_btn: 'حذف',
    share_done_msg: 'تم نسخ رابط المتجر للمشاركة',
    language_modal_title: 'لغة التطبيق',
    language_arabic_label: 'العربية (RTL)',
    returns_empty: 'لا توجد طلبات مرتجعات حالياً',
    reviews_empty: 'لم تقم بإضافة تقييمات بعد',
    cards_empty: 'لا توجد بطاقات محفوظة',
    addresses_empty: 'لا توجد عناوين محفوظة بعد',
    add_new_btn: 'إضافة جديد',
    wallet_balance_label: 'الرصيد الحالي',
    order_status_new: 'في انتظار مراجعة الدفع',
    order_status_confirmed: 'تم تأكيد الطلب وجاري التجهيز',
    order_status_shipped: 'تم الشحن للتوصيل',
    order_status_delivered: 'تم التسليم',
    order_status_rejected: 'مرفوض - يرجى مراجعة التحويل',
    cart_title: 'سلة التسوق',
    clear_cart_btn: 'إفراغ السلة',
    go_to_cart: 'الذهاب للسلة',
    order_number_label: 'رقم الطلب',
    view_orders_btn: 'عرض طلباتي',
    account_name_label: 'الاسم',
    account_phone_label: 'رقم الهاتف',
    account_avatar_label: 'صورة الحساب',
    required_fields_error: 'يرجى استكمال جميع البيانات المطلوبة',
    payment_method_required_error: 'يرجى اختيار طريقة دفع ثمن المنتجات قبل تأكيد الطلب',
    shipping_proof_required_error: 'يرجى رفع صورة إثبات تحويل رسوم التوصيل لتسجيل الطلب',
  },
};
