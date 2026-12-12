export type BulkAiStatus = 'idle' | 'analyzing' | 'done' | 'error';
export type BulkSaveStatus =
  | 'pending'
  | 'uploading_images'
  | 'saving_db'
  | 'saved'
  | 'error';

export interface BulkImageItem {
  id: string;
  previewUrl: string;
  file?: File;
  uploadedUrl?: string;
}

export interface BulkProductDraft {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  price: string;
  originalPrice: string;
  stock: string;
  images: BulkImageItem[];
  aiStatus: BulkAiStatus;
  aiError: string;
  saveStatus: BulkSaveStatus;
  saveError: string;
  savedProductId?: string;
}

export function generateDraftUid(prefix = 'blk'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function createDraftFromImageItems(
  items: BulkImageItem[],
  defaultCategoryId = ''
): BulkProductDraft[] {
  return items.map((img, idx) => ({
    id: generateDraftUid(`draft-${idx}`),
    name: '',
    description: '',
    categoryId: defaultCategoryId,
    price: '',
    originalPrice: '',
    stock: '1',
    images: [img],
    aiStatus: 'idle',
    aiError: '',
    saveStatus: 'pending',
    saveError: '',
  }));
}

export function createGroupedDraftFromImageItems(
  items: BulkImageItem[],
  defaultCategoryId = ''
): BulkProductDraft[] {
  if (items.length === 0) return [];
  return [
    {
      id: generateDraftUid('draft-grp'),
      name: '',
      description: '',
      categoryId: defaultCategoryId,
      price: '',
      originalPrice: '',
      stock: '1',
      images: [...items],
      aiStatus: 'idle',
      aiError: '',
      saveStatus: 'pending',
      saveError: '',
    },
  ];
}

export function appendImagesToDraft(
  drafts: BulkProductDraft[],
  draftId: string,
  newImages: BulkImageItem[]
): BulkProductDraft[] {
  if (newImages.length === 0) return drafts;
  return drafts.map((draft) => {
    if (draft.id !== draftId || draft.saveStatus === 'saved') return draft;
    return {
      ...draft,
      images: [...draft.images, ...newImages],
      saveStatus: draft.saveStatus === 'error' ? 'pending' : draft.saveStatus,
      saveError: '',
    };
  });
}

export function removeImageFromDraft(
  drafts: BulkProductDraft[],
  draftId: string,
  imageIndex: number
): BulkProductDraft[] {
  return drafts.map((draft) => {
    if (draft.id !== draftId || draft.saveStatus === 'saved') return draft;
    return {
      ...draft,
      images: draft.images.filter((_, i) => i !== imageIndex),
    };
  });
}

export function setDraftPrimaryImage(
  drafts: BulkProductDraft[],
  draftId: string,
  imageIndex: number
): BulkProductDraft[] {
  return drafts.map((draft) => {
    if (draft.id !== draftId || draft.saveStatus === 'saved') return draft;
    if (imageIndex <= 0 || imageIndex >= draft.images.length) return draft;
    const picked = draft.images[imageIndex];
    const rest = draft.images.filter((_, i) => i !== imageIndex);
    return {
      ...draft,
      images: [picked, ...rest],
    };
  });
}

export function mergeDraftIntoTarget(
  drafts: BulkProductDraft[],
  sourceDraftId: string,
  targetDraftId: string
): BulkProductDraft[] {
  if (!sourceDraftId || !targetDraftId || sourceDraftId === targetDraftId) return drafts;
  const source = drafts.find((d) => d.id === sourceDraftId);
  const target = drafts.find((d) => d.id === targetDraftId);
  if (!source || !target || source.saveStatus === 'saved' || target.saveStatus === 'saved') {
    return drafts;
  }

  return drafts
    .filter((d) => d.id !== sourceDraftId)
    .map((d) => {
      if (d.id !== targetDraftId) return d;
      return {
        ...d,
        images: [...d.images, ...source.images],
        saveStatus: d.saveStatus === 'error' ? 'pending' : d.saveStatus,
        saveError: '',
      };
    });
}

export function mergeSelectedDraftsIntoOne(
  drafts: BulkProductDraft[],
  selectedIds: string[]
): { nextDrafts: BulkProductDraft[]; mergedTargetId: string | null } {
  const selectedSet = new Set(selectedIds);
  const eligible = drafts.filter(
    (d) => selectedSet.has(d.id) && d.saveStatus !== 'saved'
  );
  if (eligible.length < 2) {
    return { nextDrafts: drafts, mergedTargetId: null };
  }

  const host = eligible[0];
  const absorbedIds = new Set(eligible.slice(1).map((d) => d.id));
  const seenImgIds = new Set(host.images.map((img) => img.id));
  const combinedImages = [...host.images];

  for (const d of eligible.slice(1)) {
    for (const img of d.images) {
      if (!seenImgIds.has(img.id)) {
        seenImgIds.add(img.id);
        combinedImages.push(img);
      }
    }
  }

  const nextDrafts = drafts
    .filter((d) => !absorbedIds.has(d.id))
    .map((d) =>
      d.id === host.id
        ? {
            ...d,
            images: combinedImages,
            saveStatus: d.saveStatus === 'error' ? 'pending' : d.saveStatus,
            saveError: '',
          }
        : d
    );

  return { nextDrafts, mergedTargetId: host.id };
}

export function removeDraftById(
  drafts: BulkProductDraft[],
  draftId: string
): BulkProductDraft[] {
  return drafts.filter((d) => d.id !== draftId);
}

export function removeDraftsByIds(
  drafts: BulkProductDraft[],
  draftIds: string[]
): BulkProductDraft[] {
  const idSet = new Set(draftIds);
  return drafts.filter((d) => !idSet.has(d.id));
}

export function computeDiscountPercent(priceNum: number, originalPriceNum: number): number {
  if (!Number.isFinite(priceNum) || !Number.isFinite(originalPriceNum)) return 0;
  if (priceNum <= 0 || originalPriceNum <= priceNum) return 0;
  return Math.min(95, Math.round(((originalPriceNum - priceNum) / originalPriceNum) * 100));
}

export function getUnsavedDrafts(drafts: BulkProductDraft[]): BulkProductDraft[] {
  return drafts.filter((d) => d.saveStatus !== 'saved');
}

export function validateDraftForSave(draft: BulkProductDraft): string | null {
  if (draft.images.length === 0) {
    return 'أضف صورة واحدة على الأقل لهذا المنتج.';
  }
  if (!draft.name.trim()) {
    return 'يرجى كتابة اسم المنتج قبل الحفظ.';
  }
  const priceNum = Number(draft.price);
  if (!Number.isFinite(priceNum) || priceNum <= 0) {
    return 'يرجى إدخال السعر الحالي بشكل صحيح (أكبر من 0).';
  }
  const stockNum = Number(draft.stock);
  if (draft.stock.trim() === '' || !Number.isFinite(stockNum) || stockNum < 0) {
    return 'يرجى إدخال كمية المخزون (0 أو أكثر).';
  }
  if (draft.originalPrice.trim() !== '') {
    const oldNum = Number(draft.originalPrice);
    if (!Number.isFinite(oldNum) || oldNum < 0) {
      return 'السعر القديم غير صالح.';
    }
  }
  return null;
}

export function applyDraftSaveOutcome(
  drafts: BulkProductDraft[],
  draftId: string,
  outcome:
    | { ok: true; savedProductId: string; uploadedUrls: string[] }
    | { ok: false; error: string }
): BulkProductDraft[] {
  return drafts.map((draft) => {
    if (draft.id !== draftId) return draft;
    if (outcome.ok) {
      return {
        ...draft,
        saveStatus: 'saved',
        saveError: '',
        savedProductId: outcome.savedProductId,
        images: draft.images.map((img, i) => ({
          ...img,
          uploadedUrl: outcome.uploadedUrls[i] || img.uploadedUrl,
        })),
      };
    }
    return {
      ...draft,
      saveStatus: 'error',
      saveError: outcome.error,
    };
  });
}

export function buildProductPayloadFromDraft(draft: BulkProductDraft, uploadedUrls: string[]) {
  const price = Math.max(0, Number(draft.price) || 0);
  const originalPrice =
    draft.originalPrice.trim() !== '' ? Math.max(0, Number(draft.originalPrice) || 0) : 0;
  const stock = Math.max(0, Math.round(Number(draft.stock) || 0));
  const discountPercent = computeDiscountPercent(price, originalPrice);

  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    categoryId: draft.categoryId,
    images: uploadedUrls,
    price,
    originalPrice,
    discountPercent,
    couponCode: '',
    couponPrice: 0,
    rating: 4.9,
    reviewsCount: 0,
    featured: false,
    visible: true,
    stock,
    options: [],
  };
}
