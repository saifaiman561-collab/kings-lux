import React, { useState } from 'react';
import { Eraser, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { deleteCmsEntry, reorderListByIndex } from '../../utils/cmsLogic';
import {
  AdminField,
  AdminImageField,
  ReorderControls,
  ToggleBadge,
  inputCls,
} from './AdminShared';

const ACCOUNT_ICONS = [
  'package',
  'rotate',
  'heart',
  'star',
  'wallet',
  'card',
  'share',
  'globe',
  'map',
  'shield',
  'help',
  'info',
  'headphones',
];

export function AdminPagesAndAccountTab({ onRequestDelete }) {
  const { cms, updateCms } = useStore();
  const [groupDragIdx, setGroupDragIdx] = useState(null);

  const staticPages = cms.staticPages || [];
  const groups = [...(cms.accountGroups || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  const updateStaticPage = (slug, patch) => {
    updateCms((prev) => ({
      ...prev,
      staticPages: prev.staticPages.map((p) => (p.slug === slug ? { ...p, ...patch } : p)),
    }));
  };

  const addStaticPage = () => {
    const newSlug = `page-${Date.now()}`;
    updateCms((prev) => ({
      ...prev,
      staticPages: [
        ...(prev.staticPages || []),
        {
          slug: newSlug,
          title: 'صفحة جديدة',
          content: '',
        },
      ],
    }));
  };

  const requestStaticPageDelete = (type, pg) => {
    if (onRequestDelete) {
      onRequestDelete({
        type,
        id: pg.slug,
        label: pg.title || pg.slug,
      });
      return;
    }
    updateCms((prev) => deleteCmsEntry(prev, { type, id: pg.slug }));
  };

  const saveGroups = (next) => updateCms((prev) => ({ ...prev, accountGroups: next }));
  const updateGroup = (id, patch) =>
    saveGroups(groups.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const updateRow = (groupId, rowId, patch) => {
    const grp = groups.find((g) => g.id === groupId);
    if (!grp) return;
    updateGroup(groupId, {
      rows: (grp.rows || []).map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    });
  };

  const addRow = (groupId) => {
    const grp = groups.find((g) => g.id === groupId);
    if (!grp) return;
    const rows = grp.rows || [];
    updateGroup(groupId, {
      rows: [
        ...rows,
        {
          id: `row-${Date.now()}`,
          title: 'عنصر حساب جديد',
          subtitle: '',
          badgeText: '',
          icon: 'star',
          actionType: 'page',
          actionValue: 'about',
          visible: true,
          order: rows.length + 1,
        },
      ],
    });
  };

  return (
    <div className="space-y-5">
      {/* Static Pages Editor */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-gold-metallic">
            الصفحات الثابتة (سياسة الاسترجاع، الأسئلة، الخصوصية، عن المتجر، التواصل)
          </h2>
          <button
            type="button"
            onClick={addStaticPage}
            className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة صفحة</span>
          </button>
        </div>

        {staticPages.length === 0 ? (
          <p className="rounded-2xl border border-[#D4A017]/20 bg-[#07060A]/60 p-4 text-center text-xs text-[#CDB8A4]">
            لا توجد صفحات ثابتة مضافة حالياً.
          </p>
        ) : (
          <div className="space-y-3">
            {staticPages.map((pg) => (
              <div
                key={pg.slug}
                className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#FF4FA3]">
                    /page/{pg.slug}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!pg.content}
                      onClick={() => requestStaticPageDelete('staticPageContent', pg)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D4A017]/35 bg-[#140C12] px-2.5 py-1 text-[11px] font-bold text-[#F0C14B] disabled:opacity-40"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span>مسح المحتوى</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف صفحة ${pg.title || pg.slug}`}
                      onClick={() => requestStaticPageDelete('staticPage', pg)}
                      className="rounded-xl border border-[#FF1744]/40 bg-[#FF1744]/10 p-1.5 text-[#FF1744]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <AdminField label="عنوان الصفحة">
                  <input
                    type="text"
                    value={pg.title}
                    onChange={(e) => updateStaticPage(pg.slug, { title: e.target.value })}
                    className={inputCls}
                  />
                </AdminField>
                <AdminField label="محتوى الصفحة">
                  <textarea
                    rows={3}
                    value={pg.content}
                    onChange={(e) => updateStaticPage(pg.slug, { content: e.target.value })}
                    className={inputCls}
                  />
                </AdminField>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account Groups & Rows */}
      <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-gold-metallic">مجموعات وصفوف صفحة حسابي</h2>
          <button
            type="button"
            onClick={() =>
              saveGroups([
                ...groups,
                {
                  id: `grp-${Date.now()}`,
                  title: 'مجموعة جديدة',
                  order: groups.length + 1,
                  visible: true,
                  rows: [],
                },
              ])
            }
            className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة مجموعة</span>
          </button>
        </div>

        <div className="space-y-4">
          {groups.map((grp, gIdx) => {
            const rows = [...(grp.rows || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
            return (
              <div
                key={grp.id}
                draggable
                onDragStart={() => setGroupDragIdx(gIdx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (groupDragIdx !== null) {
                    saveGroups(reorderListByIndex(groups, groupDragIdx, gIdx));
                  }
                  setGroupDragIdx(null);
                }}
                className="rounded-2xl border border-[#D4A017]/35 bg-[#07060A]/85 p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <ReorderControls
                      index={gIdx}
                      total={groups.length}
                      onMove={(from, to) => saveGroups(reorderListByIndex(groups, from, to))}
                    />
                    <input
                      type="text"
                      value={grp.title}
                      onChange={(e) => updateGroup(grp.id, { title: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <ToggleBadge
                      checked={grp.visible}
                      onChange={(v) => updateGroup(grp.id, { visible: v })}
                    />
                    <button
                      type="button"
                      onClick={() => addRow(grp.id)}
                      className="rounded-xl border border-[#F0C14B]/45 bg-[#1C1018] px-2.5 py-1 text-[10px] font-bold text-[#F0C14B]"
                    >
                      + صف
                    </button>
                    <button
                      type="button"
                      onClick={() => saveGroups(groups.filter((x) => x.id !== grp.id))}
                      className="text-[#FF1744] p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#D4A017]/15 pt-2.5">
                  {rows.map((row, rIdx) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-2 sm:grid-cols-6 gap-2 rounded-xl border border-[#D4A017]/20 bg-[#140C12] p-2.5 items-end"
                    >
                      <AdminField label="العنوان">
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => updateRow(grp.id, row.id, { title: e.target.value })}
                          className={inputCls}
                        />
                      </AdminField>
                      <AdminField label="البادج">
                        <input
                          type="text"
                          value={row.badgeText || ''}
                          onChange={(e) => updateRow(grp.id, row.id, { badgeText: e.target.value })}
                          className={inputCls}
                        />
                      </AdminField>
                      <AdminField label="الأيقونة">
                        <select
                          value={row.icon}
                          onChange={(e) => updateRow(grp.id, row.id, { icon: e.target.value })}
                          className={inputCls}
                        >
                          {ACCOUNT_ICONS.map((ic) => (
                            <option key={ic} value={ic}>
                              {ic}
                            </option>
                          ))}
                        </select>
                      </AdminField>
                      <AdminField label="الإجراء">
                        <select
                          value={row.actionType}
                          onChange={(e) => updateRow(grp.id, row.id, { actionType: e.target.value })}
                          className={inputCls}
                        >
                          <option value="route">route</option>
                          <option value="page">page</option>
                          <option value="external">external</option>
                          <option value="modal">modal</option>
                        </select>
                      </AdminField>
                      <AdminField label="القيمة">
                        <input
                          type="text"
                          dir="ltr"
                          value={row.actionValue}
                          onChange={(e) =>
                            updateRow(grp.id, row.id, { actionValue: e.target.value })
                          }
                          className={inputCls}
                        />
                      </AdminField>
                      <div className="flex items-center justify-end gap-1.5">
                        <ReorderControls
                          index={rIdx}
                          total={rows.length}
                          onMove={(from, to) =>
                            updateGroup(grp.id, {
                              rows: reorderListByIndex(rows, from, to),
                            })
                          }
                        />
                        <ToggleBadge
                          checked={row.visible}
                          onChange={(v) => updateRow(grp.id, row.id, { visible: v })}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateGroup(grp.id, {
                              rows: rows.filter((x) => x.id !== row.id),
                            })
                          }
                          className="text-[#FF1744] p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function AdminGiftModalTab() {
  const { cms, updateCms, openGiftModal } = useStore();
  const gift = cms.giftModal;

  const setGift = (field, val) => {
    updateCms((prev) => ({
      ...prev,
      giftModal: { ...prev.giftModal, [field]: val },
    }));
  };

  const retriggerNow = () => {
    setGift('sessionVersion', (Number(gift.sessionVersion) || 1) + 1);
    openGiftModal();
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">نافذة الهدايا المنبثقة</h2>
        <div className="flex items-center gap-2">
          <ToggleBadge
            checked={gift.enabled}
            onChange={(v) => setGift('enabled', v)}
            labelOn="مفعّلة"
            labelOff="معطّلة"
          />
          <button
            type="button"
            onClick={retriggerNow}
            className="inline-flex items-center gap-1.5 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>إعادة تفعيل الظهور الآن</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <AdminField label="شريط الرأس العلوي">
          <input
            type="text"
            value={gift.headerBarText}
            onChange={(e) => setGift('headerBarText', e.target.value)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="العنوان الرئيسي">
          <input
            type="text"
            value={gift.title}
            onChange={(e) => setGift('title', e.target.value)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="النص التوضيحي" className="sm:col-span-2">
          <textarea
            rows={2}
            value={gift.bodyText}
            onChange={(e) => setGift('bodyText', e.target.value)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="نص زر الخصم">
          <input
            type="text"
            value={gift.ctaText}
            onChange={(e) => setGift('ctaText', e.target.value)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="كود الخصم">
          <input
            type="text"
            dir="ltr"
            value={gift.couponCode}
            onChange={(e) => setGift('couponCode', e.target.value.toUpperCase())}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="نسبة الخصم %">
          <input
            type="number"
            min="0"
            max="80"
            value={gift.discountPercent}
            onChange={(e) => setGift('discountPercent', Number(e.target.value) || 0)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="نص زر الإغلاق / لاحقاً">
          <input
            type="text"
            value={gift.closeText}
            onChange={(e) => setGift('closeText', e.target.value)}
            className={inputCls}
          />
        </AdminField>
        <AdminField label="نص زر المتابعة">
          <input
            type="text"
            value={gift.continueText}
            onChange={(e) => setGift('continueText', e.target.value)}
            className={inputCls}
          />
        </AdminField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#D4A017]/20">
        <AdminImageField
          label="الصورة العلوية بالنافذة"
          value={gift.topImageUrl}
          onChange={(url) => setGift('topImageUrl', url)}
        />
        <AdminImageField
          label="صورة صندوق الهدية"
          value={gift.giftImageUrl}
          onChange={(url) => setGift('giftImageUrl', url)}
        />
      </div>
    </section>
  );
}

export function AdminTextsTab() {
  const { cms, updateCms } = useStore();
  const [filterQ, setFilterQ] = useState('');

  const entries = Object.entries(cms.texts || {}).filter(([k, v]) => {
    const q = filterQ.trim().toLowerCase();
    if (!q) return true;
    return k.toLowerCase().includes(q) || String(v).toLowerCase().includes(q);
  });

  const setText = (key, val) => {
    updateCms((prev) => ({
      ...prev,
      texts: { ...prev.texts, [key]: val },
    }));
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">
          جميع نصوص الواجهة والأزرار والرسائل ({entries.length})
        </h2>
        <div className="relative w-56">
          <Search className="h-3.5 w-3.5 text-[#F0C14B] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
            placeholder="تصفية النصوص..."
            className={`${inputCls} pr-8`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {entries.map(([key, val]) => (
          <AdminField key={key} label={key}>
            <input
              type="text"
              value={val}
              onChange={(e) => setText(key, e.target.value)}
              className={inputCls}
            />
          </AdminField>
        ))}
      </div>
    </section>
  );
}
