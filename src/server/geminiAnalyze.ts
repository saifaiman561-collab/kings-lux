import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface AnalyzeCategoryInput {
  id: string;
  name: string;
}

export interface AnalyzeImageInput {
  mimeType: string;
  data: string;
}

export interface ProductSuggestion {
  name: string;
  description: string;
  categoryId: string;
}

export interface BatchAnalyzeItemInput {
  index: number;
  images: AnalyzeImageInput[];
}

export interface BatchProductSuggestionItem {
  index: number;
  suggestion: ProductSuggestion;
}

export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MIN_REQUEST_GAP_MS = 750;
const AUTO_WAIT_RETRY_MAX_SECONDS = 12;
const UNAVAILABLE_COOLDOWN_SECONDS = 180;

export class GeminiRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 30, message?: string) {
    super(
      message ||
        `تم تجاوز الحد المجاني المؤقت لطلبات الذكاء الاصطناعي. يرجى الانتظار ${retryAfterSeconds} ثانية أو إدخال البيانات يدوياً.`
    );
    this.name = 'GeminiRateLimitError';
    this.retryAfterSeconds = Math.max(1, Math.min(120, Math.ceil(retryAfterSeconds)));
  }
}

export class GeminiUnavailableError extends Error {
  readonly status = 503;

  constructor(message?: string) {
    super(
      message ||
        'خدمة نموذج الذكاء الاصطناعي مزدحمة مؤقتاً في الوقت الحالي. يرجى إعادة المحاولة بعد لحظات.'
    );
    this.name = 'GeminiUnavailableError';
  }
}

export class GeminiInvalidResponseError extends Error {
  readonly status = 502;

  constructor(message?: string) {
    super(
      message ||
        'لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة لهذا المنتج. يرجى إعادة المحاولة أو تعديل البيانات يدوياً.'
    );
    this.name = 'GeminiInvalidResponseError';
  }
}

export function extractRetryAfterSeconds(rawMessage: string, fallbackSeconds = 30): number {
  if (!rawMessage) return fallbackSeconds;

  const retryDelayJsonMatch = rawMessage.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryDelayJsonMatch) {
    const val = Math.ceil(Number(retryDelayJsonMatch[1]));
    if (Number.isFinite(val) && val > 0) return Math.min(120, val);
  }

  const retryInTextMatch = rawMessage.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (retryInTextMatch) {
    const val = Math.ceil(Number(retryInTextMatch[1]));
    if (Number.isFinite(val) && val > 0) return Math.min(120, val);
  }

  return fallbackSeconds;
}

function getErrorRawMessage(err: unknown): string {
  const errObj = err as {
    message?: string;
    toString?: () => string;
  } | null;
  if (typeof errObj?.message === 'string') return errObj.message;
  if (typeof err === 'string') return err;
  return errObj?.toString?.() || '';
}

function getErrorStatus(err: unknown): number | undefined {
  const errObj = err as { status?: number; code?: number | string } | null;
  if (typeof errObj?.status === 'number') return errObj.status;
  if (typeof errObj?.code === 'number') return errObj.code;
  return undefined;
}

export function parseGeminiRateLimitInfo(err: unknown): {
  isRateLimit: boolean;
  retryAfterSeconds: number;
} {
  if (err instanceof GeminiRateLimitError) {
    return { isRateLimit: true, retryAfterSeconds: err.retryAfterSeconds };
  }

  const status = getErrorStatus(err);
  const errObj = err as { code?: number | string } | null;
  const rawMessage = getErrorRawMessage(err);

  const isRateLimit =
    status === 429 ||
    errObj?.code === 'RESOURCE_EXHAUSTED' ||
    /RESOURCE_EXHAUSTED|"code"\s*:\s*429|quota\s+exceeded|too\s+many\s+requests/i.test(rawMessage);

  return {
    isRateLimit,
    retryAfterSeconds: isRateLimit ? extractRetryAfterSeconds(rawMessage, 30) : 0,
  };
}

export function isGeminiTransientUnavailableError(err: unknown): boolean {
  if (err instanceof GeminiInvalidResponseError) return false;
  if (err instanceof GeminiUnavailableError) return true;
  const status = getErrorStatus(err);
  const rawMessage = getErrorRawMessage(err);
  return (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /UNAVAILABLE|high\s+demand|temporarily\s+unavailable|DEADLINE_EXCEEDED|ECONNRESET|ETIMEDOUT|fetch\s+failed/i.test(
      rawMessage
    )
  );
}

export function isGeminiAuthOrConfigError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const rawMessage = getErrorRawMessage(err);
  return (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)
  );
}

export function normalizeSuggestionOutput(
  raw: { name?: unknown; description?: unknown; categoryId?: unknown } | null | undefined,
  categories: AnalyzeCategoryInput[]
): ProductSuggestion {
  const safeName = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 120) : '';
  if (!safeName) {
    throw new GeminiInvalidResponseError('لم يُرجع الذكاء الاصطناعي اسماً صالحاً للمنتج من الصورة.');
  }

  const safeDescription =
    typeof raw?.description === 'string' ? raw.description.trim().slice(0, 800) : '';

  const rawCat = typeof raw?.categoryId === 'string' ? raw.categoryId.trim() : '';
  let matchedCategoryId = '';

  if (rawCat) {
    const normalizedRawCat = rawCat.toLowerCase().replace(/\s+/g, ' ');
    const byId = categories.find((c) => c.id.toLowerCase() === normalizedRawCat);
    if (byId) {
      matchedCategoryId = byId.id;
    } else {
      const byName = categories.find(
        (c) => c.name.trim().toLowerCase().replace(/\s+/g, ' ') === normalizedRawCat
      );
      if (byName) {
        matchedCategoryId = byName.id;
      } else {
        const byPartial = categories.find((c) => {
          const cName = c.name.trim().toLowerCase().replace(/\s+/g, ' ');
          return (
            cName.includes(normalizedRawCat) ||
            normalizedRawCat.includes(cName) ||
            normalizedRawCat.includes(c.id.toLowerCase())
          );
        });
        if (byPartial) matchedCategoryId = byPartial.id;
      }
    }
  }

  if (!matchedCategoryId && categories.length > 0) {
    matchedCategoryId = categories[0].id;
  }

  return {
    name: safeName,
    description: safeDescription,
    categoryId: matchedCategoryId,
  };
}

function stripJsonFences(rawText: string): string {
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function tryParseJsonObjectOrArray(candidate: string): unknown | undefined {
  if (!candidate) return undefined;
  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (parsed !== null && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Ignore parse errors while scanning candidates
  }
  return undefined;
}

export function extractJsonValueFromText(rawText: string): unknown {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new GeminiInvalidResponseError();
  }

  const direct = tryParseJsonObjectOrArray(stripJsonFences(rawText));
  if (direct !== undefined) {
    return direct;
  }

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null;
  while ((fenceMatch = fenceRegex.exec(rawText)) !== null) {
    const inner = fenceMatch[1]?.trim() || '';
    const fencedParsed = tryParseJsonObjectOrArray(inner);
    if (fencedParsed !== undefined) {
      return fencedParsed;
    }
  }

  // String-aware balanced bracket scan to skip conversational preambles (e.g. "Here is the JSON: {...}")
  for (let start = 0; start < rawText.length; start += 1) {
    const openCh = rawText[start];
    if (openCh !== '{' && openCh !== '[') continue;

    const stack: string[] = [openCh === '{' ? '}' : ']'];
    let inString = false;
    let escaped = false;

    for (let cursor = start + 1; cursor < rawText.length; cursor += 1) {
      const ch = rawText[cursor];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        stack.push('}');
      } else if (ch === '[') {
        stack.push(']');
      } else if (ch === '}' || ch === ']') {
        if (stack[stack.length - 1] !== ch) {
          break;
        }
        stack.pop();
        if (stack.length === 0) {
          const candidate = rawText.slice(start, cursor + 1);
          const parsed = tryParseJsonObjectOrArray(candidate);
          if (parsed !== undefined) {
            return parsed;
          }
          break;
        }
      }
    }
  }

  throw new GeminiInvalidResponseError();
}

export function parseSuggestionResponseText(
  rawText: string,
  categories: AnalyzeCategoryInput[]
): ProductSuggestion {
  let parsed = extractJsonValueFromText(rawText);
  if (Array.isArray(parsed)) {
    parsed = parsed.find((item) => item && typeof item === 'object');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GeminiInvalidResponseError();
  }
  return normalizeSuggestionOutput(
    parsed as {
      name?: unknown;
      description?: unknown;
      categoryId?: unknown;
    },
    categories
  );
}

export function parseBatchSuggestionResponseText(
  rawText: string,
  expectedIndices: number[],
  categories: AnalyzeCategoryInput[]
): BatchProductSuggestionItem[] {
  const parsed = extractJsonValueFromText(rawText);

  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { items?: unknown } | null)?.items)
      ? (parsed as { items: unknown[] }).items
      : null;

  if (!list) {
    throw new GeminiInvalidResponseError();
  }

  const resultMap = new Map<number, ProductSuggestion>();
  list.forEach((entry, pos) => {
    const obj = entry as {
      index?: unknown;
      name?: unknown;
      description?: unknown;
      categoryId?: unknown;
    } | null;
    if (!obj || typeof obj !== 'object') return;
    const rawIndex =
      typeof obj.index === 'number' && Number.isFinite(obj.index)
        ? Math.round(obj.index)
        : expectedIndices[pos];
    if (typeof rawIndex !== 'number' || !expectedIndices.includes(rawIndex)) return;
    try {
      resultMap.set(rawIndex, normalizeSuggestionOutput(obj, categories));
    } catch {
      // Skip incomplete item so caller can retry individually instead of faking data
    }
  });

  if (expectedIndices.length > 0 && resultMap.size === 0) {
    throw new GeminiInvalidResponseError();
  }

  return expectedIndices
    .filter((idx) => resultMap.has(idx))
    .map((idx) => ({
      index: idx,
      suggestion: resultMap.get(idx)!,
    }));
}

// In-memory pacing queue & per-model cooldown tracker
let geminiRequestQueue: Promise<void> = Promise.resolve();
let lastGeminiCallAtMs = 0;
const modelCooldownUntilMs = new Map<string, number>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runPacedGeminiTask<T>(fn: () => Promise<T>): Promise<T> {
  const run = geminiRequestQueue.then(async () => {
    const now = Date.now();
    const waitMs = Math.max(0, lastGeminiCallAtMs + MIN_REQUEST_GAP_MS - now);
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    lastGeminiCallAtMs = Date.now();
    return fn();
  });

  geminiRequestQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function getRemainingCooldownSeconds(model: string): number {
  const until = modelCooldownUntilMs.get(model) || 0;
  const diffMs = until - Date.now();
  return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
}

function createAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildThinkingConfigForModel(model: string) {
  return model === FALLBACK_GEMINI_MODEL
    ? { thinkingLevel: ThinkingLevel.MINIMAL }
    : { thinkingLevel: ThinkingLevel.LOW };
}

async function invokeGeminiWithCooldownAndFallback<T>(params: {
  apiKey: string;
  buildRequest: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0];
  parseResponse: (rawText: string) => T;
}): Promise<T> {
  const { apiKey, buildRequest, parseResponse } = params;
  const ai = createAiClient(apiKey);
  const candidateModels = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];

  const executeCandidates = async (): Promise<T> => {
    let minRateLimitRetrySeconds = Infinity;
    let sawUnavailable = false;
    let lastError: unknown = null;

    for (const model of candidateModels) {
      const cooldownSec = getRemainingCooldownSeconds(model);
      if (cooldownSec > 0) {
        minRateLimitRetrySeconds = Math.min(minRateLimitRetrySeconds, cooldownSec);
        continue;
      }

      try {
        const response = await runPacedGeminiTask(() =>
          ai.models.generateContent(buildRequest(model))
        );
        const text = (response.text || '').trim();
        if (!text) {
          throw new GeminiInvalidResponseError('لم يُرجع نموذج الذكاء الاصطناعي استجابة نصية صالحة.');
        }
        return parseResponse(text);
      } catch (err) {
        if (isGeminiAuthOrConfigError(err)) {
          throw err;
        }

        const rateInfo = parseGeminiRateLimitInfo(err);
        if (rateInfo.isRateLimit) {
          modelCooldownUntilMs.set(model, Date.now() + rateInfo.retryAfterSeconds * 1000);
          minRateLimitRetrySeconds = Math.min(minRateLimitRetrySeconds, rateInfo.retryAfterSeconds);
          lastError = err;
          continue;
        }

        if (err instanceof GeminiInvalidResponseError) {
          console.warn(
            `Gemini model ${model} returned non-JSON or incomplete output; trying fallback if available.`
          );
          lastError = err;
          continue;
        }

        if (isGeminiTransientUnavailableError(err)) {
          sawUnavailable = true;
          modelCooldownUntilMs.set(model, Date.now() + UNAVAILABLE_COOLDOWN_SECONDS * 1000);
          lastError = err;
          continue;
        }

        // For any other non-auth model error on primary, still allow fallback model a chance
        lastError = err;
      }
    }

    if (Number.isFinite(minRateLimitRetrySeconds) && !sawUnavailable) {
      throw new GeminiRateLimitError(minRateLimitRetrySeconds);
    }
    if (sawUnavailable && !Number.isFinite(minRateLimitRetrySeconds)) {
      throw new GeminiUnavailableError();
    }
    if (Number.isFinite(minRateLimitRetrySeconds)) {
      throw new GeminiRateLimitError(minRateLimitRetrySeconds);
    }
    throw lastError || new Error('تعذر إتمام تحليل الذكاء الاصطناعي.');
  };

  try {
    return await executeCandidates();
  } catch (err) {
    if (err instanceof GeminiRateLimitError && err.retryAfterSeconds <= AUTO_WAIT_RETRY_MAX_SECONDS) {
      await sleep(err.retryAfterSeconds * 1000 + 300);
      return executeCandidates();
    }
    if (err instanceof GeminiUnavailableError) {
      // Clear unavailability cooldown once for a single clean retry after brief backoff
      modelCooldownUntilMs.delete(FALLBACK_GEMINI_MODEL);
      await sleep(1500);
      return executeCandidates();
    }
    throw err;
  }
}

export async function analyzeProductImagesWithGemini(params: {
  apiKey: string;
  images: AnalyzeImageInput[];
  categories: AnalyzeCategoryInput[];
}): Promise<ProductSuggestion> {
  const { apiKey, images, categories } = params;

  const categoriesText =
    categories.length > 0
      ? categories.map((c) => `- id: "${c.id}" | name: "${c.name}"`).join('\n')
      : '- لا توجد أقسام محددة';

  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> =
    images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType === 'image/jpg' ? 'image/jpeg' : img.mimeType,
        data: img.data,
      },
    }));

  parts.push({
    text:
      `حلل صور المنتج المرفقة لمتجر تجارة إلكترونية عربي وحدد القسم والاسم والوصف بدقة:\n` +
      `1) categoryId: افحص طبيعة المنتج في الصورة وحدد القسم الأنسب له بدقة من قائمة الأقسام التالية فقط (أعد حقل id كما هو تماماً):\n${categoriesText}\n` +
      `2) name: اسم منتج عربي جذاب ومختصر يعكس شكل المنتج وتصميمه ولونه (من 2 إلى 7 كلمات، بدون ذكر أي سعر أو خصم).\n` +
      `3) description: وصف تسويقي عربي أنيق ومهذب من سطرين إلى 3 أسطر يبرز الخامة والتفاصيل الظاهرة وجودة الصنع.\n` +
      `مهم: أعد كائن JSON خام فقط يبدأ بـ { وينتهي بـ } دون أي جمل افتتاحية أو تنسيق Markdown.`,
  });

  return invokeGeminiWithCooldownAndFallback({
    apiKey,
    buildRequest: (model) => ({
      model,
      contents: { parts },
      config: {
        thinkingConfig: buildThinkingConfigForModel(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: {
              type: Type.STRING,
              description: 'Concise Arabic luxury product title without price',
            },
            description: {
              type: Type.STRING,
              description: 'Attractive Arabic product description based on the image(s)',
            },
            categoryId: {
              type: Type.STRING,
              description: 'Exact matching category ID from the provided list',
            },
          },
          required: ['name', 'description', 'categoryId'],
        },
        systemInstruction:
          'أنت خبير توصيف منتجات لمتجر إلكتروني فاخر باللغة العربية (KINGS LUX). صف المنتج الظاهر في الصورة بأسلوب تسويقي أنيق ومحترم بناءً على ما تراه فعلاً دون اختراع أسعار. أعد كائن JSON خام فقط بدون أي مقدمات أو عبارات مثل "Here is..." وبدون علامات Markdown.',
      },
    }),
    parseResponse: (text) => parseSuggestionResponseText(text, categories),
  });
}

export async function analyzeProductBatchWithGemini(params: {
  apiKey: string;
  items: BatchAnalyzeItemInput[];
  categories: AnalyzeCategoryInput[];
}): Promise<BatchProductSuggestionItem[]> {
  const { apiKey, items, categories } = params;
  if (items.length === 0) return [];

  if (items.length === 1) {
    const single = await analyzeProductImagesWithGemini({
      apiKey,
      images: items[0].images,
      categories,
    });
    return [{ index: items[0].index, suggestion: single }];
  }

  const categoriesText =
    categories.length > 0
      ? categories.map((c) => `- id: "${c.id}" | name: "${c.name}"`).join('\n')
      : '- لا توجد أقسام محددة';

  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
  for (const item of items) {
    parts.push({ text: `[PRODUCT_INDEX: ${item.index}]` });
    for (const img of item.images) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType === 'image/jpg' ? 'image/jpeg' : img.mimeType,
          data: img.data,
        },
      });
    }
  }

  parts.push({
    text:
      `لديك ${items.length} منتجات مرقمة بعلامات [PRODUCT_INDEX: n]. لكل منتج افحص صوره وحدد القسم المناسب له واسمه ووصفه، وأعد عنصراً في مصفوفة JSON يحتوي على:\n` +
      `- index: نفس الرقم الموجود في [PRODUCT_INDEX: n]\n` +
      `- categoryId: حدد أنسب id بدقة لنوع المنتج من قائمة الأقسام التالية فقط (أعد id نفسه):\n${categoriesText}\n` +
      `- name: اسم منتج عربي جذاب ومختصر من 2 إلى 7 كلمات بدون أسعار\n` +
      `- description: وصف تسويقي عربي أنيق ومهذب من سطرين يبرز التفاصيل والخامة\n` +
      `مهم: أعد مصفوفة JSON خام فقط تبدأ بـ [ وتنتهي بـ ] دون أي مقدمات أو علامات Markdown.`,
  });

  const expectedIndices = items.map((item) => item.index);
  return invokeGeminiWithCooldownAndFallback({
    apiKey,
    buildRequest: (model) => ({
      model,
      contents: { parts },
      config: {
        thinkingConfig: buildThinkingConfigForModel(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              index: {
                type: Type.INTEGER,
                description: 'Matching PRODUCT_INDEX number',
              },
              name: {
                type: Type.STRING,
                description: 'Concise Arabic luxury product title without price',
              },
              description: {
                type: Type.STRING,
                description: 'Attractive Arabic product description based on the image(s)',
              },
              categoryId: {
                type: Type.STRING,
                description: 'Exact matching category ID from the provided list',
              },
            },
            required: ['index', 'name', 'description', 'categoryId'],
          },
        },
        systemInstruction:
          'أنت خبير توصيف منتجات لمتجر إلكتروني فاخر باللغة العربية (KINGS LUX). التزم بدقة بما تراه في صور كل منتج بأسلوب أنيق ومحترم ولا تخلط بين المنتجات. أعد مصفوفة JSON خام فقط بدون أي مقدمات أو عبارات مثل "Here is..." وبدون علامات Markdown.',
      },
    }),
    parseResponse: (text) => parseBatchSuggestionResponseText(text, expectedIndices, categories),
  });
}
