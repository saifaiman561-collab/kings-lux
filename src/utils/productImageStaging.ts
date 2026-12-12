export interface StagedProductImage {
  id: string;
  previewUrl: string;
  name: string;
  file?: File;
}

export function appendStagedProductImages(
  existing: StagedProductImage[],
  incoming: StagedProductImage[]
): StagedProductImage[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return existing;
  const seenIds = new Set(existing.map((item) => item.id));
  const uniqueIncoming = incoming.filter((item) => item && !seenIds.has(item.id));
  return [...existing, ...uniqueIncoming];
}

export function removeStagedProductImage(
  staged: StagedProductImage[],
  targetId: string
): StagedProductImage[] {
  return staged.filter((item) => item.id !== targetId);
}

export function mergeUploadedImagesPreservingExisting(
  existingUrls: string[],
  uploadedUrls: string[]
): string[] {
  const safeExisting = Array.isArray(existingUrls)
    ? existingUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  const safeUploaded = Array.isArray(uploadedUrls)
    ? uploadedUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  return [...safeExisting, ...safeUploaded];
}
