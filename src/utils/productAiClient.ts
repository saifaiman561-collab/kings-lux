export interface GeminiImagePayload {
  mimeType: string;
  data: string;
}

export interface GeminiCategoryParam {
  id: string;
  name: string;
}

export interface GeminiProductSuggestion {
  name: string;
  description: string;
  categoryId: string;
}

function drawImageElementToJpegPayload(
  img: HTMLImageElement,
  maxSide = 512,
  quality = 0.74
): GeminiImagePayload {
  let width = img.naturalWidth || img.width || 512;
  let height = img.naturalHeight || img.height || 512;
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
    throw new Error('تعذر تجهيز الصورة للتحليل');
  }
  ctx.drawImage(img, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  if (!base64Data) {
    throw new Error('تعذر قراءة بيانات الصورة');
  }
  return { mimeType: 'image/jpeg', data: base64Data };
}

function loadHtmlImage(src: string, useAnonymousCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useAnonymousCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للتحليل'));
    img.src = src;
  });
}

export async function fileToGeminiPayload(
  file: File,
  maxSide = 512,
  quality = 0.74
): Promise<GeminiImagePayload> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('فشل في قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });
  const img = await loadHtmlImage(dataUrl, false);
  return drawImageElementToJpegPayload(img, maxSide, quality);
}

export async function imageSourceToGeminiPayload(
  source: File | string,
  maxSide = 512,
  quality = 0.74
): Promise<GeminiImagePayload> {
  if (typeof source !== 'string') {
    return fileToGeminiPayload(source, maxSide, quality);
  }

  const trimmed = source.trim();
  if (!trimmed) {
    throw new Error('مصدر الصورة فارغ.');
  }

  if (trimmed.startsWith('data:image/')) {
    const img = await loadHtmlImage(trimmed, false);
    return drawImageElementToJpegPayload(img, maxSide, quality);
  }

  try {
    const img = await loadHtmlImage(trimmed, true);
    return drawImageElementToJpegPayload(img, maxSide, quality);
  } catch {
    // Retry via fetch -> Blob -> ObjectURL if direct <img> crossOrigin fails
    const res = await fetch(trimmed, { mode: 'cors' });
    if (!res.ok) {
      throw new Error('تعذر جلب الصورة من الرابط للتحليل.');
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await loadHtmlImage(objUrl, false);
      return drawImageElementToJpegPayload(img, maxSide, quality);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }
}

export function buildAdminAuthHeaders(adminToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'x-requested-with': 'KingsLux',
  };
  if (typeof adminToken === 'string' && adminToken.trim().length > 0) {
    headers.Authorization = `Bearer ${adminToken.trim()}`;
  }
  return headers;
}

export async function requestGeminiProductAnalysis(params: {
  images: GeminiImagePayload[];
  categories: GeminiCategoryParam[];
  adminToken?: string;
  onCooldownTick?: (secondsRemaining: number) => void;
  shouldAbort?: () => boolean;
}): Promise<GeminiProductSuggestion> {
  const { images, categories, adminToken, onCooldownTick, shouldAbort } = params;
  if (!images || images.length === 0) {
    throw new Error('أضف صورة واحدة على الأقل للمنتج ليتم تحليله.');
  }

  let lastErrorMsg = '';
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (shouldAbort?.()) {
      throw new Error('تم إيقاف التحليل.');
    }

    const res = await fetch('/api/admin/analyze-product-images', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...buildAdminAuthHeaders(adminToken),
      },
      body: JSON.stringify({
        images,
        categories,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      error?: string;
      retryAfterSeconds?: number;
      suggestion?: GeminiProductSuggestion;
    };

    if (
      res.ok &&
      json?.ok &&
      json?.suggestion &&
      typeof json.suggestion.name === 'string' &&
      json.suggestion.name.trim().length > 0
    ) {
      return json.suggestion;
    }

    lastErrorMsg =
      json?.error || 'تعذر تحليل الصور عبر الذكاء الاصطناعي. يمكنك التعديل يدوياً.';

    const isRateLimited = res.status === 429 || json?.code === 'RATE_LIMITED';
    const isUnavailable = res.status === 503 || json?.code === 'SERVICE_UNAVAILABLE';
    const retryAfterSec = Math.max(
      1,
      Math.min(45, Math.ceil(Number(json?.retryAfterSeconds) || (isUnavailable ? 3 : 20)))
    );

    if (attempt === 1 && (isRateLimited || isUnavailable) && retryAfterSec <= 45) {
      for (let s = retryAfterSec; s > 0; s -= 1) {
        if (shouldAbort?.()) {
          throw new Error('تم إيقاف التحليل.');
        }
        onCooldownTick?.(s);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      onCooldownTick?.(0);
      continue;
    }

    break;
  }

  throw new Error(lastErrorMsg || 'لم يرجع الذكاء الاصطناعي نتيجة صالحة لهذه الصورة.');
}
