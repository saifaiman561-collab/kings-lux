import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  LogIn,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../../data/defaultStoreData';
import {
  formatPrice,
  promoteImageToPrimary,
  reorderListByIndex,
} from '../../utils/cmsLogic';
import {
  appendStagedProductImages,
  mergeUploadedImagesPreservingExisting,
  removeStagedProductImage,
} from '../../utils/productImageStaging';
import {
  imageSourceToGeminiPayload,
  requestGeminiProductAnalysis,
} from '../../utils/productAiClient';
import { AdminField, ToggleBadge, inputCls } from './AdminShared';

export default function AdminProductsTab({
  onRequestDelete,
  registerBeforeSave,
  focusProductId = null,
  onClearFocusProduct,
}) {
  const {
    cms,
    updateCms,
    storageError,
    productsLoading,
    productSaving,
    createFirestoreProduct,
    updateFirestoreProduct,
    deleteFirestoreProduct,
    uploadProductImagesToCloud,
    adminSessionToken,
    isFirebaseAdmin,
    authBusy,
    signInAdminWithGoogle,
  } = useStore();

  const [searchQ, setSearchQ] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftProd, setDraftProd] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [newImgUrl, setNewImgUrl] = useState('');
  const [stagedImages, setStagedImages] = useState([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });
  const [imageUploadError, setImageUploadError] = useState('');
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiCooldownSec, setAiCooldownSec] = useState(0);
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');

  const saveTimerRef = useRef(null);
  const draftRef = useRef(null);
  const stagedImagesRef = useRef([]);
  stagedImagesRef.current = stagedImages;
  const stagedObjectUrlsRef = useRef(new Set());
  const cardRefs = useRef(new Map());
  const aiAbortRef = useRef(false);

  const categories = useMemo(
    () => (cms.categories || []).map((c) => ({ id: c.id, name: c.name })),
    [cms.categories]
  );

  const vis = cms.cardVisibility;
  const products = cms.products || [];
  const filtered = products.filter((p) =>
    `${p.name} ${p.couponCode}`.toLowerCase().includes(searchQ.trim().toLowerCase())
  );

  const revokeStagedUrls = useCallback((items = []) => {
    for (const item of items) {
      if (item?.previewUrl && stagedObjectUrlsRef.current.has(item.previewUrl)) {
        URL.revokeObjectURL(item.previewUrl);
        stagedObjectUrlsRef.current.delete(item.previewUrl);
      }
    }
  }, []);

  const clearStagedImages = useCallback(() => {
    revokeStagedUrls(stagedImagesRef.current);
    stagedImagesRef.current = [];
    setStagedImages([]);
  }, [revokeStagedUrls]);

  // Sync draft state when opening editor or receiving external updates while not dirty
  useEffect(() => {
    if (!editingId) {
      setDraftProd(null);
      draftRef.current = null;
      setIsDirty(false);
      setAiResult(null);
      setAiError('');
      setAiCooldownSec(0);
      clearStagedImages();
      return;
    }
    const found = products.find((p) => p.id === editingId);
    if (!found) {
      setEditingId(null);
      setDraftProd(null);
      draftRef.current = null;
      setIsDirty(false);
      clearStagedImages();
      return;
    }
    if (!isDirty) {
      setDraftProd(found);
      draftRef.current = found;
    }
  }, [editingId, products, isDirty, clearStagedImages]);

  useEffect(() => {
    if (!focusProductId) return;
    const found = products.find((p) => p.id === focusProductId);
    if (found) {
      setSearchQ('');
      setIsDirty(false);
      setDraftProd(found);
      draftRef.current = found;
      setEditingId(found.id);
      onClearFocusProduct?.();
      window.setTimeout(() => {
        const el = cardRefs.current.get(found.id);
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 120);
    }
  }, [focusProductId, products, onClearFocusProduct]);

  useEffect(() => {
    const urlSet = stagedObjectUrlsRef.current;
    return () => {
      aiAbortRef.current = true;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      urlSet.forEach((url) => URL.revokeObjectURL(url));
      urlSet.clear();
    };
  }, []);

  const toggleCardField = (key) => {
    updateCms((prev) => ({
      ...prev,
      cardVisibility: { ...prev.cardVisibility, [key]: !prev.cardVisibility[key] },
    }));
  };

  const uploadPendingStagedImages = useCallback(async () => {
    const currentDraft = draftRef.current;
    const pending = stagedImagesRef.current;
    if (!currentDraft || pending.length === 0) {
      return { uploadedAny: false, nextImages: currentDraft?.images || [] };
    }
    if (!isFirebaseAdmin) {
      setImageUploadError('يرجى تسجيل الدخول بحساب الإدارة (Google) لرفع وحفظ الصور.');
      return { uploadedAny: false, nextImages: currentDraft.images || [], authMissing: true };
    }

    const files = pending.map((item) => item.file).filter(Boolean);
    if (files.length === 0) {
      clearStagedImages();
      return { uploadedAny: false, nextImages: currentDraft.images || [] };
    }

    setIsUploadingImages(true);
    setUploadProgress({ done: 0, total: files.length });
    setImageUploadError('');

    try {
      const { uploaded, failedCount, failedIndices = [] } = await uploadProductImagesToCloud(
        currentDraft.id,
        files,
        (done, total) => setUploadProgress({ done, total })
      );

      const preservedAndAdded = mergeUploadedImagesPreservingExisting(
        draftRef.current?.images || currentDraft.images || [],
        uploaded
      );

      if (uploaded.length > 0 && draftRef.current) {
        const nextDraft = { ...draftRef.current, images: preservedAndAdded };
        draftRef.current = nextDraft;
        setDraftProd(nextDraft);
      }

      if (failedCount > 0) {
        const failedSet = new Set(failedIndices);
        const kept = [];
        const toRevoke = [];
        pending.forEach((item, idx) => {
          if (failedSet.has(idx)) {
            kept.push(item);
          } else {
            toRevoke.push(item);
          }
        });
        revokeStagedUrls(toRevoke);
        stagedImagesRef.current = kept;
        setStagedImages(kept);
        setImageUploadError(
          `تعذر رفع ${failedCount} صور. احتفظنا بالصور غير المرفوعة في المعاينة لإعادة المحاولة.`
        );
      } else {
        clearStagedImages();
      }

      return { uploadedAny: uploaded.length > 0, nextImages: preservedAndAdded };
    } finally {
      setIsUploadingImages(false);
      setUploadProgress({ done: 0, total: 0 });
    }
  }, [clearStagedImages, isFirebaseAdmin, revokeStagedUrls, uploadProductImagesToCloud]);

  const commitDraftToFirestore = useCallback(
    async (targetDraft) => {
      if (!draftRef.current && !targetDraft) return false;
      if (!isFirebaseAdmin) {
        setImageUploadError('يرجى ربط حساب الإدارة (Google) أولاً لحفظ التعديلات في قاعدة البيانات.');
        return false;
      }
      try {
        setImageUploadError('');
        let prodToSave = targetDraft || draftRef.current;

        if (stagedImagesRef.current.length > 0) {
          const uploadRes = await uploadPendingStagedImages();
          if (uploadRes.uploadedAny) {
            prodToSave = { ...prodToSave, images: uploadRes.nextImages };
            draftRef.current = prodToSave;
            setDraftProd(prodToSave);
          }
        }

        await updateFirestoreProduct(prodToSave.id, prodToSave);
        setIsDirty(false);
        setSaveStatus('تم الحفظ في قاعدة البيانات');
        window.setTimeout(() => setSaveStatus(''), 2500);
        return true;
      } catch (err) {
        setImageUploadError(
          err instanceof Error && err.message !== 'ADMIN_AUTH_REQUIRED'
            ? err.message
            : 'تعذر حفظ المنتج في قاعدة البيانات.'
        );
        return false;
      }
    },
    [isFirebaseAdmin, updateFirestoreProduct, uploadPendingStagedImages]
  );

  useEffect(() => {
    if (!registerBeforeSave) return undefined;
    const flushPendingProduct = async () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (draftRef.current && (isDirty || stagedImagesRef.current.length > 0)) {
        return commitDraftToFirestore(draftRef.current);
      }
      return true;
    };
    return registerBeforeSave(flushPendingProduct);
  }, [registerBeforeSave, isDirty, commitDraftToFirestore]);

  const updateDraftFields = (patch, immediate = false) => {
    if (!draftRef.current) return;
    const nextDraft = { ...draftRef.current, ...patch };
    draftRef.current = nextDraft;
    setDraftProd(nextDraft);
    setIsDirty(true);

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (immediate) {
      commitDraftToFirestore(nextDraft);
      return;
    }

    if (isFirebaseAdmin) {
      saveTimerRef.current = window.setTimeout(() => {
        commitDraftToFirestore(draftRef.current);
      }, 900);
    }
  };

  const handleToggleProductVisibility = async (prd, nextVisible) => {
    if (!isFirebaseAdmin) {
      setImageUploadError('يرجى تسجيل الدخول بحساب الإدارة (Google) لتعديل حالة الظهور.');
      return;
    }
    try {
      setImageUploadError('');
      await updateFirestoreProduct(prd.id, { visible: nextVisible });
      if (draftRef.current?.id === prd.id) {
        const updated = { ...draftRef.current, visible: nextVisible };
        draftRef.current = updated;
        setDraftProd(updated);
      }
    } catch {
      setImageUploadError('تعذر تحديث حالة ظهور المنتج.');
    }
  };

  const deleteProduct = async (prd) => {
    if (!isFirebaseAdmin) {
      setImageUploadError('يرجى تسجيل الدخول بحساب الإدارة (Google) لحذف المنتجات.');
      return;
    }
    if (onRequestDelete) {
      onRequestDelete({
        type: 'product',
        id: prd.id,
        label: prd.name || prd.id,
      });
      return;
    }
    try {
      await deleteFirestoreProduct(prd.id);
      if (editingId === prd.id) setEditingId(null);
    } catch {
      setImageUploadError('تعذر حذف المنتج من قاعدة البيانات.');
    }
  };

  const addNewProduct = async () => {
    if (!isFirebaseAdmin) {
      setImageUploadError('يرجى تسجيل الدخول بحساب الإدارة (Google) لإضافة منتجات جديدة.');
      return;
    }
    try {
      setImageUploadError('');
      setSearchQ('');
      const created = await createFirestoreProduct();
      setIsDirty(false);
      setDraftProd(created);
      draftRef.current = created;
      setEditingId(created.id);
      setAiResult(null);
      setAiError('');
      setSaveStatus('تمت إضافة المنتج وحفظه في قاعدة البيانات');
      window.setTimeout(() => setSaveStatus(''), 2500);
      window.setTimeout(() => {
        const el = cardRefs.current.get(created.id);
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 120);
    } catch {
      setImageUploadError('تعذر إنشاء المنتج في قاعدة البيانات.');
    }
  };

  const openEditorForProduct = (prd) => {
    if (editingId === prd.id) {
      setEditingId(null);
      return;
    }
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setAiResult(null);
    setAiError('');
    setAiCooldownSec(0);
    setImageUploadError('');
    clearStagedImages();
    setIsDirty(false);
    setDraftProd(prd);
    draftRef.current = prd;
    setEditingId(prd.id);
    window.setTimeout(() => {
      const el = cardRefs.current.get(prd.id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const closeEditor = async () => {
    if ((isDirty || stagedImagesRef.current.length > 0) && isFirebaseAdmin) {
      await commitDraftToFirestore(draftRef.current);
    } else {
      clearStagedImages();
    }
    setEditingId(null);
  };

  const handleAnalyzeEditingProduct = async (overrideFiles = null) => {
    const current = draftRef.current;
    if (!current) return;

    const sources = [];
    if (Array.isArray(overrideFiles) && overrideFiles.length > 0) {
      sources.push(...overrideFiles.slice(0, 4));
    } else {
      for (const stg of stagedImagesRef.current) {
        if (stg?.file && sources.length < 4) sources.push(stg.file);
      }
      for (const url of current.images || []) {
        if (url && sources.length < 4) sources.push(url);
      }
    }

    if (sources.length === 0) {
      setAiError('أضف صورة واحدة على الأقل للمنتج (أو اختر صورة للتحليل) ليتمكن الذكاء الاصطناعي من تحليله وتحديد قسمه.');
      return;
    }

    aiAbortRef.current = false;
    setAiAnalyzing(true);
    setAiError('');
    setAiResult(null);
    setAiCooldownSec(0);

    try {
      const encodedResults = await Promise.allSettled(
        sources.map((src) => imageSourceToGeminiPayload(src, 512, 0.74))
      );
      const validPayloads = encodedResults
        .filter((r) => r.status === 'fulfilled' && r.value?.data)
        .map((r) => r.value);

      if (validPayloads.length === 0) {
        throw new Error(
          'تعذر قراءة صور هذا المنتج للتحليل (ربما يمنع مصدر الصورة الخارجي القراءة). يمكنك اختيار صورة مباشرة من جهازك للتحليل.'
        );
      }

      const suggestion = await requestGeminiProductAnalysis({
        images: validPayloads,
        categories,
        adminToken: adminSessionToken,
        onCooldownTick: (sec) => setAiCooldownSec(sec),
        shouldAbort: () => aiAbortRef.current,
      });

      const matchedCat = categories.find((c) => c.id === suggestion.categoryId);
      const currentName = (draftRef.current?.name || '').trim();
      const currentDesc = (draftRef.current?.description || '').trim();
      const shouldReplaceName = !currentName || currentName.startsWith('منتج جديد');
      const shouldReplaceDesc = !currentDesc || currentDesc.startsWith('وصف تفصيلي للمنتج الجديد');

      const patch = {
        categoryId: suggestion.categoryId || draftRef.current?.categoryId || categories[0]?.id || '',
      };
      if (shouldReplaceName) patch.name = suggestion.name;
      if (shouldReplaceDesc) patch.description = suggestion.description;

      updateDraftFields(patch, isFirebaseAdmin);

      setAiResult({
        ...suggestion,
        categoryName: matchedCat?.name || suggestion.categoryId || 'بدون قسم',
        appliedNameAndDesc: shouldReplaceName || shouldReplaceDesc,
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'تعذر تحليل المنتج بالذكاء الاصطناعي. حاول مرة أخرى.'
      );
    } finally {
      setAiAnalyzing(false);
      setAiCooldownSec(0);
    }
  };

  const handleSelectGalleryImages = (e) => {
    const files = Array.from(e.target.files || []).filter(
      (f) =>
        f &&
        ((typeof f.type === 'string' && f.type.startsWith('image/')) ||
          /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name || ''))
    );
    e.target.value = '';
    if (files.length === 0) return;

    setImageUploadError('');
    const newStaged = files.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      stagedObjectUrlsRef.current.add(previewUrl);
      return {
        id: `stg-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        previewUrl,
        name: file.name || `صورة ${idx + 1}`,
        file,
      };
    });

    setStagedImages((prev) => appendStagedProductImages(prev, newStaged));
  };

  const handleRemoveStagedImage = (id) => {
    const target = stagedImagesRef.current.find((item) => item.id === id);
    if (target) revokeStagedUrls([target]);
    setStagedImages((prev) => removeStagedProductImage(prev, id));
  };

  const handleUploadAndSaveStagedImages = async () => {
    if (!draftRef.current || stagedImagesRef.current.length === 0) return;
    if (!isFirebaseAdmin) {
      setImageUploadError('يرجى تسجيل الدخول بحساب الإدارة (Google) لرفع وحفظ الصور.');
      return;
    }

    const { uploadedAny, nextImages } = await uploadPendingStagedImages();
    if (uploadedAny && draftRef.current) {
      await updateDraftFields({ images: nextImages }, true);
    }
  };

  const editingProd = draftProd;

  return (
    <div className="space-y-5">
      {/* Firebase Admin Login Reminder when signed out */}
      {!isFirebaseAdmin && (
        <div className="rounded-3xl border border-[#FF2D78]/65 bg-[#FF2D78]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-extrabold text-[#FFF6E8]">
              ربط حساب الإدارة مطلوب للحفظ الدائم في قاعدة البيانات
            </p>
            <p className="text-[11px] text-[#CDB8A4]">
              اضغط الزر لتسجيل الدخول بحساب Google المعتمد حتى تظهر منتجاتك وصورك عند جميع العملاء تلقائياً.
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

      {/* Global Product Card Field Visibility Toggles */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-gold-metallic">
          إظهار وإخفاء حقول كارت المنتج
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
          {[
            { k: 'showImage', l: 'الصورة' },
            { k: 'showFavorite', l: 'زر المفضلة' },
            { k: 'showRating', l: 'التقييم' },
            { k: 'showDiscount', l: 'نسبة الخصم' },
            { k: 'showOldPrice', l: 'السعر قبل الخصم' },
            { k: 'showCouponBox', l: 'سعر وكود الكوبون' },
          ].map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => toggleCardField(f.k)}
              className={`flex items-center justify-between rounded-2xl border px-3 py-2 font-bold transition-colors ${
                vis[f.k]
                  ? 'border-[#F0C14B]/70 bg-[#1C1018] text-[#FFF1B8]'
                  : 'border-[#D4A017]/20 bg-[#07060A] text-[#CDB8A4]/60'
              }`}
            >
              <span>{f.l}</span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  vis[f.k] ? 'bg-[#F0C14B]' : 'bg-[#FF1744]'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Global Feedback / Errors */}
      {(imageUploadError || storageError || saveStatus) && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
            imageUploadError || storageError
              ? 'border-[#FF1744]/55 bg-[#FF1744]/10 text-[#FFF6E8]'
              : 'border-[#F0C14B]/60 bg-[#1C1018] text-[#FFF1B8]'
          }`}
        >
          {imageUploadError || storageError || saveStatus}
        </div>
      )}

      {/* Products List with Inline Per-Card Editor */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-gold-metallic">
            المنتجات ({products.length})
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="بحث في المنتجات..."
              className="w-44 rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-1.5 text-xs text-[#FFF6E8]"
            />
            <button
              type="button"
              disabled={productSaving}
              onClick={addNewProduct}
              className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>منتج جديد</span>
            </button>
          </div>
        </div>

        {productsLoading ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-2xl kings-shimmer" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4A017]/35 bg-[#07060A]/60 px-4 py-8 text-center space-y-3">
            <p className="text-xs font-bold text-[#CDB8A4]">
              لا توجد منتجات مسجلة في قاعدة البيانات حتى الآن.
            </p>
            <button
              type="button"
              disabled={productSaving}
              onClick={addNewProduct}
              className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة أول منتج للمتجر</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((prd) => {
              const isEditingThis = editingId === prd.id && Boolean(editingProd);
              const catLabel =
                categories.find((c) => c.id === prd.categoryId)?.name || 'بدون قسم';

              return (
                <div
                  key={prd.id}
                  ref={(el) => {
                    if (el) cardRefs.current.set(prd.id, el);
                    else cardRefs.current.delete(prd.id);
                  }}
                  className={`rounded-2xl border transition-colors ${
                    isEditingThis
                      ? 'border-2 border-[#F0C14B] bg-[#140C12] shadow-[0_0_24px_rgba(240,193,75,0.16)]'
                      : 'border-[#D4A017]/25 bg-[#07060A]/80'
                  }`}
                >
                  {/* Product Summary Row / Icon Card */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => openEditorForProduct(prd)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditorForProduct(prd);
                        }
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                    >
                      <img
                        src={prd.images?.[0] || BRAND_IDENTITY_IMAGE}
                        alt={prd.name}
                        className="h-12 w-12 rounded-xl object-cover shrink-0 border border-[#D4A017]/30"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#FFF6E8] truncate">
                          {prd.name}
                        </p>
                        <p className="text-[11px] text-[#F0C14B] tabular-nums">
                          {formatPrice(prd.price, cms.general.currency)} · المخزون: {prd.stock} ·{' '}
                          <span className="text-[#CDB8A4]">{catLabel}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <ToggleBadge
                        checked={prd.visible}
                        onChange={(v) => handleToggleProductVisibility(prd, v)}
                      />
                      <button
                        type="button"
                        aria-expanded={isEditingThis}
                        onClick={() => openEditorForProduct(prd)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                          isEditingThis
                            ? 'border-[#FF2D78] bg-[#FF2D78] text-[#FFF6E8] shadow-[0_0_12px_rgba(255,45,120,0.4)]'
                            : 'border-[#F0C14B]/50 bg-[#1C1018] text-[#F0C14B] hover:border-[#F0C14B]'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{isEditingThis ? 'إغلاق التعديل' : 'تعديل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(prd)}
                        aria-label={`حذف ${prd.name}`}
                        className="rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 p-1.5 text-[#FF1744]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Product Editor Expanded Inside the Same Card */}
                  {isEditingThis && editingProd && (
                    <div className="border-t border-[#D4A017]/30 p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-gold-metallic">
                          تعديل المنتج: {editingProd.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={productSaving}
                            onClick={() => commitDraftToFirestore(editingProd)}
                            className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3.5 py-1.5 text-xs disabled:opacity-60"
                          >
                            {productSaving ? (
                              <span>جاري الحفظ...</span>
                            ) : isDirty ? (
                              <>
                                <Save className="h-3.5 w-3.5" />
                                <span>حفظ في قاعدة البيانات</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>محفوظ</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={closeEditor}
                            className="rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 py-1.5 text-xs font-bold text-[#FFF6E8]"
                          >
                            إغلاق المحرر
                          </button>
                        </div>
                      </div>

                      {(imageUploadError || saveStatus) && (
                        <div
                          className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${
                            imageUploadError
                              ? 'border-[#FF1744]/55 bg-[#FF1744]/10 text-[#FF8A9E]'
                              : 'border-[#F0C14B]/60 bg-[#07060A] text-[#F0C14B]'
                          }`}
                        >
                          {imageUploadError || saveStatus}
                        </div>
                      )}

                      {/* Integrated AI Product Analyzer + Auto Category Assignment Inside Product Editor */}
                      <div className="rounded-2xl border border-[#FF2D78]/50 bg-gradient-to-l from-[#1C1018] via-[#140C12] to-[#07060A] p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Sparkles className="h-4 w-4 text-[#FF4FA3]" />
                              <span className="text-xs font-extrabold text-[#FFF1B8]">
                                تحليل المنتج وتحديد القسم بالذكاء الاصطناعي
                              </span>
                            </div>
                            <p className="text-[11px] text-[#CDB8A4]">
                              يحلل صور المنتج ويحدد القسم الأنسب تلقائياً، ويقترح الاسم والوصف الاحترافي.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={aiAnalyzing}
                              onClick={() => handleAnalyzeEditingProduct()}
                              className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3.5 py-2 text-xs font-extrabold disabled:opacity-60"
                            >
                              {aiAnalyzing ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  <span>
                                    {aiCooldownSec > 0
                                      ? `إعادة المحاولة بعد ${aiCooldownSec}ث...`
                                      : 'جاري التحليل وتحديد القسم...'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3.5 w-3.5" />
                                  <span>تحليل المنتج وتحديد القسم</span>
                                </>
                              )}
                            </button>

                            <label className="relative cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#F0C14B]/45 bg-[#07060A] px-3 py-2 text-[11px] font-bold text-[#F0C14B] hover:border-[#F0C14B]">
                              <ImagePlus className="h-3.5 w-3.5" />
                              <span>تحليل من صورة جديدة</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={aiAnalyzing}
                                onChange={(e) => {
                                  const picked = Array.from(e.target.files || []).filter(
                                    (f) =>
                                      f &&
                                      ((typeof f.type === 'string' && f.type.startsWith('image/')) ||
                                        /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(
                                          f.name || ''
                                        ))
                                  );
                                  e.target.value = '';
                                  if (picked.length > 0) {
                                    void handleAnalyzeEditingProduct(picked);
                                  }
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        </div>

                        {aiError && (
                          <p className="rounded-xl border border-[#FF1744]/50 bg-[#FF1744]/10 px-3 py-2 text-[11px] font-bold text-[#FF8A9E]">
                            {aiError}
                          </p>
                        )}

                        {aiResult && (
                          <div className="rounded-xl border border-[#F0C14B]/55 bg-[#07060A]/90 p-3 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-extrabold text-[#F0C14B]">
                                تم تحديد القسم تلقائياً: {aiResult.categoryName}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftFields(
                                    {
                                      name: aiResult.name,
                                      description: aiResult.description,
                                      categoryId: aiResult.categoryId,
                                    },
                                    isFirebaseAdmin
                                  )
                                }
                                className="rounded-xl border border-[#FF4FA3]/60 bg-[#FF2D78]/15 px-3 py-1 text-[11px] font-bold text-[#FFF1B8] hover:bg-[#FF2D78]/25"
                              >
                                اعتماد الاسم والوصف والقسم المقترحين
                              </button>
                            </div>
                            <p className="text-[11px] text-[#FFF6E8]">
                              <span className="text-[#CDB8A4]">الاسم المقترح:</span> {aiResult.name}
                            </p>
                            {aiResult.description && (
                              <p className="text-[11px] text-[#CDB8A4] line-clamp-2">
                                <span className="text-[#FFF6E8]">الوصف المقترح:</span>{' '}
                                {aiResult.description}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <AdminField label="اسم المنتج" className="sm:col-span-2">
                          <input
                            type="text"
                            value={editingProd.name}
                            onChange={(e) => updateDraftFields({ name: e.target.value })}
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="القسم">
                          <select
                            value={editingProd.categoryId}
                            onChange={(e) => updateDraftFields({ categoryId: e.target.value })}
                            className={inputCls}
                          >
                            <option value="">بدون قسم</option>
                            {(cms.categories || []).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </AdminField>

                        <AdminField label="السعر الحالي">
                          <input
                            type="number"
                            min="0"
                            value={editingProd.price}
                            onChange={(e) =>
                              updateDraftFields({ price: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="السعر قبل الخصم">
                          <input
                            type="number"
                            min="0"
                            value={editingProd.originalPrice}
                            onChange={(e) =>
                              updateDraftFields({ originalPrice: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="نسبة الخصم %">
                          <input
                            type="number"
                            min="0"
                            max="95"
                            value={editingProd.discountPercent}
                            onChange={(e) =>
                              updateDraftFields({ discountPercent: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="كود الكوبون">
                          <input
                            type="text"
                            dir="ltr"
                            value={editingProd.couponCode}
                            onChange={(e) =>
                              updateDraftFields({ couponCode: e.target.value.toUpperCase() })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="السعر بالكوبون">
                          <input
                            type="number"
                            min="0"
                            value={editingProd.couponPrice}
                            onChange={(e) =>
                              updateDraftFields({ couponPrice: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="الكمية بالمخزون">
                          <input
                            type="number"
                            min="0"
                            value={editingProd.stock}
                            onChange={(e) =>
                              updateDraftFields({ stock: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="التقييم (من 5)">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            value={editingProd.rating}
                            onChange={(e) =>
                              updateDraftFields({ rating: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="عدد التقييمات">
                          <input
                            type="number"
                            min="0"
                            value={editingProd.reviewsCount}
                            onChange={(e) =>
                              updateDraftFields({ reviewsCount: Number(e.target.value) || 0 })
                            }
                            className={inputCls}
                          />
                        </AdminField>

                        <AdminField label="الوصف التفصيلي" className="sm:col-span-3">
                          <textarea
                            rows={3}
                            value={editingProd.description}
                            onChange={(e) => updateDraftFields({ description: e.target.value })}
                            className={inputCls}
                          />
                        </AdminField>
                      </div>

                      {/* Multi-Image Gallery Manager */}
                      <div className="space-y-3 border-t border-[#D4A017]/20 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-extrabold text-[#F0C14B]">
                              صور المنتج ({(editingProd.images || []).length})
                            </span>
                            <p className="text-[11px] text-[#CDB8A4]/80">
                              الصورة الأولى هي الصورة الرئيسية للمنتج، وتُحفظ الصور الموجودة مسبقاً عند إضافة صور جديدة من ألبومات هاتفك.
                            </p>
                          </div>
                          <label className="relative cursor-pointer inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3.5 py-2 text-xs shrink-0">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{isUploadingImages ? 'جاري الرفع...' : 'إضافة صور'}</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              disabled={isUploadingImages}
                              onChange={handleSelectGalleryImages}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {/* Pre-Upload Staging & Preview Tray */}
                        {stagedImages.length > 0 && (
                          <div className="rounded-2xl border border-[#FF2D78]/65 bg-[#1C1018] p-3.5 space-y-3 shadow-[0_0_24px_rgba(255,45,120,0.16)]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="space-y-0.5">
                                <span className="block text-xs font-extrabold text-[#FFF1B8]">
                                  معاينة الصور المختارة قبل الرفع ({stagedImages.length})
                                </span>
                                <span className="block text-[10px] text-[#CDB8A4]">
                                  راجع الاختيارات أو أضف من ألبوم آخر، ثم اضغط «رفع وحفظ الصور المختارة».
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <label className="relative cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[#F0C14B]/55 bg-[#07060A] px-2.5 py-1.5 text-[11px] font-bold text-[#F0C14B]">
                                  <ImagePlus className="h-3.5 w-3.5" />
                                  <span>ألبوم آخر</span>
                                  <input
                                    type="file"
                                    multiple
                                    accept="image/*"
                                    disabled={isUploadingImages}
                                    onChange={handleSelectGalleryImages}
                                    className="sr-only"
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={isUploadingImages}
                                  onClick={clearStagedImages}
                                  className="rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#FF1744] disabled:opacity-40"
                                >
                                  مسح
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                              {stagedImages.map((stg, stgIdx) => (
                                <div
                                  key={stg.id}
                                  className="relative rounded-xl border border-[#F0C14B]/45 bg-[#07060A] p-1 space-y-1"
                                >
                                  <div className="relative h-20 w-full overflow-hidden rounded-lg bg-[#140C12] flex items-center justify-center">
                                    <img
                                      src={stg.previewUrl}
                                      alt={stg.name || `معاينة ${stgIdx + 1}`}
                                      className="h-full w-full object-contain"
                                    />
                                    <button
                                      type="button"
                                      disabled={isUploadingImages}
                                      onClick={() => handleRemoveStagedImage(stg.id)}
                                      aria-label={`إزالة الصورة المختارة ${stgIdx + 1}`}
                                      className="absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#07060A]/90 border border-[#FF1744]/70 text-[#FF1744] hover:bg-[#FF1744] hover:text-white transition-colors disabled:opacity-40"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  <p className="truncate text-[9px] text-[#CDB8A4] px-0.5 text-center">
                                    {stg.name}
                                  </p>
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              disabled={isUploadingImages || productSaving}
                              onClick={handleUploadAndSaveStagedImages}
                              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl btn-gold-metallic px-4 text-xs font-extrabold disabled:opacity-60"
                            >
                              {isUploadingImages ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  <span>
                                    جاري رفع الصور ({uploadProgress.done} / {uploadProgress.total})...
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Upload className="h-4 w-4" />
                                  <span>رفع وحفظ الصور المختارة ({stagedImages.length})</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={newImgUrl}
                            onChange={(e) => setNewImgUrl(e.target.value)}
                            placeholder="أو أضف رابط صورة URL..."
                            className={inputCls}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newImgUrl.trim()) return;
                              updateDraftFields(
                                { images: [...(editingProd.images || []), newImgUrl.trim()] },
                                true
                              );
                              setNewImgUrl('');
                            }}
                            className="rounded-xl border border-[#F0C14B]/50 bg-[#07060A] px-4 text-xs font-bold text-[#F0C14B] shrink-0"
                          >
                            إضافة
                          </button>
                        </div>

                        {(editingProd.images || []).length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-[#D4A017]/35 bg-[#07060A]/60 px-4 py-5 text-center text-xs text-[#CDB8A4]">
                            لا توجد صور مضافة لهذا المنتج حالياً. اضغط «إضافة صور» لاختيار صورة أو عدة صور.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                            {(editingProd.images || []).map((url, imgIdx) => {
                              const isPrimary = imgIdx === 0;
                              return (
                                <div
                                  key={`${imgIdx}-${url.slice(-24)}-${url.length}`}
                                  className={`rounded-2xl border bg-[#07060A] p-2 space-y-2 transition-colors ${
                                    isPrimary
                                      ? 'border-[#F0C14B] shadow-[0_0_12px_rgba(240,193,75,0.22)]'
                                      : 'border-[#D4A017]/30'
                                  }`}
                                >
                                  <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-[#140C12]">
                                    <img
                                      src={url}
                                      alt={`صورة المنتج ${imgIdx + 1}`}
                                      className="h-full w-full object-contain p-0.5"
                                    />
                                    {isPrimary && (
                                      <span className="absolute top-1 right-1 inline-flex items-center gap-1 rounded-lg bg-[#F0C14B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#07060A]">
                                        <Star className="h-2.5 w-2.5 fill-[#07060A]" />
                                        <span>رئيسية</span>
                                      </span>
                                    )}
                                  </div>

                                  {!isPrimary && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraftFields(
                                          { images: promoteImageToPrimary(editingProd.images, imgIdx) },
                                          true
                                        )
                                      }
                                      className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-[#F0C14B]/45 bg-[#1C1018] px-2 py-1 text-[10px] font-bold text-[#F0C14B] hover:border-[#F0C14B]"
                                    >
                                      <Star className="h-3 w-3" />
                                      <span>تعيين كرئيسية</span>
                                    </button>
                                  )}

                                  <div className="flex items-center justify-between gap-1">
                                    <button
                                      type="button"
                                      aria-label="تحريك لليمين"
                                      disabled={imgIdx === 0}
                                      onClick={() =>
                                        updateDraftFields(
                                          {
                                            images: reorderListByIndex(
                                              editingProd.images,
                                              imgIdx,
                                              imgIdx - 1
                                            ),
                                          },
                                          true
                                        )
                                      }
                                      className="rounded-lg bg-[#1C1018] p-1.5 text-[#F0C14B] disabled:opacity-30"
                                    >
                                      <ArrowRight className="h-3 w-3" />
                                    </button>
                                    <span className="text-[10px] font-bold text-[#CDB8A4] tabular-nums">
                                      {imgIdx + 1}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="تحريك لليسار"
                                      disabled={imgIdx === editingProd.images.length - 1}
                                      onClick={() =>
                                        updateDraftFields(
                                          {
                                            images: reorderListByIndex(
                                              editingProd.images,
                                              imgIdx,
                                              imgIdx + 1
                                            ),
                                          },
                                          true
                                        )
                                      }
                                      className="rounded-lg bg-[#1C1018] p-1.5 text-[#F0C14B] disabled:opacity-30"
                                    >
                                      <ArrowLeft className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="حذف الصورة"
                                      onClick={() =>
                                        updateDraftFields(
                                          {
                                            images: editingProd.images.filter((_, i) => i !== imgIdx),
                                          },
                                          true
                                        )
                                      }
                                      className="rounded-lg bg-[#FF1744]/20 p-1.5 text-[#FF1744]"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Options Manager (Color / Size / etc.) */}
                      <div className="space-y-2 border-t border-[#D4A017]/20 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#F0C14B]">خيارات المنتج</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraftFields(
                                {
                                  options: [
                                    ...(editingProd.options || []),
                                    { name: 'مقاس', values: ['قياسي'] },
                                  ],
                                },
                                true
                              )
                            }
                            className="rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 py-1 text-[11px] font-bold text-[#F0C14B]"
                          >
                            + إضافة خيار
                          </button>
                        </div>

                        {(editingProd.options || []).map((opt, optIdx) => (
                          <div key={optIdx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={opt.name}
                              onChange={(e) => {
                                const next = editingProd.options.map((o, i) =>
                                  i === optIdx ? { ...o, name: e.target.value } : o
                                );
                                updateDraftFields({ options: next });
                              }}
                              placeholder="اسم الخيار"
                              className={`col-span-4 ${inputCls}`}
                            />
                            <input
                              type="text"
                              value={(opt.values || []).join(', ')}
                              onChange={(e) => {
                                const vals = e.target.value
                                  .split(/[،,]/)
                                  .map((v) => v.trim())
                                  .filter(Boolean);
                                const next = editingProd.options.map((o, i) =>
                                  i === optIdx ? { ...o, values: vals } : o
                                );
                                updateDraftFields({ options: next });
                              }}
                              placeholder="القيم مفصولة بفاصلة"
                              className={`col-span-7 ${inputCls}`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDraftFields(
                                  {
                                    options: editingProd.options.filter((_, i) => i !== optIdx),
                                  },
                                  true
                                )
                              }
                              className="col-span-1 flex justify-center text-[#FF1744]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
