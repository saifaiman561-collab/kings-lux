import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendImagesToDraft,
  applyDraftSaveOutcome,
  buildProductPayloadFromDraft,
  computeDiscountPercent,
  createDraftFromImageItems,
  createGroupedDraftFromImageItems,
  getUnsavedDrafts,
  mergeDraftIntoTarget,
  mergeSelectedDraftsIntoOne,
  removeDraftById,
  removeDraftsByIds,
  removeImageFromDraft,
  setDraftPrimaryImage,
  validateDraftForSave,
} from './bulkImportLogic.ts';
import {
  GeminiInvalidResponseError,
  extractRetryAfterSeconds,
  isGeminiTransientUnavailableError,
  normalizeSuggestionOutput,
  parseBatchSuggestionResponseText,
  parseGeminiRateLimitInfo,
  parseSuggestionResponseText,
} from '../server/geminiAnalyze.ts';

test('creates one draft per picked image with default category and pending status', () => {
  const drafts = createDraftFromImageItems(
    [
      { id: 'img-1', previewUrl: 'blob:1' },
      { id: 'img-2', previewUrl: 'blob:2' },
    ],
    'cat-couples-games'
  );
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].categoryId, 'cat-couples-games');
  assert.equal(drafts[0].saveStatus, 'pending');
  assert.equal(drafts[1].images[0].id, 'img-2');
});

test('supports multi-image additions, reordering primary image, and merging drafts', () => {
  let drafts = createDraftFromImageItems(
    [
      { id: 'img-a', previewUrl: 'blob:a' },
      { id: 'img-b', previewUrl: 'blob:b' },
    ],
    'cat-1'
  );
  const firstId = drafts[0].id;
  const secondId = drafts[1].id;

  drafts = appendImagesToDraft(drafts, firstId, [{ id: 'img-extra', previewUrl: 'blob:extra' }]);
  assert.equal(drafts[0].images.length, 2);

  drafts = setDraftPrimaryImage(drafts, firstId, 1);
  assert.equal(drafts[0].images[0].id, 'img-extra');

  drafts = mergeDraftIntoTarget(drafts, secondId, firstId);
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].images.map((i) => i.id).join(','), 'img-extra,img-a,img-b');

  drafts = removeImageFromDraft(drafts, firstId, 2);
  assert.equal(drafts[0].images.length, 2);

  drafts = removeDraftById(drafts, firstId);
  assert.equal(drafts.length, 0);
});

test('validates required manual price, stock, and name before saving', () => {
  const [draft] = createDraftFromImageItems([{ id: 'img-1', previewUrl: 'blob:1' }], 'cat-1');
  assert.ok(validateDraftForSave(draft)?.includes('اسم المنتج'));

  draft.name = 'ساعة رويال';
  assert.ok(validateDraftForSave(draft)?.includes('السعر الحالي'));

  draft.price = '2400';
  draft.originalPrice = '3000';
  draft.stock = '8';
  assert.equal(validateDraftForSave(draft), null);

  assert.equal(computeDiscountPercent(2400, 3000), 20);
  const payload = buildProductPayloadFromDraft(draft, ['https://cdn.example.com/1.webp']);
  assert.equal(payload.discountPercent, 20);
  assert.equal(payload.price, 2400);
  assert.equal(payload.originalPrice, 3000);
  assert.equal(payload.stock, 8);
  assert.equal(payload.visible, true);
});

test('preserves saved drafts on partial failure and skips them on retry', () => {
  let drafts = createDraftFromImageItems(
    [
      { id: 'i1', previewUrl: 'blob:1' },
      { id: 'i2', previewUrl: 'blob:2' },
    ],
    'cat-1'
  );
  const [d1, d2] = drafts;

  drafts = applyDraftSaveOutcome(drafts, d1.id, {
    ok: true,
    savedProductId: 'prd-101',
    uploadedUrls: ['https://storage.example.com/prd-101.webp'],
  });
  drafts = applyDraftSaveOutcome(drafts, d2.id, {
    ok: false,
    error: 'فشل الشبكة المؤقت',
  });

  assert.equal(drafts[0].saveStatus, 'saved');
  assert.equal(drafts[0].savedProductId, 'prd-101');
  assert.equal(drafts[1].saveStatus, 'error');
  assert.equal(drafts[1].saveError, 'فشل الشبكة المؤقت');

  // Cannot mutate or append images to already saved draft
  const attemptedEdit = appendImagesToDraft(drafts, d1.id, [{ id: 'x', previewUrl: 'blob:x' }]);
  assert.equal(attemptedEdit[0].images.length, 1);

  // Only unsaved/errored draft remains queued for retry
  const remaining = getUnsavedDrafts(drafts);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, d2.id);
});

test('parses and normalizes Gemini suggestion JSON against existing store categories', () => {
  const categories = [
    { id: 'cat-couples-games', name: 'الألعاب الزوجية' },
    { id: 'cat-lingerie', name: 'لانجيري' },
  ];

  const jsonWrapped = '```json\n{"name":"لانجيري حريري فاخر","description":"قطعة أنيقة بخامة فاخرة","categoryId":"لانجيري"}\n```';
  const parsed = parseSuggestionResponseText(jsonWrapped, categories);
  assert.equal(parsed.name, 'لانجيري حريري فاخر');
  assert.equal(parsed.categoryId, 'cat-lingerie');
});

test('extracts Gemini JSON even with conversational "Here is the..." preambles, fences, and embedded braces', () => {
  const categories = [
    { id: 'cat-couples-games', name: 'الألعاب الزوجية' },
    { id: 'cat-lingerie', name: 'لانجيري' },
  ];

  const preambleFenced =
    'Here is the JSON analysis you requested:\n\n```json\n{"name":"طقم لانجيري ملكي","description":"خامة ناعمة وتفاصيل {مميزة} \\"فاخرة\\"","categoryId":"cat-lingerie"}\n```\nHope this helps!';
  const res1 = parseSuggestionResponseText(preambleFenced, categories);
  assert.equal(res1.name, 'طقم لانجيري ملكي');
  assert.equal(res1.categoryId, 'cat-lingerie');
  assert.ok(res1.description.includes('{مميزة}'));

  const preambleInline =
    'Here is the product information: {"name":"لعبة زوجية مميزة","description":"تصميم رومانسي فاخر","categoryId":"الألعاب الزوجية"} End of response.';
  const res2 = parseSuggestionResponseText(preambleInline, categories);
  assert.equal(res2.name, 'لعبة زوجية مميزة');
  assert.equal(res2.categoryId, 'cat-couples-games');

  const batchWithPreamble =
    'Here is the batch output:\n[{"index":0,"name":"طقم سهرة فاخر","description":"خامة دانتيل","categoryId":"cat-lingerie"}]';
  const batchRes = parseBatchSuggestionResponseText(batchWithPreamble, [0], categories);
  assert.equal(batchRes.length, 1);
  assert.equal(batchRes[0].suggestion.categoryId, 'cat-lingerie');

  assert.throws(
    () => parseSuggestionResponseText('Here is the reason I cannot analyze this image.', categories),
    (err: unknown) => err instanceof GeminiInvalidResponseError && err.status === 502
  );
});

test('groups a multi-image batch into one product or merges multi-selected drafts cleanly', () => {
  const grouped = createGroupedDraftFromImageItems(
    [
      { id: 'g-1', previewUrl: 'blob:1' },
      { id: 'g-2', previewUrl: 'blob:2' },
      { id: 'g-3', previewUrl: 'blob:3' },
    ],
    'cat-lingerie'
  );
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].images.length, 3);
  assert.equal(grouped[0].categoryId, 'cat-lingerie');

  const separate = createDraftFromImageItems(
    [
      { id: 's-1', previewUrl: 'blob:s1' },
      { id: 's-2', previewUrl: 'blob:s2' },
      { id: 's-3', previewUrl: 'blob:s3' },
      { id: 's-4', previewUrl: 'blob:s4' },
    ],
    'cat-couples-games'
  );

  const { nextDrafts, mergedTargetId } = mergeSelectedDraftsIntoOne(separate, [
    separate[0].id,
    separate[2].id,
    separate[3].id,
  ]);
  assert.equal(mergedTargetId, separate[0].id);
  assert.equal(nextDrafts.length, 2);
  assert.equal(
    nextDrafts[0].images.map((i) => i.id).join(','),
    's-1,s-3,s-4'
  );
  assert.equal(nextDrafts[1].id, separate[1].id);

  const afterBatchRemove = removeDraftsByIds(nextDrafts, [nextDrafts[0].id, nextDrafts[1].id]);
  assert.equal(afterBatchRemove.length, 0);
});

test('extracts retryDelay and detects 429 RESOURCE_EXHAUSTED Gemini quota errors', () => {
  const realPayload =
    '{"error":{"code":429,"message":"You exceeded your current quota... Please retry in 33.838522411s.","status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"33s"}]}}';

  assert.equal(extractRetryAfterSeconds(realPayload), 33);
  const info = parseGeminiRateLimitInfo({ status: 429, message: realPayload });
  assert.equal(info.isRateLimit, true);
  assert.equal(info.retryAfterSeconds, 33);

  const nonRateLimit = parseGeminiRateLimitInfo(new Error('Network offline'));
  assert.equal(nonRateLimit.isRateLimit, false);
});

test('parses multi-product batch Gemini JSON output preserving indices and categories', () => {
  const categories = [
    { id: 'cat-couples-games', name: 'الألعاب الزوجية' },
    { id: 'cat-lingerie', name: 'لانجيري' },
  ];

  const batchJson = JSON.stringify([
    {
      index: 0,
      name: 'لعبة زوجية رومانسية فاخرة',
      description: 'تصميم مميز لتجديد الأجواء الزوجية',
      categoryId: 'cat-couples-games',
    },
    {
      index: 1,
      name: 'طقم لانجيري دانتيل ملكي',
      description: 'خامة ناعمة وتفاصيل أنيقة',
      categoryId: 'لانجيري',
    },
  ]);

  const parsed = parseBatchSuggestionResponseText(batchJson, [0, 1], categories);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].index, 0);
  assert.equal(parsed[0].suggestion.categoryId, 'cat-couples-games');
  assert.equal(parsed[1].index, 1);
  assert.equal(parsed[1].suggestion.categoryId, 'cat-lingerie');
});

test('detects 503 UNAVAILABLE for model fallback and rejects empty AI product names', () => {
  assert.equal(
    isGeminiTransientUnavailableError({
      status: 503,
      message: '{"error":{"code":503,"status":"UNAVAILABLE"}}',
    }),
    true
  );
  assert.equal(isGeminiTransientUnavailableError(new GeminiInvalidResponseError()), false);
  assert.equal(isGeminiTransientUnavailableError(new Error('invalid json')), false);

  assert.throws(
    () => normalizeSuggestionOutput({ name: '   ', description: 'وصف' }, [{ id: 'c1', name: 'قسم' }]),
    /اسماً صالحاً/
  );
});

test('matches Gemini categoryId via exact, normalized, and partial Arabic category names', () => {
  const categories = [
    { id: 'cat-couples-games', name: 'الألعاب الزوجية' },
    { id: 'cat-dolls-organs', name: 'دمية وأعضاء' },
    { id: 'cat-lingerie', name: 'لانجيري' },
    { id: 'cat-lubricants', name: 'مزلقات لزيادة المتعة' },
  ];

  const partialMatch1 = normalizeSuggestionOutput(
    { name: 'طقم سهرة حريري', description: 'وصف', categoryId: 'قسم لانجيري نسائي' },
    categories
  );
  assert.equal(partialMatch1.categoryId, 'cat-lingerie');

  const partialMatch2 = normalizeSuggestionOutput(
    { name: 'جل مائي لطيف', description: 'وصف', categoryId: 'مزلقات' },
    categories
  );
  assert.equal(partialMatch2.categoryId, 'cat-lubricants');

  const fallbackMatch = normalizeSuggestionOutput(
    { name: 'منتج متنوع', description: 'وصف', categoryId: 'قسم غير موجود' },
    categories
  );
  assert.equal(fallbackMatch.categoryId, 'cat-couples-games');
});

