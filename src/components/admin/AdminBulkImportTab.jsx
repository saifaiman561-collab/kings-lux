import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Combine,
  ImagePlus,
  Layers,
  Loader2,
  LogIn,
  RefreshCw,
  Save,
  Sparkles,
  Square,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  appendImagesToDraft,
  applyDraftSaveOutcome,
  buildProductPayloadFromDraft,
  computeDiscountPercent,
  createDraftFromImageItems,
  createGroupedDraftFromImageItems,
  generateDraftUid,
  getUnsavedDrafts,
  mergeDraftIntoTarget,
  mergeSelectedDraftsIntoOne,
  removeDraftById,
  removeDraftsByIds,
  removeImageFromDraft,
  setDraftPrimaryImage,
  validateDraftForSave,
} from '../../utils/bulkImportLogic';
import { AdminField, inputCls } from './AdminShared';

async function fileToGeminiPayload(file, maxSide = 512, quality = 0.74) {
  return new Promise((resolve, reject) => {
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
          reject(new Error('تعذر تجهيز الصورة للتحليل'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
        if (!base64Data) {
          reject(new Error('تعذر قراءة بيانات الصورة'));
          return;
        }
        resolve({ mimeType: 'image/jpeg', data: base64Data });
      };
      img.onerror = () => reject(new Error('ملف صورة غير مدعوم للتحليل'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('فشل في قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });
}

export default function AdminBulkImportTab({ onOpenProductsTab }) {
  const {
    cms,
    createFirestoreProduct,
    uploadProductImagesToCloud,
    getAdminAuthHeaders,
    isFirebaseAdmin,
    authBusy,
    signInAdminWithGoogle,
  } = useStore();

  const categories = useMemo(
    () => (cms.categories || []).map((c) => ({ id: c.id, name: c.name })),
    [cms.categories]
  );
  const defaultCategoryId = categories[0]?.id || '';

  const [drafts, setDrafts] = useState([]);
  const [pickGroupingMode, setPickGroupingMode] = useState('per_image');
  const [selectedDraftIds, setSelectedDraftIds] = useState([]);
  const [autoAnalyzeOnPick, setAutoAnalyzeOnPick] = useState(true);
  const [aiProgress, setAiProgress] = useState({
    active: false,
    done: 0,
    total: 0,
    cooldownSeconds: 0,
  });
  const [batchSaveProgress, setBatchSaveProgress] = useState({
    active: false,
    current: 0,
    total: 0,
    stepLabel: '',
  });
  const [globalNotice, setGlobalNotice] = useState(null);

  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;

  const aiAbortRef = useRef(false);
  const createdObjectUrlsRef = useRef(new Set());

  const makeImageItemsFromFiles = useCallback((files) => {
    return files
      .filter(
        (f) =>
          f &&
          ((typeof f.type === 'string' && f.type.startsWith('image/')) ||
            /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name || ''))
      )
      .map((file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        createdObjectUrlsRef.current.add(previewUrl);
        return {
          id: generateDraftUid(`img-${idx}`),
          previewUrl,
          file,
        };
      });
  }, []);

  const revokeImageItems = useCallback((images = []) => {
    for (const img of images) {
      if (img?.previewUrl && createdObjectUrlsRef.current.has(img.previewUrl)) {
        URL.revokeObjectURL(img.previewUrl);
        createdObjectUrlsRef.current.delete(img.previewUrl);
      }
    }
  }, []);

  useEffect(() => {
    const urlSet = createdObjectUrlsRef.current;
    return () => {
      urlSet.forEach((url) => URL.revokeObjectURL(url));
      urlSet.clear();
    };
  }, []);

  const waitCooldownSeconds = useCallback(async (seconds, abortRef) => {
    const clamped = Math.max(1, Math.min(45, Math.ceil(seconds)));
    for (let s = clamped; s > 0; s -= 1) {
      if (abortRef?.current) return false;
      setAiProgress((prev) => ({ ...prev, cooldownSeconds: s }));
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    setAiProgress((prev) => ({ ...prev, cooldownSeconds: 0 }));
    return !abortRef?.current;
  }, []);

  const analyzeSingleDraft = useCallback(
    async (draftId, explicitDraft = null) => {
      const target = explicitDraft || draftsRef.current.find((d) => d.id === draftId);
      if (!target || target.images.length === 0 || target.saveStatus === 'saved') return;

      setDrafts((prev) =>
        prev.map((d) =>
          d.id === draftId ? { ...d, aiStatus: 'analyzing', aiError: '' } : d
        )
      );

      try {
        const filesToEncode = target.images
          .slice(0, 4)
          .map((img) => img.file)
          .filter(Boolean);

        if (filesToEncode.length === 0) {
          throw new Error('لا توجد صور صالحة للتحليل في هذا المنتج.');
        }

        const encodedImages = await Promise.all(
          filesToEncode.map((f) => fileToGeminiPayload(f))
        );

        let suggestion = null;
        let lastErrorMsg = '';
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          const res = await fetch('/api/admin/analyze-product-images', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...getAdminAuthHeaders(),
            },
            body: JSON.stringify({
              images: encodedImages,
              categories,
            }),
          });

          const json = await res.json().catch(() => ({}));
          if (
            res.ok &&
            json?.ok &&
            json?.suggestion &&
            typeof json.suggestion.name === 'string' &&
            json.suggestion.name.trim().length > 0
          ) {
            suggestion = json.suggestion;
            break;
          }

          lastErrorMsg =
            json?.error || 'تعذر تحليل الصور عبر الذكاء الاصطناعي. يمكنك التعديل يدوياً.';

          const isRateLimited = res.status === 429 || json?.code === 'RATE_LIMITED';
          const isUnavailable = res.status === 503 || json?.code === 'SERVICE_UNAVAILABLE';
          const retryAfterSec = Number(json?.retryAfterSeconds) || (isUnavailable ? 3 : 20);

          if (attempt === 1 && (isRateLimited || isUnavailable) && retryAfterSec <= 45) {
            const resumed = await waitCooldownSeconds(retryAfterSec, aiAbortRef);
            if (resumed) continue;
          }
          break;
        }

        if (!suggestion) {
          throw new Error(
            lastErrorMsg || 'لم يرجع الذكاء الاصطناعي نتيجة صالحة لهذه الصورة.'
          );
        }

        setDrafts((prev) =>
          prev.map((d) => {
            if (d.id !== draftId) return d;
            return {
              ...d,
              name: d.name.trim() ? d.name : suggestion.name.trim(),
              description: d.description.trim()
                ? d.description
                : suggestion.description || '',
              categoryId: d.manualCategory
                ? d.categoryId
                : suggestion.categoryId || d.categoryId || defaultCategoryId,
              aiStatus: 'done',
              aiError: '',
            };
          })
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'تعذر تحليل الصور بالذكاء الاصطناعي. يمكنك كتابة البيانات يدوياً.';
        setDrafts((prev) =>
          prev.map((d) =>
            d.id === draftId ? { ...d, aiStatus: 'error', aiError: msg } : d
          )
        );
      }
    },
    [categories, defaultCategoryId, getAdminAuthHeaders, waitCooldownSeconds]
  );

  const runAiQueueForIds = useCallback(
    async (draftIds, explicitDrafts = []) => {
      const draftLookup = new Map();
      for (const d of draftsRef.current) {
        draftLookup.set(d.id, d);
      }
      for (const d of explicitDrafts) {
        if (d?.id) draftLookup.set(d.id, d);
      }

      const validIds = draftIds.filter((id) => {
        const d = draftLookup.get(id);
        return Boolean(d && d.images.length > 0 && d.saveStatus !== 'saved');
      });
      if (validIds.length === 0) return;

      aiAbortRef.current = false;

      if (validIds.length === 1) {
        const singleId = validIds[0];
        setAiProgress({ active: true, done: 0, total: 1, cooldownSeconds: 0 });
        await analyzeSingleDraft(singleId, draftLookup.get(singleId) || null);
        setAiProgress({ active: false, done: 1, total: 1, cooldownSeconds: 0 });
        return;
      }

      const BATCH_SIZE = 5;
      let completed = 0;
      let haltedByRateLimit = false;
      setAiProgress({ active: true, done: 0, total: validIds.length, cooldownSeconds: 0 });

      const chunks = [];
      for (let i = 0; i < validIds.length; i += BATCH_SIZE) {
        chunks.push(validIds.slice(i, i + BATCH_SIZE));
      }

      for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
        if (aiAbortRef.current) break;

        const chunkIds = chunks[cIdx];
        const chunkSet = new Set(chunkIds);
        setDrafts((prev) =>
          prev.map((d) =>
            chunkSet.has(d.id) && d.saveStatus !== 'saved'
              ? { ...d, aiStatus: 'analyzing', aiError: '' }
              : d
          )
        );

        const encodedItems = [];
        for (let itemPos = 0; itemPos < chunkIds.length; itemPos += 1) {
          const draft = draftLookup.get(chunkIds[itemPos]);
          const filesToEncode = (draft?.images || [])
            .slice(0, 2)
            .map((img) => img.file)
            .filter(Boolean);
          if (filesToEncode.length === 0) continue;
          try {
            const encoded = await Promise.all(
              filesToEncode.map((f) => fileToGeminiPayload(f, 448, 0.72))
            );
            encodedItems.push({ index: itemPos, images: encoded });
          } catch {
            // Skip unreadable image file
          }
        }

        if (encodedItems.length === 0) {
          setDrafts((prev) =>
            prev.map((d) =>
              chunkSet.has(d.id)
                ? { ...d, aiStatus: 'error', aiError: 'تعذر تجهيز صور هذا المنتج للتحليل.' }
                : d
            )
          );
          completed += chunkIds.length;
          setAiProgress((prev) => ({ ...prev, done: Math.min(prev.total, completed) }));
          continue;
        }

        let responseJson = null;
        let lastErrorMsg = '';
        let attempt = 0;

        while (attempt < 2 && !aiAbortRef.current) {
          attempt += 1;
          try {
            const res = await fetch('/api/admin/analyze-product-batch', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                ...getAdminAuthHeaders(),
              },
              body: JSON.stringify({
                items: encodedItems,
                categories,
              }),
            });

            const json = await res.json().catch(() => ({}));
            if (res.ok && json?.ok && Array.isArray(json?.suggestions)) {
              responseJson = json;
              break;
            }

            const isRateLimited = res.status === 429 || json?.code === 'RATE_LIMITED';
            const isUnavailable = res.status === 503 || json?.code === 'SERVICE_UNAVAILABLE';
            const retryAfterSec = Number(json?.retryAfterSeconds) || (isUnavailable ? 3 : 25);
            lastErrorMsg =
              json?.error || 'تعذر تحليل الصور عبر الذكاء الاصطناعي. يمكنك التعديل يدوياً.';

            if (attempt === 1 && (isRateLimited || isUnavailable) && retryAfterSec <= 45) {
              const resumed = await waitCooldownSeconds(retryAfterSec, aiAbortRef);
              if (resumed) continue;
              if (isRateLimited) haltedByRateLimit = true;
              break;
            }

            if (isRateLimited) {
              haltedByRateLimit = true;
            }
            break;
          } catch (err) {
            lastErrorMsg =
              err instanceof Error
                ? err.message
                : 'تعذر الاتصال بخدمة الذكاء الاصطناعي. يمكنك الكتابة يدوياً.';
            break;
          }
        }

        if (responseJson?.suggestions) {
          const suggestionByDraftId = new Map();
          for (const entry of responseJson.suggestions) {
            const matchedDraftId = chunkIds[entry.index];
            if (
              matchedDraftId &&
              entry.suggestion &&
              typeof entry.suggestion.name === 'string' &&
              entry.suggestion.name.trim().length > 0
            ) {
              suggestionByDraftId.set(matchedDraftId, entry.suggestion);
            }
          }

          const missingDraftIds = chunkIds.filter((id) => !suggestionByDraftId.has(id));

          setDrafts((prev) =>
            prev.map((d) => {
              if (!chunkSet.has(d.id)) return d;
              const sug = suggestionByDraftId.get(d.id);
              if (!sug) {
                return {
                  ...d,
                  aiStatus: 'error',
                  aiError: 'لم يرجع الذكاء الاصطناعي نتيجة كاملة لهذا العنصر، جرب إعادة التحليل.',
                };
              }
              return {
                ...d,
                name: d.name.trim() ? d.name : sug.name.trim(),
                description: d.description.trim()
                  ? d.description
                  : sug.description || '',
                categoryId: d.manualCategory
                  ? d.categoryId
                  : sug.categoryId || d.categoryId || defaultCategoryId,
                aiStatus: 'done',
                aiError: '',
              };
            })
          );

          // Retry any items omitted by batch output individually so nothing silently drops
          for (const missingId of missingDraftIds) {
            if (aiAbortRef.current) break;
            await analyzeSingleDraft(missingId, draftLookup.get(missingId) || null);
          }
        } else {
          setDrafts((prev) =>
            prev.map((d) =>
              chunkSet.has(d.id)
                ? {
                    ...d,
                    aiStatus: haltedByRateLimit ? 'idle' : 'error',
                    aiError: haltedByRateLimit ? '' : lastErrorMsg,
                  }
                : d
            )
          );
        }

        completed += chunkIds.length;
        setAiProgress((prev) => ({ ...prev, done: Math.min(prev.total, completed) }));

        if (haltedByRateLimit || aiAbortRef.current) {
          const remainingIds = new Set(validIds.slice((cIdx + 1) * BATCH_SIZE));
          if (remainingIds.size > 0) {
            setDrafts((prev) =>
              prev.map((d) =>
                remainingIds.has(d.id) && d.aiStatus === 'analyzing'
                  ? { ...d, aiStatus: 'idle', aiError: '' }
                  : d
              )
            );
          }
          setGlobalNotice({
            type: 'warning',
            text:
              lastErrorMsg ||
              'تم إيقاف التحليل التلقائي مؤقتاً لتفادي حد الطلبات المجاني. يمكنك كتابة بيانات المنتجات المتبقية يدوياً أو الضغط على «تحليل الكل بالذكاء الاصطناعي» بعد دقيقة.',
          });
          break;
        }

        if (cIdx < chunks.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }

      setAiProgress((prev) => ({ ...prev, active: false, cooldownSeconds: 0 }));
    },
    [analyzeSingleDraft, categories, defaultCategoryId, waitCooldownSeconds]
  );

  const handleBulkFilesPicked = async (e, overrideMode = null) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const imageItems = makeImageItemsFromFiles(files);
    if (imageItems.length === 0) {
      setGlobalNotice({
        type: 'error',
        text: 'لم يتم العثور على صور صالحة ضمن الملفات المختارة.',
      });
      return;
    }

    const activeMode = overrideMode || pickGroupingMode;
    const newDrafts =
      activeMode === 'single_group'
        ? createGroupedDraftFromImageItems(imageItems, defaultCategoryId)
        : createDraftFromImageItems(imageItems, defaultCategoryId);

    const nextDrafts = [...draftsRef.current, ...newDrafts];
    draftsRef.current = nextDrafts;
    setGlobalNotice(null);
    setDrafts(nextDrafts);

    if (autoAnalyzeOnPick) {
      await runAiQueueForIds(
        newDrafts.map((d) => d.id),
        newDrafts
      );
    }
  };

  const handleAddExtraImagesToDraft = (draftId, e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const newItems = makeImageItemsFromFiles(files);
    if (newItems.length === 0) return;

    setDrafts((prev) => appendImagesToDraft(prev, draftId, newItems));
  };

  const handleRemoveSingleImage = (draftId, imgIdx) => {
    const draft = draftsRef.current.find((d) => d.id === draftId);
    const targetImg = draft?.images?.[imgIdx];
    if (targetImg) revokeImageItems([targetImg]);
    setDrafts((prev) => removeImageFromDraft(prev, draftId, imgIdx));
  };

  const handleDeleteDraft = (draftId) => {
    const draft = draftsRef.current.find((d) => d.id === draftId);
    if (draft) revokeImageItems(draft.images);
    setSelectedDraftIds((prev) => prev.filter((id) => id !== draftId));
    setDrafts((prev) => removeDraftById(prev, draftId));
  };

  const toggleDraftSelection = (draftId) => {
    setSelectedDraftIds((prev) =>
      prev.includes(draftId) ? prev.filter((id) => id !== draftId) : [...prev, draftId]
    );
  };

  const updateDraftField = (draftId, patch) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId || d.saveStatus === 'saved') return d;
        return {
          ...d,
          ...patch,
          ...(Object.prototype.hasOwnProperty.call(patch, 'categoryId')
            ? { manualCategory: true }
            : {}),
          saveStatus: d.saveStatus === 'error' ? 'pending' : d.saveStatus,
          saveError: '',
        };
      })
    );
  };

  const saveSingleDraftToCloud = useCallback(
    async (draft) => {
      const validationError = validateDraftForSave(draft);
      if (validationError) {
        throw new Error(validationError);
      }

      const productId =
        draft.savedProductId ||
        `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setDrafts((prev) =>
        prev.map((d) =>
          d.id === draft.id
            ? { ...d, saveStatus: 'uploading_images', saveError: '' }
            : d
        )
      );

      // Preserve already uploaded URLs if this draft is being retried
      const finalUrls = new Array(draft.images.length).fill('');
      const filesToUpload = [];
      const uploadSlotIndices = [];

      draft.images.forEach((img, idx) => {
        if (img.uploadedUrl) {
          finalUrls[idx] = img.uploadedUrl;
        } else if (img.file) {
          filesToUpload.push(img.file);
          uploadSlotIndices.push(idx);
        }
      });

      if (filesToUpload.length > 0) {
        const { uploaded, failedCount } = await uploadProductImagesToCloud(
          productId,
          filesToUpload
        );
        if (uploaded.length === 0 || failedCount === filesToUpload.length) {
          throw new Error('تعذر رفع صور هذا المنتج. تحقق من الاتصال وأعد المحاولة.');
        }
        uploadSlotIndices.forEach((slotIdx, i) => {
          if (uploaded[i]) finalUrls[slotIdx] = uploaded[i];
        });
      }

      const cleanUrls = finalUrls.filter(Boolean);
      if (cleanUrls.length === 0) {
        throw new Error('لم يتم تجهيز أي صورة صالحة للحفظ.');
      }

      setDrafts((prev) =>
        prev.map((d) =>
          d.id === draft.id ? { ...d, saveStatus: 'saving_db' } : d
        )
      );

      const payload = buildProductPayloadFromDraft(draft, cleanUrls);
      const created = await createFirestoreProduct({
        ...payload,
        id: productId,
      });

      return {
        savedProductId: created?.id || productId,
        uploadedUrls: cleanUrls,
      };
    },
    [createFirestoreProduct, uploadProductImagesToCloud]
  );

  const handleSaveAllProducts = async () => {
    if (!isFirebaseAdmin) {
      setGlobalNotice({
        type: 'error',
        text: 'يرجى ربط حساب الإدارة (Google) أولاً قبل حفظ المنتجات في قاعدة البيانات.',
      });
      return;
    }

    const targets = getUnsavedDrafts(draftsRef.current);
    if (targets.length === 0) return;

    setGlobalNotice(null);
    setBatchSaveProgress({
      active: true,
      current: 0,
      total: targets.length,
      stepLabel: `جاري البدء بحفظ ${targets.length} منتجات...`,
    });

    let succeededNow = 0;
    let failedNow = 0;

    for (let i = 0; i < targets.length; i += 1) {
      const currentDraft = draftsRef.current.find((d) => d.id === targets[i].id);
      if (!currentDraft || currentDraft.saveStatus === 'saved') continue;

      const displayLabel = currentDraft.name.trim() || `المنتج رقم ${i + 1}`;
      setBatchSaveProgress({
        active: true,
        current: i + 1,
        total: targets.length,
        stepLabel: `جاري رفع صور وحفظ (${displayLabel}) — ${i + 1} من ${targets.length}`,
      });

      try {
        const result = await saveSingleDraftToCloud(currentDraft);
        succeededNow += 1;
        setDrafts((prev) =>
          applyDraftSaveOutcome(prev, currentDraft.id, {
            ok: true,
            savedProductId: result.savedProductId,
            uploadedUrls: result.uploadedUrls,
          })
        );
      } catch (err) {
        failedNow += 1;
        const msg =
          err instanceof Error && err.message === 'ADMIN_AUTH_REQUIRED'
            ? 'انتهت جلسة حساب الإدارة. يرجى إعادة ربط Google ثم المحاولة.'
            : err instanceof Error
              ? err.message
              : 'تعذر حفظ المنتج في قاعدة البيانات.';

        setDrafts((prev) =>
          applyDraftSaveOutcome(prev, currentDraft.id, {
            ok: false,
            error: msg,
          })
        );
      }
    }

    setBatchSaveProgress({
      active: false,
      current: targets.length,
      total: targets.length,
      stepLabel: '',
    });

    if (failedNow === 0 && succeededNow > 0) {
      setGlobalNotice({
        type: 'success',
        text: `تم رفع الصور وحفظ ${succeededNow} منتجات في المتجر بنجاح، وهي متاحة الآن لجميع العملاء تلقائياً.`,
      });
    } else if (succeededNow > 0 && failedNow > 0) {
      setGlobalNotice({
        type: 'warning',
        text: `تم حفظ ${succeededNow} منتجات بنجاح بدون فقدان، بينما يحتاج ${failedNow} إلى مراجعة أو إعادة محاولة.`,
      });
    } else if (failedNow > 0) {
      setGlobalNotice({
        type: 'error',
        text: `تعذر حفظ ${failedNow} منتجات. راجع رسائل الخطأ أسفل كل منتج (تأكد من السعر والاسم والصورة) ثم أعد المحاولة.`,
      });
    }
  };

  const handleRetrySingleDraft = async (draftId) => {
    if (!isFirebaseAdmin) {
      setGlobalNotice({
        type: 'error',
        text: 'يرجى ربط حساب الإدارة (Google) أولاً لإعادة الحفظ.',
      });
      return;
    }
    const currentDraft = draftsRef.current.find((d) => d.id === draftId);
    if (!currentDraft || currentDraft.saveStatus === 'saved') return;

    try {
      const result = await saveSingleDraftToCloud(currentDraft);
      setDrafts((prev) =>
        applyDraftSaveOutcome(prev, draftId, {
          ok: true,
          savedProductId: result.savedProductId,
          uploadedUrls: result.uploadedUrls,
        })
      );
      setGlobalNotice({
        type: 'success',
        text: `تم حفظ المنتج "${currentDraft.name || 'الجديد'}" في المتجر بنجاح.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر حفظ المنتج. تحقق من البيانات وأعد المحاولة.';
      setDrafts((prev) =>
        applyDraftSaveOutcome(prev, draftId, {
          ok: false,
          error: msg,
        })
      );
    }
  };

  const handleClearSavedOnly = () => {
    const savedItems = draftsRef.current.filter((d) => d.saveStatus === 'saved');
    savedItems.forEach((d) => revokeImageItems(d.images));
    setDrafts((prev) => prev.filter((d) => d.saveStatus !== 'saved'));
  };

  const handleClearAllDrafts = () => {
    if (batchSaveProgress.active) return;
    draftsRef.current.forEach((d) => revokeImageItems(d.images));
    setDrafts([]);
    setSelectedDraftIds([]);
    setGlobalNotice(null);
  };

  const unsavedDrafts = useMemo(() => getUnsavedDrafts(drafts), [drafts]);
  const selectableDraftIds = useMemo(
    () =>
      drafts
        .filter(
          (d) =>
            d.saveStatus !== 'saved' &&
            d.saveStatus !== 'uploading_images' &&
            d.saveStatus !== 'saving_db'
        )
        .map((d) => d.id),
    [drafts]
  );
  const validSelectedIds = useMemo(() => {
    const selectableSet = new Set(selectableDraftIds);
    return selectedDraftIds.filter((id) => selectableSet.has(id));
  }, [selectedDraftIds, selectableDraftIds]);
  const allSelectableSelected =
    selectableDraftIds.length > 0 && validSelectedIds.length === selectableDraftIds.length;

  const handleToggleSelectAll = () => {
    if (allSelectableSelected) {
      setSelectedDraftIds([]);
    } else {
      setSelectedDraftIds(selectableDraftIds);
    }
  };

  const handleMergeSelectedDrafts = () => {
    if (validSelectedIds.length < 2 || batchSaveProgress.active) return;
    const { nextDrafts, mergedTargetId } = mergeSelectedDraftsIntoOne(
      draftsRef.current,
      validSelectedIds
    );
    if (!mergedTargetId) return;
    setDrafts(nextDrafts);
    setSelectedDraftIds([]);
    setGlobalNotice({
      type: 'success',
      text: `تم تجميع ${validSelectedIds.length} صور/عناصر في منتج واحد بنجاح.`,
    });
  };

  const handleDeleteSelectedDrafts = () => {
    if (validSelectedIds.length === 0 || batchSaveProgress.active) return;
    const idSet = new Set(validSelectedIds);
    draftsRef.current.forEach((d) => {
      if (idSet.has(d.id)) revokeImageItems(d.images);
    });
    setDrafts((prev) => removeDraftsByIds(prev, validSelectedIds));
    setSelectedDraftIds([]);
  };

  const savedCount = drafts.length - unsavedDrafts.length;
  const errorCount = drafts.filter((d) => d.saveStatus === 'error').length;
  const analyzedCount = drafts.filter((d) => d.aiStatus === 'done').length;
  const pendingAiIds = drafts
    .filter((d) => d.saveStatus !== 'saved' && (d.aiStatus === 'idle' || d.aiStatus === 'error'))
    .map((d) => d.id);

  return (
    <div className="space-y-4">
      {/* Firebase Google Admin Auth Reminder */}
      {!isFirebaseAdmin && (
        <div className="rounded-3xl border border-[#FF2D78]/65 bg-[#FF2D78]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-extrabold text-[#FFF6E8]">
              ربط حساب الإدارة مطلوب قبل حفظ المنتجات في المتجر
            </p>
            <p className="text-[11px] text-[#CDB8A4]">
              يمكنك اختيار الصور ومراجعتها الآن، وعند الحفظ يجب تسجيل الدخول بحساب Google المعتمد.
            </p>
          </div>
          <button
            type="button"
            disabled={authBusy}
            onClick={signInAdminWithGoogle}
            className="inline-flex items-center gap-1.5 rounded-2xl btn-gold-metallic px-4 py-2 text-xs shrink-0"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>{authBusy ? 'جاري الدخول...' : 'ربط حساب Google للإدارة'}</span>
          </button>
        </div>
      )}

      {/* Bulk Image Picker & Workflow Header */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#F0C14B]" />
              <h2 className="text-sm sm:text-base font-extrabold text-gold-metallic">
                استيراد المنتجات بالجملة
              </h2>
            </div>
            <p className="text-xs text-[#CDB8A4] leading-relaxed">
              اختر عدة صور من هاتفك دفعة واحدة، سيقترح الذكاء الاصطناعي الاسم والوصف والقسم، ولن يُنشر أي منتج قبل مراجعتك وإدخال الأسعار والمخزون ثم الضغط على «حفظ جميع المنتجات».
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] font-bold text-[#F0C14B]">
            طريقة تجهيز الصور عند الاختيار:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPickGroupingMode('per_image')}
              className={`min-h-[42px] rounded-2xl border px-3 py-2 text-xs font-extrabold transition-colors text-right flex items-center justify-between ${
                pickGroupingMode === 'per_image'
                  ? 'border-[#F0C14B] bg-[#1C1018] text-[#FFF1B8]'
                  : 'border-[#D4A017]/25 bg-[#07060A] text-[#CDB8A4]'
              }`}
            >
              <span>كل صورة = منتج مستقل</span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  pickGroupingMode === 'per_image' ? 'bg-[#F0C14B]' : 'bg-[#CDB8A4]/30'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => setPickGroupingMode('single_group')}
              className={`min-h-[42px] rounded-2xl border px-3 py-2 text-xs font-extrabold transition-colors text-right flex items-center justify-between ${
                pickGroupingMode === 'single_group'
                  ? 'border-[#FF2D78] bg-[#1C1018] text-[#FFF1B8]'
                  : 'border-[#D4A017]/25 bg-[#07060A] text-[#CDB8A4]'
              }`}
            >
              <span>كل الصور المختارة = منتج واحد</span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  pickGroupingMode === 'single_group' ? 'bg-[#FF2D78]' : 'bg-[#CDB8A4]/30'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative cursor-pointer flex-1 sm:flex-none min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl btn-gold-metallic px-5 text-xs sm:text-sm font-extrabold">
            <Upload className="h-4 w-4" />
            <span>اختيار صور المنتجات دفعة واحدة</span>
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={batchSaveProgress.active}
              onChange={(e) => handleBulkFilesPicked(e)}
              className="sr-only"
            />
          </label>

          <label className="relative cursor-pointer min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#F0C14B]/55 bg-[#1C1018] px-4 text-xs font-extrabold text-[#FFF1B8] hover:border-[#F0C14B]">
            <ImagePlus className="h-4 w-4 text-[#F0C14B]" />
            <span>تحديد مجموعة صور لمنتج واحد</span>
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={batchSaveProgress.active}
              onChange={(e) => handleBulkFilesPicked(e, 'single_group')}
              className="sr-only"
            />
          </label>

          {pendingAiIds.length > 0 && (
            <button
              type="button"
              disabled={aiProgress.active || batchSaveProgress.active}
              onClick={() => runAiQueueForIds(pendingAiIds)}
              className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#FF2D78]/60 bg-[#FF2D78]/15 px-4 text-xs font-extrabold text-[#FFF1B8] hover:border-[#FF2D78] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-[#FF4FA3]" />
              <span>تحليل الكل بالذكاء الاصطناعي ({pendingAiIds.length})</span>
            </button>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#CDB8A4] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoAnalyzeOnPick}
            onChange={(e) => setAutoAnalyzeOnPick(e.target.checked)}
            className="h-4 w-4 accent-[#F0C14B] rounded"
          />
          <span>تحليل الصور تلقائياً بالذكاء الاصطناعي فور اختيارها</span>
        </label>
      </section>

      {/* AI Analysis Progress Banner */}
      {aiProgress.active && (
        <div className="rounded-2xl border border-[#FF2D78]/50 bg-[#140C12] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#FFF1B8]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#FF4FA3]" />
              <span>
                {aiProgress.cooldownSeconds > 0
                  ? `الحد المجاني المؤقت مكتمل — جاري الانتظار ${aiProgress.cooldownSeconds} ثانية للمتابعة تلقائياً...`
                  : 'جاري تحليل الصور بالذكاء الاصطناعي واقتراح البيانات...'}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-[#F0C14B]">
                {aiProgress.done} / {aiProgress.total}
              </span>
              <button
                type="button"
                onClick={() => {
                  aiAbortRef.current = true;
                }}
                className="rounded-lg border border-[#D4A017]/40 bg-[#07060A] px-2.5 py-1 text-[10px] font-bold text-[#CDB8A4] hover:text-[#FFF1B8]"
              >
                إيقاف التحليل
              </button>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#07060A]">
            <div
              className="h-full bg-gradient-to-l from-[#FF2D78] to-[#F0C14B] transition-all duration-300"
              style={{
                width: `${aiProgress.total > 0 ? Math.round((aiProgress.done / aiProgress.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Batch Upload & Save Progress Banner */}
      {batchSaveProgress.active && (
        <div className="rounded-2xl border border-[#F0C14B]/70 bg-[#1C1018] p-4 space-y-2 shadow-[0_0_24px_rgba(240,193,75,0.18)]">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#FFF1B8]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#F0C14B]" />
              <span>{batchSaveProgress.stepLabel}</span>
            </span>
            <span className="tabular-nums text-[#F0C14B] shrink-0">
              {batchSaveProgress.current} / {batchSaveProgress.total}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#07060A]">
            <div
              className="h-full bg-gradient-to-l from-[#FFF1B8] via-[#F0C14B] to-[#D4A017] transition-all duration-300"
              style={{
                width: `${
                  batchSaveProgress.total > 0
                    ? Math.round((batchSaveProgress.current / batchSaveProgress.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Global Feedback Notice */}
      {globalNotice && (
        <div
          className={`rounded-2xl border p-3.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
            globalNotice.type === 'success'
              ? 'border-[#F0C14B]/70 bg-[#1C1018] text-[#FFF1B8]'
              : globalNotice.type === 'warning'
                ? 'border-[#F0C14B] bg-[#FF2D78]/10 text-[#FFF6E8]'
                : 'border-[#FF1744]/65 bg-[#FF1744]/10 text-[#FFF6E8]'
          }`}
        >
          <span>{globalNotice.text}</span>
          {globalNotice.type === 'success' && onOpenProductsTab && (
            <button
              type="button"
              onClick={onOpenProductsTab}
              className="rounded-xl border border-[#F0C14B] bg-[#07060A] px-3 py-1.5 text-[11px] font-extrabold text-[#F0C14B]"
            >
              عرض المنتجات المحفوظة
            </button>
          )}
        </div>
      )}

      {/* Review Summary & Batch Save Action Bar */}
      {drafts.length > 0 && (
        <section className="rounded-3xl border border-[#F0C14B]/45 bg-[#140C12] p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <span className="rounded-xl bg-[#07060A] border border-[#D4A017]/30 px-2.5 py-1 text-[#FFF6E8] tabular-nums">
                القائمة: {drafts.length}
              </span>
              <span className="rounded-xl bg-[#07060A] border border-[#FF2D78]/35 px-2.5 py-1 text-[#FF4FA3] tabular-nums">
                محللة بالذكاء: {analyzedCount}
              </span>
              <span className="rounded-xl bg-[#07060A] border border-[#F0C14B]/45 px-2.5 py-1 text-[#F0C14B] tabular-nums">
                محفوظة: {savedCount}
              </span>
              {errorCount > 0 && (
                <span className="rounded-xl bg-[#FF1744]/15 border border-[#FF1744]/50 px-2.5 py-1 text-[#FF1744] tabular-nums">
                  أخطاء: {errorCount}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectableDraftIds.length > 0 && !batchSaveProgress.active && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0C14B]/50 bg-[#1C1018] px-3 py-1.5 text-[11px] font-bold text-[#FFF1B8]"
                >
                  {allSelectableSelected ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5 text-[#F0C14B]" />
                      <span>إلغاء تحديد الكل</span>
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5 text-[#F0C14B]" />
                      <span>تحديد الكل ({selectableDraftIds.length})</span>
                    </>
                  )}
                </button>
              )}
              {savedCount > 0 && !batchSaveProgress.active && (
                <button
                  type="button"
                  onClick={handleClearSavedOnly}
                  className="rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 py-1.5 text-[11px] font-bold text-[#F0C14B]"
                >
                  إزالة المحفوظة من القائمة
                </button>
              )}
              {!batchSaveProgress.active && (
                <button
                  type="button"
                  onClick={handleClearAllDrafts}
                  className="rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 px-3 py-1.5 text-[11px] font-bold text-[#FF1744]"
                >
                  تفريغ القائمة
                </button>
              )}
            </div>
          </div>

          {validSelectedIds.length > 0 && !batchSaveProgress.active && (
            <div className="rounded-2xl border border-[#FF2D78]/60 bg-[#1C1018] p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#FFF1B8] tabular-nums">
                تم تحديد {validSelectedIds.length} عناصر
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {validSelectedIds.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleMergeSelectedDrafts}
                    className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-[11px] font-extrabold"
                  >
                    <Combine className="h-3.5 w-3.5" />
                    <span>دمج المحدد في منتج واحد ({validSelectedIds.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiProgress.active}
                  onClick={() => runAiQueueForIds(validSelectedIds)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#FF2D78]/60 bg-[#FF2D78]/15 px-3 py-1.5 text-[11px] font-bold text-[#FFF1B8] disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FF4FA3]" />
                  <span>تحليل المحدد ({validSelectedIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelectedDrafts}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#FF1744]/50 bg-[#FF1744]/15 px-3 py-1.5 text-[11px] font-bold text-[#FF1744]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف المحدد ({validSelectedIds.length})</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={batchSaveProgress.active || unsavedDrafts.length === 0}
            onClick={handleSaveAllProducts}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl btn-gold-metallic px-5 text-sm font-extrabold disabled:opacity-50"
          >
            {batchSaveProgress.active ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري حفظ المنتجات ({batchSaveProgress.current} / {batchSaveProgress.total})</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>
                  حفظ جميع المنتجات ({unsavedDrafts.length})
                </span>
              </>
            )}
          </button>
        </section>
      )}

      {/* Empty State */}
      {drafts.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#D4A017]/35 bg-[#140C12]/60 px-4 py-10 text-center space-y-2.5">
          <Sparkles className="h-7 w-7 text-[#F0C14B] mx-auto" />
          <p className="text-sm font-extrabold text-[#FFF6E8]">
            قائمة المراجعة فارغة حالياً
          </p>
          <p className="text-xs text-[#CDB8A4] max-w-md mx-auto">
            اضغط «اختيار صور المنتجات دفعة واحدة» لاختيار صور منتجاتك من الموبايل وتجهيزها للمراجعة قبل النشر.
          </p>
        </section>
      ) : (
        /* Review Draft Product Cards */
        <div className="space-y-4">
          {drafts.map((draft, idx) => {
            const isSaved = draft.saveStatus === 'saved';
            const isSavingThis =
              draft.saveStatus === 'uploading_images' || draft.saveStatus === 'saving_db';
            const isSelected = validSelectedIds.includes(draft.id);
            const discountPct = computeDiscountPercent(
              Number(draft.price) || 0,
              Number(draft.originalPrice) || 0
            );
            const mergeTargets = unsavedDrafts.filter((other) => other.id !== draft.id);

            return (
              <article
                key={draft.id}
                className={`rounded-3xl border p-4 space-y-4 transition-colors ${
                  isSelected
                    ? 'border-[#FF2D78] bg-[#1C1018] shadow-[0_0_20px_rgba(255,45,120,0.22)]'
                    : isSaved
                      ? 'border-[#F0C14B]/70 bg-[#140C12]/90'
                      : draft.saveStatus === 'error'
                        ? 'border-[#FF1744]/70 bg-[#140C12]'
                        : 'border-[#D4A017]/35 bg-[#140C12]'
                }`}
              >
                {/* Card Header & Status Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A017]/15 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isSaved && !isSavingThis && (
                      <button
                        type="button"
                        disabled={batchSaveProgress.active}
                        onClick={() => toggleDraftSelection(draft.id)}
                        aria-label={`تحديد المنتج رقم ${idx + 1} ضمن المجموعة`}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                          isSelected
                            ? 'border-[#FF2D78] bg-[#FF2D78] text-[#FFF6E8]'
                            : 'border-[#D4A017]/40 bg-[#07060A] text-[#CDB8A4] hover:border-[#F0C14B]'
                        }`}
                      >
                        {isSelected ? (
                          <CheckSquare className="h-3.5 w-3.5" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                        <span>{isSelected ? 'محدد' : 'تحديد'}</span>
                      </button>
                    )}

                    <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-[#07060A] border border-[#D4A017]/40 px-1.5 text-[11px] font-extrabold text-[#F0C14B] tabular-nums">
                      #{idx + 1}
                    </span>

                    {isSaved ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#F0C14B] px-2.5 py-1 text-[11px] font-extrabold text-[#07060A]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تم الحفظ في المتجر</span>
                      </span>
                    ) : isSavingThis ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#FF2D78]/20 border border-[#FF2D78]/50 px-2.5 py-1 text-[11px] font-bold text-[#FFF1B8]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>
                          {draft.saveStatus === 'uploading_images'
                            ? 'جاري رفع الصور...'
                            : 'جاري الحفظ في قاعدة البيانات...'}
                        </span>
                      </span>
                    ) : draft.saveStatus === 'error' ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#FF1744]/15 border border-[#FF1744]/50 px-2.5 py-1 text-[11px] font-bold text-[#FF1744]">
                        <AlertTriangle className="h-3 w-3" />
                        <span>فشل الحفظ</span>
                      </span>
                    ) : (
                      <span className="rounded-xl bg-[#07060A] border border-[#D4A017]/30 px-2.5 py-1 text-[11px] font-bold text-[#CDB8A4]">
                        قيد المراجعة (غير منشور بعد)
                      </span>
                    )}

                    {/* AI Status Badge */}
                    {draft.aiStatus === 'analyzing' && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#FF2D78]/15 px-2.5 py-1 text-[10px] font-bold text-[#FF4FA3]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>جاري التحليل بالذكاء...</span>
                      </span>
                    )}
                    {draft.aiStatus === 'done' && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#1C1018] border border-[#FF2D78]/40 px-2.5 py-1 text-[10px] font-bold text-[#FFF1B8]">
                        <Sparkles className="h-3 w-3 text-[#FF4FA3]" />
                        <span>اقتراح الذكاء الاصطناعي</span>
                      </span>
                    )}
                  </div>

                  {/* Quick Card Actions */}
                  <div className="flex items-center gap-1.5">
                    {!isSaved && !isSavingThis && (
                      <button
                        type="button"
                        disabled={draft.aiStatus === 'analyzing' || batchSaveProgress.active}
                        onClick={() => analyzeSingleDraft(draft.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#FF2D78]/45 bg-[#07060A] px-2.5 py-1.5 text-[11px] font-bold text-[#FF4FA3] disabled:opacity-40"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>تحليل بالذكاء</span>
                      </button>
                    )}

                    {!isSavingThis && (
                      <button
                        type="button"
                        disabled={batchSaveProgress.active}
                        onClick={() => handleDeleteDraft(draft.id)}
                        aria-label={`حذف المنتج ${idx + 1} من القائمة`}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#FF1744] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">حذف</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Per-Card Error Feedback */}
                {(draft.saveError || draft.aiError) && (
                  <div className="rounded-2xl border border-[#FF1744]/45 bg-[#FF1744]/10 px-3 py-2 text-[11px] font-bold text-[#FFF6E8] flex flex-wrap items-center justify-between gap-2">
                    <span>{draft.saveError || draft.aiError}</span>
                    {draft.saveStatus === 'error' && !batchSaveProgress.active && (
                      <button
                        type="button"
                        onClick={() => handleRetrySingleDraft(draft.id)}
                        className="rounded-xl bg-[#F0C14B] px-3 py-1 text-[11px] font-extrabold text-[#07060A]"
                      >
                        إعادة محاولة الحفظ
                      </button>
                    )}
                  </div>
                )}

                {/* Product Images Gallery + Multi-Image Controls */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#F0C14B]">
                      صور المنتج ({draft.images.length})
                    </span>

                    {!isSaved && !isSavingThis && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="relative cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#F0C14B]/60 bg-[#1C1018] px-3 py-1.5 text-[11px] font-bold text-[#FFF1B8]">
                          <ImagePlus className="h-3.5 w-3.5 text-[#F0C14B]" />
                          <span>+ إضافة صور لنفس المنتج</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            disabled={batchSaveProgress.active}
                            onChange={(e) => handleAddExtraImagesToDraft(draft.id, e)}
                            className="sr-only"
                          />
                        </label>

                        {mergeTargets.length > 0 && (
                          <select
                            defaultValue=""
                            disabled={batchSaveProgress.active}
                            onChange={(e) => {
                              const targetId = e.target.value;
                              e.target.value = '';
                              if (!targetId) return;
                              setDrafts((prev) =>
                                mergeDraftIntoTarget(prev, draft.id, targetId)
                              );
                            }}
                            className="rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-2.5 py-1.5 text-[11px] font-bold text-[#CDB8A4]"
                          >
                            <option value="">دمج هذه الصور مع منتج...</option>
                            {mergeTargets.map((other) => {
                              const otherIdx = drafts.findIndex((d) => d.id === other.id);
                              return (
                                <option key={other.id} value={other.id}>
                                  #{otherIdx + 1} — {other.name.trim() || 'منتج بدون اسم بعد'}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {draft.images.map((img, imgIdx) => {
                      const isPrimary = imgIdx === 0;
                      return (
                        <div
                          key={img.id}
                          className={`relative shrink-0 w-24 rounded-2xl border bg-[#07060A] p-1.5 space-y-1.5 ${
                            isPrimary ? 'border-[#F0C14B]' : 'border-[#D4A017]/30'
                          }`}
                        >
                          <div className="relative h-20 w-full overflow-hidden rounded-xl bg-[#140C12] flex items-center justify-center">
                            <img
                              src={img.uploadedUrl || img.previewUrl}
                              alt={`صورة ${imgIdx + 1}`}
                              className="h-full w-full object-contain"
                            />
                            {isPrimary && (
                              <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded-md bg-[#F0C14B] px-1 py-0.5 text-[9px] font-extrabold text-[#07060A]">
                                <Star className="h-2.5 w-2.5 fill-[#07060A]" />
                                <span>رئيسية</span>
                              </span>
                            )}
                          </div>

                          {!isSaved && !isSavingThis && (
                            <div className="flex items-center justify-between gap-1">
                              {!isPrimary ? (
                                <button
                                  type="button"
                                  title="تعيين كصورة رئيسية"
                                  onClick={() =>
                                    setDrafts((prev) =>
                                      setDraftPrimaryImage(prev, draft.id, imgIdx)
                                    )
                                  }
                                  className="flex-1 rounded-lg bg-[#1C1018] py-1 text-[9px] font-bold text-[#F0C14B]"
                                >
                                  رئيسية
                                </button>
                              ) : (
                                <span className="flex-1 text-center text-[9px] font-bold text-[#CDB8A4]/70">
                                  الأولى
                                </span>
                              )}

                              <button
                                type="button"
                                aria-label="حذف هذه الصورة"
                                onClick={() => handleRemoveSingleImage(draft.id, imgIdx)}
                                className="rounded-lg bg-[#FF1744]/20 p-1 text-[#FF1744]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Product Form Fields (Mobile-first Grid) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <AdminField label="اسم المنتج *" className="sm:col-span-2">
                    <input
                      type="text"
                      disabled={isSaved || isSavingThis}
                      value={draft.name}
                      onChange={(e) => updateDraftField(draft.id, { name: e.target.value })}
                      placeholder="اكتب اسم المنتج أو انتظر اقتراح الذكاء..."
                      className={inputCls}
                    />
                  </AdminField>

                  <AdminField label="التصنيف / القسم">
                    <select
                      disabled={isSaved || isSavingThis}
                      value={draft.categoryId}
                      onChange={(e) =>
                        updateDraftField(draft.id, { categoryId: e.target.value })
                      }
                      className={inputCls}
                    >
                      <option value="">بدون قسم</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </AdminField>

                  <AdminField label={`السعر الحالي * (${cms.general.currency})`}>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      disabled={isSaved || isSavingThis}
                      value={draft.price}
                      onChange={(e) => updateDraftField(draft.id, { price: e.target.value })}
                      placeholder="مثال: 1500"
                      className={inputCls}
                    />
                  </AdminField>

                  <AdminField
                    label={`السعر القديم (${cms.general.currency})`}
                    hint={discountPct > 0 ? `الخصم التلقائي: ${discountPct}%` : undefined}
                  >
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      disabled={isSaved || isSavingThis}
                      value={draft.originalPrice}
                      onChange={(e) =>
                        updateDraftField(draft.id, { originalPrice: e.target.value })
                      }
                      placeholder="اختياري — مثال: 1950"
                      className={inputCls}
                    />
                  </AdminField>

                  <AdminField label="المخزون المتاح *">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      disabled={isSaved || isSavingThis}
                      value={draft.stock}
                      onChange={(e) => updateDraftField(draft.id, { stock: e.target.value })}
                      placeholder="مثال: 10"
                      className={inputCls}
                    />
                  </AdminField>

                  <AdminField label="وصف المنتج" className="sm:col-span-3">
                    <textarea
                      rows={2}
                      disabled={isSaved || isSavingThis}
                      value={draft.description}
                      onChange={(e) =>
                        updateDraftField(draft.id, { description: e.target.value })
                      }
                      placeholder="وصف تفصيلي يظهر للعميل في صفحة المنتج..."
                      className={inputCls}
                    />
                  </AdminField>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
