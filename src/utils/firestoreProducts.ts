import { getFirebaseStorage } from '../firebase/config';
import type { StoreProduct } from '../data/defaultStoreData';

function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : val == null ? fallback : String(val);
  return str.slice(0, maxLen);
}

export function sanitizeProductFields(prod: Partial<StoreProduct> & { id: string }) {
  const safeId = clampString(prod.id, 128, `prd-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-');
  const rawName = clampString(prod.name, 180).trim();
  const safeName = rawName.length >= 1 ? rawName : 'منتج فاخر';
  const safeDescription = clampString(prod.description, 4000);

  const safeImages = Array.isArray(prod.images)
    ? prod.images
        .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
        .slice(0, 30)
        .map((img, idx) => (idx === 0 && img.length > 450000 ? img.slice(0, 450000) : img))
    : [];

  const safeOptions = Array.isArray(prod.options)
    ? prod.options
        .filter((opt) => opt && typeof opt === 'object')
        .slice(0, 20)
        .map((opt) => ({
          name: clampString(opt.name, 80),
          values: Array.isArray(opt.values)
            ? opt.values
                .map((v) => clampString(v, 80).trim())
                .filter(Boolean)
                .slice(0, 30)
            : [],
        }))
    : [];

  return {
    id: safeId,
    name: safeName,
    description: safeDescription,
    images: safeImages,
    categoryId: clampString(prod.categoryId, 128),
    price: clampNumber(prod.price, 0, 10000000, 0),
    originalPrice: clampNumber(prod.originalPrice, 0, 10000000, 0),
    discountPercent: Math.round(clampNumber(prod.discountPercent, 0, 95, 0)),
    couponCode: clampString(prod.couponCode, 64).trim().toUpperCase(),
    couponPrice: clampNumber(prod.couponPrice, 0, 10000000, 0),
    rating: Number(clampNumber(prod.rating, 0, 5, 4.9).toFixed(1)),
    reviewsCount: Math.round(clampNumber(prod.reviewsCount, 0, 1000000, 0)),
    featured: Boolean(prod.featured),
    visible: prod.visible !== false,
    stock: Math.round(clampNumber(prod.stock, 0, 1000000, 0)),
    options: safeOptions,
  };
}

export function estimateDocPayloadBytes(payload: Record<string, unknown>): number {
  try {
    return new Blob([JSON.stringify(payload)]).size;
  } catch {
    return JSON.stringify(payload).length;
  }
}

export function firestoreDocToProduct(docId: string, data: Record<string, unknown>): StoreProduct {
  const rawCreatedAt = data.createdAt as { toMillis?: () => number } | number | undefined;
  let createdAtMs = Date.now();
  if (typeof rawCreatedAt === 'number' && Number.isFinite(rawCreatedAt)) {
    createdAtMs = rawCreatedAt;
  } else if (rawCreatedAt && typeof rawCreatedAt === 'object' && typeof rawCreatedAt.toMillis === 'function') {
    createdAtMs = rawCreatedAt.toMillis();
  }

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    name: String(data.name || 'منتج'),
    description: String(data.description || ''),
    images: Array.isArray(data.images) ? data.images.filter((x): x is string => typeof x === 'string') : [],
    categoryId: String(data.categoryId || ''),
    price: Number(data.price || 0),
    originalPrice: Number(data.originalPrice || 0),
    discountPercent: Number(data.discountPercent || 0),
    couponCode: String(data.couponCode || ''),
    couponPrice: Number(data.couponPrice || 0),
    rating: Number(data.rating ?? 4.9),
    reviewsCount: Number(data.reviewsCount || 0),
    featured: Boolean(data.featured),
    visible: data.visible !== false,
    stock: Number(data.stock || 0),
    options: Array.isArray(data.options)
      ? data.options.map((opt: Record<string, unknown>) => ({
          name: String(opt?.name || ''),
          values: Array.isArray(opt?.values) ? opt.values.map((v) => String(v)) : [],
        }))
      : [],
    createdAt: createdAtMs,
  };
}

function compressImageFile(
  file: File,
  maxSide: number,
  quality: number
): Promise<{ blob: Blob | null; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const isImageFile =
      Boolean(file) &&
      ((typeof file.type === 'string' && file.type.startsWith('image/')) ||
        /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || ''));
    if (!isImageFile) {
      reject(new Error('يرجى اختيار ملف صورة صالح.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: null, dataUrl: String(reader.result) });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        canvas.toBlob(
          (blob) => {
            resolve({ blob, dataUrl });
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () => resolve({ blob: null, dataUrl: String(reader.result) });
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImageSmart(
  productId: string,
  file: File,
  index: number,
  canUseCloudStorage: boolean
): Promise<string> {
  const { blob } = await compressImageFile(file, 1080, 0.84);

  if (canUseCloudStorage && blob) {
    try {
      const [{ ref: storageRef, uploadBytes, getDownloadURL }, storage] = await Promise.all([
        import('firebase/storage'),
        getFirebaseStorage(),
      ]);
      const filePath = `products/${productId}/${Date.now()}-${index}.webp`;
      const ref = storageRef(storage, filePath);

      const url = await Promise.race<string>([
        uploadBytes(ref, blob, { contentType: 'image/webp' }).then((snap) =>
          getDownloadURL(snap.ref)
        ),
        new Promise<string>((_, reject) =>
          window.setTimeout(() => reject(new Error('storage_timeout')), 12000)
        ),
      ]);

      if (url) return url;
    } catch {
      // Fallback safely to compact compressed WebP Data URL if Storage is unavailable/unprovisioned
    }
  }

  // Fallback compact WebP Data URL (small enough to fit inside Firestore 1 MiB document)
  const compact = await compressImageFile(file, 640, 0.72);
  if (compact.dataUrl.length <= 420000) {
    return compact.dataUrl;
  }

  const tiny = await compressImageFile(file, 480, 0.6);
  return tiny.dataUrl;
}
