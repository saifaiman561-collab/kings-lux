import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  LogIn,
  PackagePlus,
  Save,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../../data/defaultStoreData';
import {
  imageSourceToGeminiPayload,
  requestGeminiProductAnalysis,
} from '../../utils/productAiClient';
import { AdminField, inputCls } from './AdminShared';

export default function AdminPersistentAiAnalyzer({
  isOpen,
  onToggleOpen,
  onOpenProductInEditor,
}) {
  const {
    cms,
    adminSessionToken,
    isFirebaseAdmin,
    authBusy,
    signInAdminWithGoogle,
    createFirestoreProduct,
    updateFirestoreProduct,
    uploadProductImagesToCloud,
    productSaving,
  } = useStore();

  const [mode, setMode] = useState('new'); // 'new' | 'existing'
  const [pickedFiles, setPickedFiles] = useState([]); // { id, file, previewUrl, name }
  const [selectedProductId, setSelectedProductId] = useState('');

  const [analyzing, setAnalyzing] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [aiError, setAiError] = useState('');
  const [savingResult, setSavingResult] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');

  const [draft, setDraft] = useState(null); // { name, description, categoryId, detectedCategoryName, price, stock }

  const abortRef = useRef(false);
  const objectUrlsRef = useRef(new Set());
  const pickedFilesRef = useRef([]);
  pickedFilesRef.current = pickedFiles;

  const categories = useMemo(
    () => (cms.categories || []).map((c) => ({ id: c.id, name: c.name })),
    [cms.categories]
  );

  const products = useMemo(() => cms.products || [], [cms.products]);

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    } else if (
      selectedProductId &&
      products.length > 0 &&
      !products.some((p) => p.id === selectedProductId)
    ) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      abortRef.current = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const clearPickedFiles = useCallback(() => {
    for (const item of pickedFilesRef.current) {
      if (item?.previewUrl && objectUrlsRef.current.has(item.previewUrl)) {
        URL.revokeObjectURL(item.previewUrl);
        objectUrlsRef.current.delete(item.previewUrl);
      }
    }
    setPickedFiles([]);
  }, []);

  const handlePickFiles = (e) => {
    const files = Array.from(e.target.files || []).filter(
      (f) =>
        f &&
        ((typeof f.type === 'string' && f.type.startsWith('image/')) ||
          /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name || ''))
    );
    e.target.value = '';
    if (files.length === 0) return;

    setMode('new');
    if (!isOpen) onToggleOpen(true);
    setAiError('');
    setSaveFeedback('');

    const mapped = files.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      return {
        id: `ai-file-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl,
        name: file.name || `صورة ${idx + 1}`,
      };
    });

    setPickedFiles((prev) => [...prev, ...mapped]);
  };

  const removePickedFile = (id) => {
    const target = pickedFilesRef.current.find((f) => f.id === id);
    if (target?.previewUrl && objectUrlsRef.current.has(target.previewUrl)) {
      URL.revokeObjectURL(target.previewUrl);
      objectUrlsRef.current.delete(target.previewUrl);
    }
    setPickedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleRunAnalysis = async () => {
    setAiError('');
    setSaveFeedback('');

    const sources = [];
    let existingProduct = null;

    if (mode === 'new') {
      for (const item of pickedFilesRef.current.slice(0, 4)) {
        if (item?.file) sources.push(item.file);
      }
      if (sources.length === 0) {
        setAiError('اختر صورة واحدة على الأقل للمنتج ليتم تحليله وتحديد قسمه.');
        return;
      }
    } else {
      existingProduct = products.find((p) => p.id === selectedProductId);
      if (!existingProduct) {
        setAiError('اختر منتجاً حالياً من القائمة لتحليله وتحديد قسمه.');
        return;
      }
      for (const url of (existingProduct.images || []).slice(0, 4)) {
        if (url) sources.push(url);
      }
      if (sources.length === 0) {
        setAiError('هذا المنتج لا يحتوي على صور حالياً. أضف صورة أولاً ثم أعد التحليل.');
        return;
      }
    }

    abortRef.current = false;
    setAnalyzing(true);
    setCooldownSec(0);

    try {
      const settled = await Promise.allSettled(
        sources.map((src) => imageSourceToGeminiPayload(src, 512, 0.74))
      );
      const validPayloads = settled
        .filter((r) => r.status === 'fulfilled' && r.value?.data)
        .map((r) => r.value);

      if (validPayloads.length === 0) {
        throw new Error(
          'تعذر تجهيز صور المنتج للتحليل (تأكد من صيغة الصورة أو اختر صورة من جهازك مباشرة).'
        );
      }

      const suggestion = await requestGeminiProductAnalysis({
        images: validPayloads,
        categories,
        adminToken: adminSessionToken,
        onCooldownTick: (sec) => setCooldownSec(sec),
        shouldAbort: () => abortRef.current,
      });

      const matchedCat = categories.find((c) => c.id === suggestion.categoryId);

      setDraft({
        name: suggestion.name,
        description: suggestion.description,
        categoryId: suggestion.categoryId || categories[0]?.id || '',
        detectedCategoryName: matchedCat?.name || suggestion.categoryId || 'بدون قسم',
        price: existingProduct ? String(existingProduct.price ?? 1500) : '1500',
        stock: existingProduct ? String(existingProduct.stock ?? 10) : '10',
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'تعذر تحليل المنتج بالذكاء الاصطناعي. حاول مرة أخرى.'
      );
    } finally {
      setAnalyzing(false);
      setCooldownSec(0);
    }
  };

  const handleSaveResult = async () => {
    if (!draft) return;
    setAiError('');
    setSaveFeedback('');

    if (!isFirebaseAdmin) {
      setAiError('يرجى ربط حساب الإدارة (Google) أولاً لحفظ المنتج في قاعدة البيانات.');
      return;
    }

    const cleanName = (draft.name || '').trim();
    if (!cleanName) {
      setAiError('يرجى كتابة اسم المنتج قبل الحفظ.');
      return;
    }

    setSavingResult(true);
    try {
      if (mode === 'existing') {
        const target = products.find((p) => p.id === selectedProductId);
        if (!target) {
          throw new Error('لم يتم العثور على المنتج المحدد.');
        }
        await updateFirestoreProduct(target.id, {
          name: cleanName,
          description: (draft.description || '').trim(),
          categoryId: draft.categoryId || target.categoryId || '',
        });
        setSaveFeedback(`تم تحديث المنتج «${cleanName}» وتحديد قسمه وحفظه في قاعدة البيانات.`);
        onOpenProductInEditor?.(target.id);
        return;
      }

      // Create new product from picked images + AI result
      const productId = `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const files = pickedFilesRef.current.map((f) => f.file).filter(Boolean);
      let imageUrls = [BRAND_IDENTITY_IMAGE];

      if (files.length > 0) {
        const uploadRes = await uploadProductImagesToCloud(productId, files);
        if (uploadRes.uploaded.length === 0) {
          throw new Error('تعذر رفع صور المنتج إلى التخزين السحابي. حاول مرة أخرى.');
        }
        imageUrls = uploadRes.uploaded;
      }

      const numPrice = Math.max(0, Number(draft.price) || 1500);
      const numStock = Math.max(0, Math.round(Number(draft.stock) || 10));
      const originalPrice = Math.round(numPrice * 1.25);

      await createFirestoreProduct({
        id: productId,
        name: cleanName,
        description: (draft.description || '').trim(),
        categoryId: draft.categoryId || categories[0]?.id || '',
        images: imageUrls,
        price: numPrice,
        originalPrice,
        discountPercent: 20,
        couponCode: 'KING10',
        couponPrice: Math.round(numPrice * 0.9),
        stock: numStock,
        visible: true,
      });

      clearPickedFiles();
      setDraft(null);
      setSaveFeedback(`تم إنشاء وحفظ المنتج «${cleanName}» وتعيين قسمه بنجاح.`);
      onOpenProductInEditor?.(productId);
    } catch (err) {
      setAiError(
        err instanceof Error && err.message !== 'ADMIN_AUTH_REQUIRED'
          ? err.message
          : 'تعذر حفظ بيانات المنتج في قاعدة البيانات.'
      );
    } finally {
      setSavingResult(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#F0C14B]/45 bg-gradient-to-l from-[#1C1018]/95 via-[#120A10]/95 to-[#07060A]/95 p-2.5 sm:p-3 space-y-2.5">
      {/* Persistent Top Strip Always Visible Across All Admin Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FF2D78]/20 border border-[#FF4FA3]/50 text-[#FF4FA3]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#FFF1B8] truncate">
              تحليل المنتجات وتحديد القسم بالذكاء الاصطناعي
            </p>
            <p className="text-[10px] text-[#CDB8A4] truncate">
              أداة ثابتة: حلل صورة منتج لتوليد الاسم والوصف وتحديد القسم تلقائياً من أي قسم باللوحة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <label className="relative cursor-pointer inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#F0C14B]/55 bg-[#07060A] px-3 text-[11px] font-bold text-[#F0C14B] hover:border-[#F0C14B]">
            <ImagePlus className="h-3.5 w-3.5" />
            <span>اختيار صور للتحليل</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={analyzing || savingResult}
              onChange={handlePickFiles}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => onToggleOpen(!isOpen)}
            aria-expanded={isOpen}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-extrabold transition-all ${
              isOpen
                ? 'bg-[#FF2D78] text-[#FFF6E8] shadow-[0_0_12px_rgba(255,45,120,0.45)]'
                : 'btn-gold-metallic'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isOpen ? 'إخفاء الأداة' : 'فتح المحلل الثابت'}</span>
            {isOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Persistent AI Analysis Workspace */}
      {isOpen && (
        <div className="border-t border-[#D4A017]/25 pt-3 space-y-3">
          {/* Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[#D4A017]/30 bg-[#07060A] p-0.5 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('new');
                  setAiError('');
                  setSaveFeedback('');
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  mode === 'new'
                    ? 'bg-[#F0C14B] text-[#07060A]'
                    : 'text-[#CDB8A4] hover:text-[#FFF6E8]'
                }`}
              >
                تحليل صور لإضافة منتج جديد
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('existing');
                  setAiError('');
                  setSaveFeedback('');
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  mode === 'existing'
                    ? 'bg-[#F0C14B] text-[#07060A]'
                    : 'text-[#CDB8A4] hover:text-[#FFF6E8]'
                }`}
              >
                تحليل وتحديد قسم منتج حالي
              </button>
            </div>

            <button
              type="button"
              disabled={analyzing || savingResult}
              onClick={handleRunAnalysis}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl btn-gold-metallic px-4 text-xs font-extrabold disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {cooldownSec > 0
                      ? `انتظار الحصة (${cooldownSec}ث)...`
                      : 'جاري تحليل المنتج وتحديد القسم...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>بدء التحليل وتحديد القسم</span>
                </>
              )}
            </button>
          </div>

          {mode === 'new' ? (
            <div className="space-y-2">
              {pickedFiles.length === 0 ? (
                <label className="cursor-pointer flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#F0C14B]/45 bg-[#07060A]/65 px-4 py-4 text-center hover:border-[#F0C14B]">
                  <ImagePlus className="h-5 w-5 text-[#F0C14B] mb-1" />
                  <span className="text-xs font-bold text-[#FFF1B8]">
                    اضغط لاختيار صورة أو أكثر للمنتج الجديد
                  </span>
                  <span className="text-[10px] text-[#CDB8A4] mt-0.5">
                    يحلل الذكاء الاصطناعي الصورة ويحدد الاسم والوصف والقسم تلقائياً
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={analyzing || savingResult}
                    onChange={handlePickFiles}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {pickedFiles.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative h-16 w-16 rounded-xl border border-[#F0C14B]/50 bg-[#07060A] overflow-hidden shrink-0"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.name || `صورة ${idx + 1}`}
                        className="h-full w-full object-contain p-0.5"
                      />
                      <button
                        type="button"
                        disabled={analyzing || savingResult}
                        onClick={() => removePickedFile(item.id)}
                        aria-label={`إزالة الصورة ${idx + 1}`}
                        className="absolute top-0.5 left-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#07060A]/90 border border-[#FF1744]/70 text-[#FF1744]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <label className="cursor-pointer flex h-16 px-3 items-center justify-center rounded-xl border border-dashed border-[#D4A017]/50 bg-[#07060A] text-[11px] font-bold text-[#F0C14B]">
                    + صور أخرى
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={analyzing || savingResult}
                      onChange={handlePickFiles}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <AdminField label="اختر المنتج المراد تحليله وتصنيفه">
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setDraft(null);
                    setAiError('');
                    setSaveFeedback('');
                  }}
                  className={inputCls}
                >
                  {products.length === 0 ? (
                    <option value="">لا توجد منتجات مسجلة حالياً</option>
                  ) : (
                    products.map((p) => {
                      const catName =
                        categories.find((c) => c.id === p.categoryId)?.name || 'بدون قسم';
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} — ({catName})
                        </option>
                      );
                    })
                  )}
                </select>
              </AdminField>

              {selectedProductId && (
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => onOpenProductInEditor?.(selectedProductId)}
                    className="w-full min-h-[42px] rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 text-xs font-bold text-[#F0C14B] hover:border-[#F0C14B]"
                  >
                    فتح تعديل هذا المنتج في القائمة
                  </button>
                </div>
              )}
            </div>
          )}

          {aiError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FF1744]/55 bg-[#FF1744]/10 px-3 py-2 text-[11px] font-bold text-[#FF8A9E]">
              <span>{aiError}</span>
              {!isFirebaseAdmin && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={signInAdminWithGoogle}
                  className="inline-flex items-center gap-1 rounded-lg btn-gold-metallic px-2.5 py-1 text-[10px]"
                >
                  <LogIn className="h-3 w-3" />
                  <span>ربط Google</span>
                </button>
              )}
            </div>
          )}

          {saveFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-[#F0C14B]/55 bg-[#F0C14B]/10 px-3 py-2 text-[11px] font-bold text-[#FFF1B8]">
              <CheckCircle2 className="h-4 w-4 text-[#F0C14B] shrink-0" />
              <span>{saveFeedback}</span>
            </div>
          )}

          {/* AI Result Review & Save */}
          {draft && (
            <div className="rounded-2xl border border-[#F0C14B]/55 bg-[#07060A]/90 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF4FA3]/55 bg-[#FF2D78]/15 px-3 py-1 text-[11px] font-extrabold text-[#FFF1B8]">
                  <Tag className="h-3.5 w-3.5 text-[#FF4FA3]" />
                  <span>القسم المحدد تلقائياً: {draft.detectedCategoryName}</span>
                </div>

                <button
                  type="button"
                  disabled={savingResult || productSaving}
                  onClick={handleSaveResult}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl btn-gold-metallic px-4 text-xs font-extrabold disabled:opacity-60"
                >
                  {savingResult || productSaving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>جاري الحفظ...</span>
                    </>
                  ) : mode === 'existing' ? (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>حفظ التحديث وتحديد القسم</span>
                    </>
                  ) : (
                    <>
                      <PackagePlus className="h-3.5 w-3.5" />
                      <span>إنشاء وحفظ المنتج في المتجر</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <AdminField label="اسم المنتج المقترح" className="sm:col-span-2">
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                    className={inputCls}
                  />
                </AdminField>

                <AdminField label="القسم المحدد للمنتج" className="sm:col-span-2">
                  <select
                    value={draft.categoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const catName =
                        categories.find((c) => c.id === nextId)?.name || 'بدون قسم';
                      setDraft((prev) => ({
                        ...prev,
                        categoryId: nextId,
                        detectedCategoryName: catName,
                      }));
                    }}
                    className={inputCls}
                  >
                    <option value="">بدون قسم</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </AdminField>

                <AdminField
                  label="الوصف التفصيلي المقترح"
                  className={mode === 'new' ? 'sm:col-span-2' : 'sm:col-span-4'}
                >
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, description: e.target.value }))
                    }
                    className={inputCls}
                  />
                </AdminField>

                {mode === 'new' && (
                  <>
                    <AdminField label="السعر الحالي">
                      <input
                        type="number"
                        min="0"
                        value={draft.price}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, price: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </AdminField>
                    <AdminField label="المخزون">
                      <input
                        type="number"
                        min="0"
                        value={draft.stock}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, stock: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </AdminField>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
