import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FolderArchive,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { APP_VERSION, BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import { deleteCmsEntry } from '../utils/cmsLogic';
import {
  AdminBottomNavTab,
  AdminGeneralTab,
  AdminHeaderIconsTab,
} from '../components/admin/AdminGeneralAndNav';
import {
  AdminBannersTab,
  AdminCategoriesTab,
  AdminHomeBlocksTab,
} from '../components/admin/AdminStorefrontTabs';
import AdminProductsTab from '../components/admin/AdminProductsTab';
import AdminPersistentAiAnalyzer from '../components/admin/AdminPersistentAiAnalyzer';
import AdminBulkImportTab from '../components/admin/AdminBulkImportTab';
import AdminOrdersTab from '../components/admin/AdminOrdersTab';
import {
  AdminGiftModalTab,
  AdminPagesAndAccountTab,
  AdminTextsTab,
} from '../components/admin/AdminContentAndGiftTabs';

const ADMIN_TABS = [
  { key: 'general', label: 'إعدادات عامة' },
  { key: 'orders', label: 'الطلبات والدفع' },
  { key: 'bottom_nav', label: 'الشريط السفلي' },
  { key: 'header_icons', label: 'أيقونات الهيدر' },
  { key: 'banners', label: 'البانرات' },
  { key: 'categories', label: 'الأقسام' },
  { key: 'home_blocks', label: 'بلوكات الرئيسية' },
  { key: 'products', label: 'المنتجات والكروت' },
  { key: 'bulk_import', label: 'استيراد المنتجات بالجملة' },
  { key: 'pages_account', label: 'الصفحات وحسابي' },
  { key: 'gift_modal', label: 'نافذة الهدايا' },
  { key: 'texts', label: 'نصوص الواجهة' },
];

const DELETE_TITLES = {
  product: 'تأكيد حذف المنتج',
  banner: 'تأكيد حذف البانر',
  staticPage: 'تأكيد حذف الصفحة الثابتة',
  staticPageContent: 'تأكيد مسح محتوى الصفحة',
  order: 'تأكيد حذف الطلب',
};

export default function AdminPanel() {
  const {
    cms,
    updateCms,
    cmsDirty,
    cmsSaving,
    saveCmsChanges,
    orders,
    deleteOrder,
    deleteFirestoreProduct,
    adminUnlocked,
    unlockAdmin,
    unlockAdminWithGoogle,
    lockAdmin,
    getAdminAuthHeaders,
    dbSyncStatus,
    refreshDbReleaseStatus,
    firebaseUser,
    isFirebaseAdmin,
    authBusy,
    authMessage,
    signInAdminWithGoogle,
    signOutAdminGoogle,
    exportCmsJson,
    importCmsJson,
    resetCmsDefaults,
  } = useStore();

  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [downloadingRelease, setDownloadingRelease] = useState(false);
  const [authError, setAuthError] = useState('');
  const activeStoreVersion = cms?.general?.version || dbSyncStatus?.remoteVersion || APP_VERSION;
  const [activeTab, setActiveTab] = useState('products');
  const [importFeedback, setImportFeedback] = useState('');
  const [saveBanner, setSaveBanner] = useState(null);
  const [saveConfirmed, setSaveConfirmed] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [aiWorkspaceOpen, setAiWorkspaceOpen] = useState(false);
  const [focusProductId, setFocusProductId] = useState(null);
  const beforeSaveHookRef = useRef(null);
  const saveConfirmedTimerRef = useRef(null);

  const registerBeforeSave = useCallback((fn) => {
    beforeSaveHookRef.current = fn;
    return () => {
      if (beforeSaveHookRef.current === fn) {
        beforeSaveHookRef.current = null;
      }
    };
  }, []);

  // Refresh registered DB release status once when admin unlocks panel (instead of on locked gate or customer views)
  useEffect(() => {
    if (!adminUnlocked) return;
    void refreshDbReleaseStatus?.();
  }, [adminUnlocked, refreshDbReleaseStatus]);

  // Lock Admin Panel automatically whenever the user exits the admin route/page
  useEffect(() => {
    return () => {
      if (saveConfirmedTimerRef.current) {
        window.clearTimeout(saveConfirmedTimerRef.current);
      }
      lockAdmin();
    };
  }, [lockAdmin]);

  useEffect(() => {
    if (!pendingDelete) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPendingDelete(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDelete]);

  const handleSaveAllChanges = async () => {
    setImportFeedback('');
    setSaveConfirmed(false);
    if (saveConfirmedTimerRef.current) {
      window.clearTimeout(saveConfirmedTimerRef.current);
      saveConfirmedTimerRef.current = null;
    }

    setSaveBanner({
      status: 'saving',
      title: 'جاري حفظ التغييرات ومزامنتها...',
      detail: 'يتم الآن تحديث الإعدادات في قاعدة البيانات الدائمة لتظهر فوراً على جميع الأجهزة وفي التطبيق الرئيسي.',
    });

    try {
      let productFlushed = true;
      if (typeof beforeSaveHookRef.current === 'function') {
        productFlushed = await beforeSaveHookRef.current();
      }
      const result = await saveCmsChanges();

      if (!result?.ok) {
        setSaveBanner({
          status: 'error',
          title: 'تعذر حفظ التغييرات',
          detail: result?.error || 'حدث خطأ أثناء الحفظ. تأكد من اتصالك بالإنترنت وحاول مجدداً.',
        });
        return;
      }

      if (!productFlushed) {
        setSaveBanner({
          status: 'saved_local',
          title: 'تم حفظ الإعدادات العامة، وتبقت تعديلات المنتج',
          detail: 'يرجى ربط حساب الإدارة (Google) أعلاه ليتم حفظ ومزامنة تعديلات المنتج في قاعدة البيانات.',
        });
        return;
      }

      setSaveConfirmed(true);
      saveConfirmedTimerRef.current = window.setTimeout(() => {
        setSaveConfirmed(false);
        saveConfirmedTimerRef.current = null;
      }, 4500);

      const savedVer = result?.version || activeStoreVersion;
      if (result.cloudSynced) {
        setSaveBanner({
          status: 'saved_cloud',
          title: `تم حفظ التغييرات في القاعدة — النسخة الجديدة v${savedVer}`,
          detail: `تم رفع رقم الإصدار تلقائياً إلى v${savedVer} ومزامنته فورياً ليظهر على المتجر والتطبيق في كل الأجهزة.`,
        });
      } else {
        setSaveBanner({
          status: 'saved_local',
          title: `تم تجهيز النسخة v${savedVer} وحفظها محلياً فقط`,
          detail: 'لرفع التغييرات والنسخة الجديدة إلى قاعدة البيانات فوراً، سجّل الدخول بحساب الإدارة المعتمد (Google) ثم اضغط «حفظ التغييرات».',
        });
      }
    } catch {
      setSaveBanner({
        status: 'error',
        title: 'تعذر إكمال عملية الحفظ',
        detail: 'حدث خطأ غير متوقع أثناء المزامنة. حاول الضغط على «حفظ التغييرات» مرة أخرى.',
      });
    }
  };

  const handleRequestDelete = (target) => {
    if (!target?.type || !target?.id) return;
    setPendingDelete(target);
  };

  const handleCancelDelete = () => {
    setPendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const entityLabel = pendingDelete.label || pendingDelete.id;
    try {
      if (pendingDelete.type === 'order') {
        deleteOrder(pendingDelete.id);
      } else if (pendingDelete.type === 'product') {
        await deleteFirestoreProduct(pendingDelete.id);
      } else {
        updateCms((prev) => deleteCmsEntry(prev, pendingDelete));
      }
      const feedbackMap = {
        product: `تم حذف المنتج "${entityLabel}" من قاعدة البيانات نهائياً.`,
        banner: `تم حذف البانر "${entityLabel}".`,
        staticPage: `تم حذف الصفحة "${entityLabel}".`,
        staticPageContent: `تم مسح محتوى الصفحة "${entityLabel}".`,
        order: `تم حذف الطلب "${entityLabel}".`,
      };
      setImportFeedback(feedbackMap[pendingDelete.type] || 'تم الحذف بنجاح.');
      setPendingDelete(null);
    } catch (err) {
      const msg =
        err instanceof Error && err.message === 'ADMIN_AUTH_REQUIRED'
          ? 'يرجى تسجيل الدخول بحساب الإدارة (Google) أولاً لتنفيذ الحذف من قاعدة البيانات.'
          : 'تعذر حذف العنصر من قاعدة البيانات. حاول مرة أخرى.';
      setImportFeedback(msg);
      setPendingDelete(null);
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (unlocking) return;
    setUnlocking(true);
    setAuthError('');
    try {
      const res = await unlockAdmin(passcode);
      if (res?.ok) {
        setAuthError('');
        setPasscode('');
      } else {
        setAuthError(res?.error || 'كلمة المرور غير صحيحة');
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleGoogleUnlock = async () => {
    if (unlocking || authBusy) return;
    setAuthError('');
    const res = await unlockAdminWithGoogle();
    if (!res?.ok) {
      setAuthError(res?.error || 'تعذر تسجيل الدخول بحساب Google.');
    }
  };

  const handleDownloadFullRelease = async () => {
    if (downloadingRelease) return;
    setDownloadingRelease(true);
    setImportFeedback('');
    try {
      const res = await fetch('/api/admin/export-project', {
        method: 'GET',
        credentials: 'include',
        headers: getAdminAuthHeaders(),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setImportFeedback(json?.error || 'تعذر تنزيل حزمة النشر. أعد فتح الجلسة ثم حاول مجدداً.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kings-lux-store-v${APP_VERSION}-release.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setImportFeedback(`تم تجهيز وتنزيل حزمة التثبيت والنشر الكاملة (الإصدار v${APP_VERSION}).`);
    } catch {
      setImportFeedback('تعذر الاتصال بالخادم لتنزيل حزمة النشر.');
    } finally {
      setDownloadingRelease(false);
    }
  };

  const handleManualDbSync = async () => {
    setImportFeedback('');
    if (typeof beforeSaveHookRef.current === 'function') {
      await beforeSaveHookRef.current();
    }
    const cmsRes = await saveCmsChanges();
    if (!cmsRes?.ok) {
      setImportFeedback(cmsRes?.error || 'تعذر حفظ إعدادات المتجر في قاعدة البيانات.');
      return;
    }
    if (!cmsRes.cloudSynced) {
      setImportFeedback('يرجى ربط حساب الإدارة (Google) أولاً لتأكيد الحفظ في قاعدة البيانات.');
      return;
    }
    const confirmedVer = cmsRes.version || activeStoreVersion;
    setImportFeedback(`تم حفظ كامل المتجر وتثبيت الإصدار (v${confirmedVer}) والأمان في قاعدة البيانات.`);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importCmsJson(text);
      setImportFeedback('تم استيراد بيانات المتجر وتطبيقها فوراً.');
    } catch {
      setImportFeedback('تعذر قراءة ملف JSON. تأكد من صحة التنسيق.');
    }
    e.target.value = '';
  };

  if (!adminUnlocked) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm rounded-3xl card-kings p-6 space-y-5 text-center">
          <div className="mx-auto h-16 w-16 rounded-2xl border-2 border-[#F0C14B] overflow-hidden shadow-[0_0_20px_rgba(240,193,75,0.3)]">
            <img
              src={cms.general.logoUrl || BRAND_IDENTITY_IMAGE}
              alt={cms.general.storeName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-gold-metallic">
              لوحة تحكم {cms.general.storeName}
            </h1>
            <p className="text-xs text-[#CDB8A4]">
              سجّل الدخول بكلمة المرور أو بحساب Google الإداري المعتمد
            </p>
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <span
                dir="ltr"
                className="inline-block rounded-xl border border-[#F0C14B]/45 bg-[#07060A] px-3 py-0.5 font-mono text-[11px] font-extrabold text-[#F0C14B]"
              >
                v{APP_VERSION}
              </span>
              {activeStoreVersion !== APP_VERSION && (
                <span
                  dir="ltr"
                  className="inline-block rounded-xl border border-[#D4A017]/30 bg-[#07060A] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#CDB8A4]"
                >
                  DB: v{activeStoreVersion}
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={passcode}
              disabled={unlocking || authBusy}
              onChange={(e) => {
                setPasscode(e.target.value);
                if (authError) setAuthError('');
              }}
              placeholder="أدخل كلمة المرور"
              autoFocus
              className="w-full rounded-2xl border border-[#D4A017]/40 bg-[#07060A] px-4 py-3 text-center text-sm font-mono text-[#FFF6E8] focus:border-[#F0C14B] focus:outline-none disabled:opacity-60"
            />

            {(authError || authMessage) && (
              <p className="text-xs font-bold text-[#FF1744] leading-relaxed">
                {authError || authMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={unlocking || authBusy}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl btn-gold-metallic text-sm disabled:opacity-65"
            >
              {unlocking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>{unlocking ? 'جاري التحقق الآمن...' : 'دخول لوحة التحكم'}</span>
            </button>
          </form>

          <div className="relative flex items-center justify-center py-0.5">
            <div className="h-px w-full bg-[#D4A017]/20" />
            <span className="shrink-0 bg-[#140C12] px-2.5 text-[10px] font-bold text-[#CDB8A4]">
              أو بحساب الإدارة المعتمد
            </span>
            <div className="h-px w-full bg-[#D4A017]/20" />
          </div>

          <button
            type="button"
            disabled={unlocking || authBusy}
            onClick={handleGoogleUnlock}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#F0C14B]/55 bg-[#07060A] px-4 text-xs font-extrabold text-[#FFF1B8] hover:border-[#F0C14B] hover:bg-[#1C1018] disabled:opacity-60 transition-colors"
          >
            {authBusy ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#F0C14B]" />
            ) : (
              <LogIn className="h-4 w-4 text-[#F0C14B]" />
            )}
            <span>{authBusy ? 'جاري التحقق عبر Google...' : 'تسجيل الدخول بحساب Google'}</span>
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2F7BFF] hover:text-[#F0C14B]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة للمتجر</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-3 pb-16 space-y-4">
      {/* Top Sticky Admin Action Bar */}
      <header className="sticky top-2 z-30 overflow-hidden rounded-3xl card-kings p-3 sm:p-4 space-y-3">
        {(cmsSaving || saveBanner?.status === 'saving') && (
          <div
            aria-label="جاري الحفظ"
            className="h-1 w-full overflow-hidden rounded-full bg-[#07060A]"
          >
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#8A6410] via-[#FFF1B8] to-[#F0C14B]" />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src={cms.general.logoUrl || BRAND_IDENTITY_IMAGE}
              alt={cms.general.storeName}
              className="h-9 w-9 rounded-xl border border-[#F0C14B]/60 object-cover"
            />
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-gold-metallic">
                لوحة التحكم المباشرة — {cms.general.storeName}
              </h1>
              <p className="text-[10px] text-[#CDB8A4]">
                كل تعديل يُحفظ في قاعدة البيانات الدائمة ويظهر تلقائياً عند كل المستخدمين
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cmsSaving || saveBanner?.status === 'saving'}
              onClick={handleSaveAllChanges}
              aria-busy={cmsSaving || saveBanner?.status === 'saving'}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition-all disabled:cursor-wait ${
                cmsSaving || saveBanner?.status === 'saving'
                  ? 'border border-[#F0C14B] bg-[#F0C14B]/20 text-[#FFF1B8] shadow-[0_0_20px_rgba(240,193,75,0.45)] animate-pulse'
                  : saveConfirmed
                    ? 'border border-[#F0C14B] bg-gradient-to-r from-[#FFF1B8] via-[#F0C14B] to-[#D4A017] text-[#07060A] shadow-[0_0_24px_rgba(240,193,75,0.65)] scale-[1.02]'
                    : cmsDirty
                      ? 'btn-gold-metallic shadow-[0_0_18px_rgba(240,193,75,0.45)]'
                      : 'border border-[#F0C14B]/65 bg-[#1C1018] text-[#FFF1B8] hover:border-[#F0C14B]'
              }`}
            >
              {cmsSaving || saveBanner?.status === 'saving' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F0C14B]" />
              ) : saveConfirmed ? (
                <CheckCircle2 className="h-4 w-4 text-[#07060A]" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {cmsSaving || saveBanner?.status === 'saving'
                  ? 'جاري الحفظ والمزامنة...'
                  : saveConfirmed
                    ? 'تم الحفظ بنجاح'
                    : 'حفظ التغييرات'}
              </span>
            </button>

            <Link
              to="/"
              onClick={lockAdmin}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3.5 text-xs font-bold text-[#FFF6E8] hover:border-[#F0C14B]"
            >
              <ArrowRight className="h-3.5 w-3.5 text-[#F0C14B]" />
              <span>العودة للمتجر</span>
            </Link>

            <button
              type="button"
              disabled={downloadingRelease}
              onClick={handleDownloadFullRelease}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#F0C14B]/55 bg-[#F0C14B]/15 px-3 text-xs font-bold text-[#FFF1B8] hover:border-[#F0C14B] disabled:opacity-60"
            >
              {downloadingRelease ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F0C14B]" />
              ) : (
                <FolderArchive className="h-3.5 w-3.5 text-[#F0C14B]" />
              )}
              <span>{downloadingRelease ? 'جاري التجهيز...' : `حزمة النشر والتثبيت v${APP_VERSION}`}</span>
            </button>

            <a
              href="/kings-lux-android-app.zip"
              download={`kings-lux-android-app-v${APP_VERSION}.zip`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#FF2D78]/55 bg-[#FF2D78]/15 px-3 text-xs font-bold text-[#FFF1B8] hover:border-[#FF2D78]"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#FF4FA3]" />
              <span>ملف تطبيق الأندرويد</span>
            </a>

            <button
              type="button"
              onClick={exportCmsJson}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 text-xs font-bold text-[#F0C14B]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير JSON</span>
            </button>

            <label className="cursor-pointer inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 text-xs font-bold text-[#FFF6E8]">
              <Upload className="h-3.5 w-3.5 text-[#2F7BFF]" />
              <span>استيراد JSON</span>
              <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
            </label>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#FF1744]/45 bg-[#FF1744]/10 px-3 text-xs font-bold text-[#FF1744]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>استرجاع الافتراضي</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#FF1744] bg-[#07060A] px-2.5 py-1">
                <button
                  type="button"
                  onClick={() => {
                    resetCmsDefaults();
                    setConfirmReset(false);
                    setImportFeedback('تم استرجاع الإعدادات الافتراضية.');
                  }}
                  className="text-[11px] font-extrabold text-[#FF1744]"
                >
                  تأكيد
                </button>
                <span className="text-[#CDB8A4]/40">|</span>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-[11px] font-bold text-[#CDB8A4]"
                >
                  إلغاء
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={lockAdmin}
              aria-label="قفل"
              className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-[#D4A017]/30 bg-[#07060A] px-2.5 text-[#CDB8A4] hover:text-[#FF1744]"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Live Cloud Database Auth Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs ${
            isFirebaseAdmin
              ? 'border-[#F0C14B]/45 bg-[#07060A]/80 text-[#FFF1B8]'
              : 'border-[#FF2D78]/60 bg-[#FF2D78]/10 text-[#FFF6E8]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isFirebaseAdmin ? 'bg-[#F0C14B]' : 'bg-[#FF1744]'
              }`}
            />
            {isFirebaseAdmin ? (
              <span className="font-bold truncate">
                متصل بقاعدة البيانات الدائمة ({firebaseUser?.email})
              </span>
            ) : (
              <span className="font-bold">
                مطلوب ربط حساب الإدارة (Google) لحفظ المنتجات وتعديلاتك في قاعدة البيانات
              </span>
            )}
          </div>

          {isFirebaseAdmin ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={dbSyncStatus?.syncing || cmsSaving}
                onClick={handleManualDbSync}
                className="inline-flex items-center gap-1 rounded-xl border border-[#F0C14B]/40 bg-[#140C12] px-2.5 py-1 text-[11px] font-bold text-[#F0C14B] hover:border-[#F0C14B] disabled:opacity-60"
              >
                {dbSyncStatus?.syncing || cmsSaving ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                <span>تحديث ورفع النسخة في القاعدة</span>
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={signOutAdminGoogle}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D4A017]/35 bg-[#140C12] px-2.5 py-1 text-[11px] font-bold text-[#CDB8A4] hover:text-[#FF1744]"
              >
                <LogOut className="h-3 w-3" />
                <span>فصل الحساب</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={signInAdminWithGoogle}
              className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-[11px] shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{authBusy ? 'جاري الربط...' : 'ربط حساب الإدارة (Google)'}</span>
            </button>
          )}
        </div>

        {/* Live Version Registration & Database Security Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4A017]/25 bg-[#07060A]/75 px-3 py-2 text-[11px] text-[#CDB8A4]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[#FFF1B8] font-bold">
              <Database className="h-3.5 w-3.5 text-[#F0C14B]" />
              <span>
                الإصدار المسجل:{' '}
                <strong dir="ltr" className="text-[#F0C14B]">
                  {dbSyncStatus?.remoteVersion
                    ? `v${activeStoreVersion} (مؤكد في القاعدة)`
                    : `v${activeStoreVersion} (بانتظار الحفظ)`}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#FFF6E8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F0C14B]" />
              <span>
                حماية لوحة الأدمن:{' '}
                {dbSyncStatus?.securityDocSynced
                  ? 'مؤمّنة في القاعدة والخادم'
                  : 'جلسة الخادم نشطة (اربط Google لتوثيق القاعدة)'}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dbSyncStatus?.quotaExceeded && (
              <>
                <a
                  href="https://console.firebase.google.com/project/majestic-kit-l01dl/firestore/databases/ai-studio-kingsluxstore-0384467f-9cc5-414b-8202-c764960d967d/data?openUpgradeDialog=true"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FF2D78]/60 bg-[#FF2D78]/15 px-2 py-0.5 text-[10px] font-bold text-[#FFF1B8] hover:border-[#FF2D78]"
                >
                  <span>ترقية حصة القاعدة</span>
                </a>
                <button
                  type="button"
                  onClick={() => void refreshDbReleaseStatus?.(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#F0C14B]/45 bg-[#140C12] px-2 py-0.5 text-[10px] font-bold text-[#F0C14B] hover:border-[#F0C14B]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>إعادة المحاولة</span>
                </button>
              </>
            )}
            <span
              className={`text-[10px] ${dbSyncStatus?.error ? 'text-[#FF4FA3] font-bold' : 'text-[#CDB8A4]/85'}`}
              dir={dbSyncStatus?.error ? 'rtl' : 'ltr'}
            >
              {dbSyncStatus?.error
                ? dbSyncStatus.error
                : dbSyncStatus?.connected
                  ? 'DB CONNECTED'
                  : 'READY'}
            </span>
          </div>
        </div>

        {saveBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs transition-all ${
              saveBanner.status === 'saving'
                ? 'border-[#F0C14B]/65 bg-[#F0C14B]/10 text-[#FFF1B8]'
                : saveBanner.status === 'saved_cloud'
                  ? 'border-[#F0C14B] bg-gradient-to-r from-[#F0C14B]/20 via-[#1C1018] to-[#F0C14B]/15 text-[#FFF1B8] shadow-[0_0_20px_rgba(240,193,75,0.22)]'
                  : saveBanner.status === 'saved_local'
                    ? 'border-[#FF2D78]/70 bg-[#FF2D78]/12 text-[#FFF6E8]'
                    : 'border-[#FF1744] bg-[#FF1744]/15 text-[#FFF6E8]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              {saveBanner.status === 'saving' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#F0C14B] mt-0.5" />
              ) : saveBanner.status === 'saved_cloud' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F0C14B] mt-0.5" />
              ) : (
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    saveBanner.status === 'error' ? 'text-[#FF1744]' : 'text-[#FF4FA3]'
                  }`}
                />
              )}
              <div className="space-y-0.5 min-w-0">
                <p className="font-extrabold">{saveBanner.title}</p>
                <p className="text-[11px] text-[#CDB8A4] leading-relaxed">{saveBanner.detail}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {saveBanner.status === 'saved_local' && !isFirebaseAdmin && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={signInAdminWithGoogle}
                  className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-[11px]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{authBusy ? 'جاري الربط...' : 'ربط حساب Google'}</span>
                </button>
              )}
              {saveBanner.status !== 'saving' && (
                <button
                  type="button"
                  onClick={() => setSaveBanner(null)}
                  aria-label="إغلاق رسالة التأكيد"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4A017]/30 bg-[#07060A]/70 text-[#CDB8A4] hover:text-[#FFF6E8]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {(importFeedback || authMessage) && (
          <p className="text-xs font-bold text-[#F0C14B]">{importFeedback || authMessage}</p>
        )}

        {/* Persistent AI Product Analyzer Bar (Always Accessible Across All Admin Tabs) */}
        <AdminPersistentAiAnalyzer
          isOpen={aiWorkspaceOpen}
          onToggleOpen={setAiWorkspaceOpen}
          onOpenProductInEditor={(productId) => {
            setActiveTab('products');
            setFocusProductId(productId);
          }}
        />

        {/* Section Tabs */}
        <nav className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {ADMIN_TABS.map((tab) => {
            const active = activeTab === tab.key;
            const pendingOrdersCount =
              tab.key === 'orders'
                ? (orders || []).filter((o) => o.shippingPaymentStatus === 'pending_review').length
                : 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-[36px] px-3.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#FF2D78] text-[#FFF6E8] shadow-[0_0_14px_rgba(255,45,120,0.45)]'
                    : 'border border-[#D4A017]/25 bg-[#07060A] text-[#CDB8A4] hover:text-[#FFF6E8]'
                }`}
              >
                <span>{tab.label}</span>
                {pendingOrdersCount > 0 && (
                  <span className="rounded-full bg-[#F0C14B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#07060A] tabular-nums">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Active Editor Panel */}
      <div>
        {activeTab === 'general' && <AdminGeneralTab />}
        {activeTab === 'orders' && <AdminOrdersTab onRequestDelete={handleRequestDelete} />}
        {activeTab === 'bottom_nav' && <AdminBottomNavTab />}
        {activeTab === 'header_icons' && <AdminHeaderIconsTab />}
        {activeTab === 'banners' && <AdminBannersTab onRequestDelete={handleRequestDelete} />}
        {activeTab === 'categories' && <AdminCategoriesTab />}
        {activeTab === 'home_blocks' && <AdminHomeBlocksTab />}
        {activeTab === 'products' && (
          <AdminProductsTab
            onRequestDelete={handleRequestDelete}
            registerBeforeSave={registerBeforeSave}
            focusProductId={focusProductId}
            onClearFocusProduct={() => setFocusProductId(null)}
          />
        )}
        {activeTab === 'bulk_import' && (
          <AdminBulkImportTab onOpenProductsTab={() => setActiveTab('products')} />
        )}
        {activeTab === 'pages_account' && (
          <AdminPagesAndAccountTab onRequestDelete={handleRequestDelete} />
        )}
        {activeTab === 'gift_modal' && <AdminGiftModalTab />}
        {activeTab === 'texts' && <AdminTextsTab />}
      </div>

      {/* Confirmation Modal for Deletions */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
          onClick={handleCancelDelete}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-delete-modal-title"
            aria-describedby="admin-delete-modal-desc"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#FF1744]/55 bg-[#140C12] p-5 sm:p-6 shadow-[0_0_40px_rgba(255,23,68,0.22)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FF1744]/40 bg-[#FF1744]/15 text-[#FF1744]">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="admin-delete-modal-title"
                    className="text-base font-extrabold text-[#FFF6E8]"
                  >
                    {DELETE_TITLES[pendingDelete.type] || 'تأكيد الحذف'}
                  </h2>
                  <p className="text-xs font-bold text-[#F0C14B] mt-0.5 break-words">
                    {pendingDelete.label || pendingDelete.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelDelete}
                aria-label="إغلاق نافذة التأكيد"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4A017]/25 bg-[#07060A] text-[#CDB8A4] hover:text-[#FFF6E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p id="admin-delete-modal-desc" className="text-xs leading-relaxed text-[#CDB8A4]">
              {pendingDelete.type === 'staticPageContent'
                ? 'سيتم مسح نص المحتوى الخاص بهذه الصفحة من حالة المتجر فوراً مع الإبقاء على مسار الصفحة.'
                : 'هل أنت متأكد من رغبتك في حذف هذا العنصر من حالة المتجر؟ سيتم تطبيق التغيير فوراً وحفظه.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D4A017]/20">
              <button
                type="button"
                onClick={handleCancelDelete}
                className="min-h-[42px] rounded-2xl border border-[#D4A017]/45 bg-[#07060A] px-4 text-xs font-bold text-[#F0C14B] hover:border-[#F0C14B]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[42px] rounded-2xl bg-[#FF1744] px-5 text-xs font-extrabold text-[#FFF6E8] shadow-[0_0_16px_rgba(255,23,68,0.4)] hover:bg-[#e0143b]"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
