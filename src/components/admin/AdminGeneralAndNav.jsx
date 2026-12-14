import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { APP_VERSION } from '../../data/defaultStoreData';
import { reorderListByIndex } from '../../utils/cmsLogic';
import {
  AdminField,
  AdminImageField,
  ReorderControls,
  ToggleBadge,
  inputCls,
} from './AdminShared';

const NAV_ICONS = ['home', 'bag', 'whatsapp', 'user', 'gift', 'grid', 'heart', 'tag', 'flame'];
const HEADER_ICONS = ['heart', 'gift', 'grid', 'bell', 'tag'];

export function AdminGeneralTab() {
  const { cms, updateCms, changeAdminPassword } = useStore();
  const [dragIdx, setDragIdx] = useState(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwFeedback, setPwFeedback] = useState({ type: '', text: '' });

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwFeedback({ type: '', text: '' });
    if (!currentPw) {
      setPwFeedback({ type: 'error', text: 'أدخل كلمة المرور الحالية أولاً.' });
      return;
    }
    if (newPw.trim().length < 6) {
      setPwFeedback({ type: 'error', text: 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف/أرقام.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwFeedback({ type: 'error', text: 'تأكيد كلمة المرور الجديدة غير متطابق.' });
      return;
    }
    setPwBusy(true);
    try {
      const res = await changeAdminPassword(currentPw, newPw);
      if (res?.ok) {
        setCurrentPw('');
        setNewPw('');
        setConfirmPw('');
        setPwFeedback({
          type: 'success',
          text: res.message || 'تم تحديث كلمة مرور لوحة الأدمن بتشفير آمن على الخادم.',
        });
      } else {
        setPwFeedback({
          type: 'error',
          text: res?.error || 'تعذر تحديث كلمة المرور.',
        });
      }
    } finally {
      setPwBusy(false);
    }
  };

  const setGeneral = (field, val) => {
    updateCms((prev) => ({
      ...prev,
      general: { ...prev.general, [field]: val },
    }));
  };

  const sections = [...(cms.homeSections || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );

  const moveSection = (from, to) => {
    const next = reorderListByIndex(sections, from, to);
    updateCms((prev) => ({ ...prev, homeSections: next }));
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-extrabold text-gold-metallic">بيانات الهوية والمتجر الأساسية</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <AdminField label="اسم المتجر">
            <input
              type="text"
              value={cms.general.storeName}
              onChange={(e) => setGeneral('storeName', e.target.value)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="العملة">
            <input
              type="text"
              value={cms.general.currency}
              onChange={(e) => setGeneral('currency', e.target.value)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="نص شريط البحث">
            <input
              type="text"
              value={cms.general.searchPlaceholder}
              onChange={(e) => setGeneral('searchPlaceholder', e.target.value)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="إصدار المتجر المعتمد">
            <input
              type="text"
              readOnly
              dir="ltr"
              value={`v${cms.general.version || APP_VERSION}`}
              className={`${inputCls} opacity-80 cursor-default`}
            />
          </AdminField>

          <AdminField label="رسوم التوصيل (رقم)">
            <input
              type="number"
              min="0"
              value={cms.general.shippingFee}
              onChange={(e) => setGeneral('shippingFee', Number(e.target.value) || 0)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="رقم محفظة فودافون كاش">
            <input
              type="text"
              dir="ltr"
              value={cms.general.vodafoneCashNumber || ''}
              onChange={(e) => setGeneral('vodafoneCashNumber', e.target.value)}
              placeholder="010xxxxxxxx"
              className={inputCls}
            />
          </AdminField>

          <AdminField label="اسم صاحب المحفظة">
            <input
              type="text"
              value={cms.general.walletHolderName || ''}
              onChange={(e) => setGeneral('walletHolderName', e.target.value)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="نص خدمة التوصيل">
            <input
              type="text"
              value={cms.general.shippingText}
              onChange={(e) => setGeneral('shippingText', e.target.value)}
              className={inputCls}
            />
          </AdminField>

          <AdminField label="رقم الواتساب (يفتح تلقائياً على واتساب)">
            <input
              type="text"
              dir="ltr"
              value={cms.general.whatsappNumber}
              onChange={(e) => setGeneral('whatsappNumber', e.target.value)}
              placeholder="01043974346"
              className={inputCls}
            />
          </AdminField>

          <AdminField label="هاتف خدمة العملاء">
            <input
              type="text"
              dir="ltr"
              value={cms.general.supportPhone}
              onChange={(e) => setGeneral('supportPhone', e.target.value)}
              placeholder="01043974346"
              className={inputCls}
            />
          </AdminField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#D4A017]/20">
          <AdminImageField
            label="شعار المتجر (Header Logo)"
            value={cms.general.logoUrl}
            onChange={(url) => setGeneral('logoUrl', url)}
          />
          <AdminImageField
            label="صورة خلفية المتجر"
            value={cms.general.backgroundImageUrl}
            onChange={(url) => setGeneral('backgroundImageUrl', url)}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#D4A017]/20">
          {[
            { k: 'bgColor', l: 'لون الخلفية' },
            { k: 'surfaceColor', l: 'لون البطاقات' },
            { k: 'primaryGold', l: 'الذهبي الرئيسي' },
            { k: 'accentMagenta', l: 'لون الماجنتا' },
          ].map((c) => (
            <AdminField key={c.k} label={c.l}>
              <div className="flex items-center gap-2 rounded-xl border border-[#D4A017]/30 bg-[#07060A] p-1.5">
                <input
                  type="color"
                  value={cms.general[c.k] || '#07060A'}
                  onChange={(e) => setGeneral(c.k, e.target.value)}
                  className="h-7 w-9 rounded bg-transparent cursor-pointer"
                />
                <span className="font-mono text-[10px] text-[#CDB8A4] uppercase">
                  {cms.general[c.k]}
                </span>
              </div>
            </AdminField>
          ))}
        </div>
      </section>

      {/* Hardened Server-Side Admin Passcode Management */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#F0C14B]" />
          <h2 className="text-sm font-extrabold text-gold-metallic">
            تأمين وتغيير كلمة مرور لوحة الأدمن
          </h2>
        </div>
        <p className="text-[11px] text-[#CDB8A4] leading-relaxed">
          يتم التحقق من كلمة المرور وتشفيرها على الخادم فقط ولا تُخزّن نهائياً داخل متصفح الزوار أو مستندات المتجر العامة.
        </p>

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <AdminField label="كلمة المرور الحالية">
            <input
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="••••••"
              className={inputCls}
            />
          </AdminField>
          <AdminField label="كلمة المرور الجديدة">
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="6 أحرف أو أرقام على الأقل"
              className={inputCls}
            />
          </AdminField>
          <AdminField label="تأكيد كلمة المرور الجديدة">
            <input
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="أعد إدخال كلمة المرور"
              className={inputCls}
            />
          </AdminField>

          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {pwFeedback.text ? (
              <p
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  pwFeedback.type === 'success' ? 'text-[#F0C14B]' : 'text-[#FF1744]'
                }`}
              >
                {pwFeedback.type === 'success' && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>{pwFeedback.text}</span>
              </p>
            ) : (
              <span className="text-[11px] text-[#CDB8A4]">
                تحديث كلمة المرور يبطل أي جلسات أقدم تلقائياً
              </span>
            )}

            <button
              type="submit"
              disabled={pwBusy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl btn-gold-metallic px-4 text-xs font-extrabold disabled:opacity-60"
            >
              {pwBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              <span>{pwBusy ? 'جاري التحديث...' : 'تحديث كلمة المرور بأمان'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Core Top Sections Order & Visibility */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-gold-metallic">ترتيب وإظهار أقسام أعلى الرئيسية</h2>
        <div className="space-y-2">
          {sections.map((sec, idx) => (
            <div
              key={sec.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) moveSection(dragIdx, idx);
                setDragIdx(null);
              }}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <ReorderControls index={idx} total={sections.length} onMove={moveSection} />
                <span className="text-xs font-bold text-[#FFF6E8]">{sec.title}</span>
              </div>
              <ToggleBadge
                checked={sec.visible}
                onChange={(v) => {
                  const next = sections.map((s) =>
                    s.id === sec.id ? { ...s, visible: v } : s
                  );
                  updateCms((prev) => ({ ...prev, homeSections: next }));
                }}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminBottomNavTab() {
  const { cms, updateCms } = useStore();
  const [dragIdx, setDragIdx] = useState(null);

  const items = [...(cms.bottomNav || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  const saveList = (next) => {
    updateCms((prev) => ({ ...prev, bottomNav: next }));
  };

  const updateItem = (id, patch) => {
    saveList(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    saveList([
      ...items,
      {
        id: `nav-${Date.now()}`,
        title: 'عنصر جديد',
        icon: 'grid',
        path: '/categories',
        order: items.length + 1,
        visible: true,
        badgeColor: '#FF2D78',
        badgeText: '',
        isCenter: false,
      },
    ]);
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">شريط التنقل السفلي (سحب للترتيب)</h2>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة عنصر</span>
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) saveList(reorderListByIndex(items, dragIdx, idx));
              setDragIdx(null);
            }}
            className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 p-3 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <ReorderControls
                index={idx}
                total={items.length}
                onMove={(from, to) => saveList(reorderListByIndex(items, from, to))}
              />
              <div className="flex items-center gap-2">
                <ToggleBadge
                  checked={Boolean(item.isCenter)}
                  onChange={(v) => updateItem(item.id, { isCenter: v })}
                  labelOn="دائرة وسطى"
                  labelOff="عادي"
                />
                <ToggleBadge
                  checked={item.visible}
                  onChange={(v) => updateItem(item.id, { visible: v })}
                />
                <button
                  type="button"
                  onClick={() => saveList(items.filter((x) => x.id !== item.id))}
                  className="text-[#FF1744] p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <AdminField label="العنوان">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItem(item.id, { title: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="الأيقونة">
                <select
                  value={item.icon}
                  onChange={(e) => updateItem(item.id, { icon: e.target.value })}
                  className={inputCls}
                >
                  {NAV_ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="المسار">
                <input
                  type="text"
                  dir="ltr"
                  value={item.path}
                  onChange={(e) => updateItem(item.id, { path: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="نص البادج">
                <input
                  type="text"
                  value={item.badgeText || ''}
                  onChange={(e) => updateItem(item.id, { badgeText: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="لون البادج">
                <input
                  type="color"
                  value={item.badgeColor || '#FF2D78'}
                  onChange={(e) => updateItem(item.id, { badgeColor: e.target.value })}
                  className="h-8 w-full rounded-xl border border-[#D4A017]/30 bg-[#07060A] p-0.5 cursor-pointer"
                />
              </AdminField>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminHeaderIconsTab() {
  const { cms, updateCms } = useStore();
  const [dragIdx, setDragIdx] = useState(null);

  const items = [...(cms.headerIcons || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  const saveList = (next) => {
    updateCms((prev) => ({ ...prev, headerIcons: next }));
  };

  const updateItem = (id, patch) => {
    saveList(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    saveList([
      ...items,
      {
        id: `hdr-${Date.now()}`,
        title: 'أيقونة جديدة',
        icon: 'bell',
        path: '/categories',
        order: items.length + 1,
        visible: true,
        badgeColor: '#FF2D78',
        badgeMode: 'none',
        badgeText: '',
      },
    ]);
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">أيقونات الهيدر (حتى 3 ظاهرة)</h2>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة أيقونة</span>
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) saveList(reorderListByIndex(items, dragIdx, idx));
              setDragIdx(null);
            }}
            className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 p-3 space-y-3"
          >
            <div className="flex items-center justify-between">
              <ReorderControls
                index={idx}
                total={items.length}
                onMove={(from, to) => saveList(reorderListByIndex(items, from, to))}
              />
              <div className="flex items-center gap-2">
                <ToggleBadge
                  checked={item.visible}
                  onChange={(v) => updateItem(item.id, { visible: v })}
                />
                <button
                  type="button"
                  onClick={() => saveList(items.filter((x) => x.id !== item.id))}
                  className="text-[#FF1744] p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <AdminField label="العنوان">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItem(item.id, { title: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="الأيقونة">
                <select
                  value={item.icon}
                  onChange={(e) => updateItem(item.id, { icon: e.target.value })}
                  className={inputCls}
                >
                  {HEADER_ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="المسار">
                <input
                  type="text"
                  dir="ltr"
                  value={item.path}
                  onChange={(e) => updateItem(item.id, { path: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="نوع البادج">
                <select
                  value={item.badgeMode}
                  onChange={(e) => updateItem(item.id, { badgeMode: e.target.value })}
                  className={inputCls}
                >
                  <option value="none">بدون</option>
                  <option value="favorites">عداد المفضلة</option>
                  <option value="custom">نص مخصص</option>
                </select>
              </AdminField>
              <AdminField label="نص البادج">
                <input
                  type="text"
                  value={item.badgeText || ''}
                  onChange={(e) => updateItem(item.id, { badgeText: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="لون البادج">
                <input
                  type="color"
                  value={item.badgeColor || '#FF2D78'}
                  onChange={(e) => updateItem(item.id, { badgeColor: e.target.value })}
                  className="h-8 w-full rounded-xl border border-[#D4A017]/30 bg-[#07060A] p-0.5 cursor-pointer"
                />
              </AdminField>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
