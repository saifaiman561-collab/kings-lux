import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_IDENTITY_IMAGE, buildLuxuryCategorySvg } from '../../data/defaultStoreData';
import { reorderListByIndex } from '../../utils/cmsLogic';
import {
  AdminField,
  AdminImageField,
  ReorderControls,
  ToggleBadge,
  inputCls,
} from './AdminShared';

export function AdminBannersTab({ onRequestDelete }) {
  const { cms, updateCms } = useStore();
  const [dragIdx, setDragIdx] = useState(null);

  const items = [...(cms.banners || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  const saveList = (next) => updateCms((prev) => ({ ...prev, banners: next }));
  const updateItem = (id, patch) =>
    saveList(items.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const addBanner = () => {
    saveList([
      ...items,
      {
        id: `bnr-${Date.now()}`,
        title: 'بانر جديد',
        subtitle: 'وصف مختصر للبانر',
        imageUrl: BRAND_IDENTITY_IMAGE,
        linkType: 'none',
        linkValue: '',
        durationMs: 4500,
        order: items.length + 1,
        visible: true,
      },
    ]);
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">سلايدر البانرات</h2>
        <button
          type="button"
          onClick={addBanner}
          className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة بانر</span>
        </button>
      </div>

      <div className="space-y-3">
        {items.map((bnr, idx) => (
          <div
            key={bnr.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) saveList(reorderListByIndex(items, dragIdx, idx));
              setDragIdx(null);
            }}
            className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <ReorderControls
                index={idx}
                total={items.length}
                onMove={(from, to) => saveList(reorderListByIndex(items, from, to))}
              />
              <div className="flex items-center gap-2">
                <ToggleBadge
                  checked={bnr.visible}
                  onChange={(v) => updateItem(bnr.id, { visible: v })}
                />
                <button
                  type="button"
                  aria-label={`حذف البانر ${bnr.title || bnr.id}`}
                  onClick={() => {
                    if (onRequestDelete) {
                      onRequestDelete({
                        type: 'banner',
                        id: bnr.id,
                        label: bnr.title || bnr.id,
                      });
                    } else {
                      saveList(items.filter((x) => x.id !== bnr.id));
                    }
                  }}
                  className="text-[#FF1744] p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <AdminField label="العنوان">
                <input
                  type="text"
                  value={bnr.title}
                  onChange={(e) => updateItem(bnr.id, { title: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="الوصف الفرعي">
                <input
                  type="text"
                  value={bnr.subtitle}
                  onChange={(e) => updateItem(bnr.id, { subtitle: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="نوع الرابط">
                <select
                  value={bnr.linkType}
                  onChange={(e) => updateItem(bnr.id, { linkType: e.target.value })}
                  className={inputCls}
                >
                  <option value="none">بدون رابط</option>
                  <option value="category">قسم</option>
                  <option value="product">منتج</option>
                  <option value="external">رابط خارجي</option>
                </select>
              </AdminField>
              <AdminField label="قيمة الرابط (ID القسم أو المنتج)">
                <input
                  type="text"
                  dir="ltr"
                  value={bnr.linkValue}
                  onChange={(e) => updateItem(bnr.id, { linkValue: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminField label="مدة ظهور البانر (مللي ثانية)">
                <input
                  type="number"
                  min="2000"
                  step="500"
                  value={bnr.durationMs || 4500}
                  onChange={(e) =>
                    updateItem(bnr.id, { durationMs: Number(e.target.value) || 4500 })
                  }
                  className={inputCls}
                />
              </AdminField>
              <AdminImageField
                label="صورة البانر"
                value={bnr.imageUrl}
                onChange={(url) => updateItem(bnr.id, { imageUrl: url })}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminCategoriesTab() {
  const { cms, updateCms } = useStore();
  const [dragIdx, setDragIdx] = useState(null);

  const items = [...(cms.categories || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const saveList = (next) => updateCms((prev) => ({ ...prev, categories: next }));
  const updateItem = (id, patch) =>
    saveList(items.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const addCat = () => {
    saveList([
      ...items,
      {
        id: `cat-${Date.now()}`,
        name: 'قسم جديد',
        imageUrl: buildLuxuryCategorySvg('couples_games'),
        order: items.length + 1,
        visible: true,
      },
    ]);
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">الأقسام (الأيقونات الماسية)</h2>
        <button
          type="button"
          onClick={addCat}
          className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة قسم</span>
        </button>
      </div>

      <div className="space-y-3">
        {items.map((cat, idx) => (
          <div
            key={cat.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) saveList(reorderListByIndex(items, dragIdx, idx));
              setDragIdx(null);
            }}
            className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/80 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ReorderControls
                  index={idx}
                  total={items.length}
                  onMove={(from, to) => saveList(reorderListByIndex(items, from, to))}
                />
                <span className="font-mono text-[10px] text-[#CDB8A4]">{cat.id}</span>
              </div>
              <div className="flex items-center gap-2">
                <ToggleBadge
                  checked={cat.visible}
                  onChange={(v) => updateItem(cat.id, { visible: v })}
                />
                <button
                  type="button"
                  onClick={() => saveList(items.filter((x) => x.id !== cat.id))}
                  className="text-[#FF1744] p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <AdminField label="اسم القسم">
                <input
                  type="text"
                  value={cat.name}
                  onChange={(e) => updateItem(cat.id, { name: e.target.value })}
                  className={inputCls}
                />
              </AdminField>
              <AdminImageField
                label="صورة القسم"
                value={cat.imageUrl}
                onChange={(url) => updateItem(cat.id, { imageUrl: url })}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminHomeBlocksTab() {
  const { cms, updateCms } = useStore();
  const [dragIdx, setDragIdx] = useState(null);

  const items = [...(cms.homeBlocks || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const saveList = (next) => updateCms((prev) => ({ ...prev, homeBlocks: next }));
  const updateItem = (id, patch) =>
    saveList(items.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const addBlock = () => {
    saveList([
      ...items,
      {
        id: `blk-${Date.now()}`,
        type: 'product_row',
        title: 'بلوك منتجات جديد',
        subtitle: '',
        buttonText: 'شوف الكل',
        imageUrl: '',
        icon: 'crown',
        linkType: 'route',
        linkValue: '/categories',
        productSource: 'selected',
        categoryId: cms.categories?.[0]?.id || '',
        productIds: (cms.products || []).slice(0, 4).map((p) => p.id),
        bgTone: 'black',
        order: items.length + 1,
        visible: true,
      },
    ]);
  };

  const toggleProductInBlock = (blk, prodId) => {
    const existing = blk.productIds || [];
    const nextIds = existing.includes(prodId)
      ? existing.filter((x) => x !== prodId)
      : [...existing, prodId];
    updateItem(blk.id, { productIds: nextIds });
  };

  return (
    <section className="rounded-3xl card-kings p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-gold-metallic">بلوكات الصفحة الرئيسية (غير محدودة)</h2>
        <button
          type="button"
          onClick={addBlock}
          className="inline-flex items-center gap-1 rounded-xl btn-gold-metallic px-3 py-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة بلوك</span>
        </button>
      </div>

      <div className="space-y-3.5">
        {items.map((blk, idx) => (
          <div
            key={blk.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null) saveList(reorderListByIndex(items, dragIdx, idx));
              setDragIdx(null);
            }}
            className="rounded-2xl border border-[#D4A017]/30 bg-[#07060A]/85 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ReorderControls
                  index={idx}
                  total={items.length}
                  onMove={(from, to) => saveList(reorderListByIndex(items, from, to))}
                />
                <span className="text-xs font-extrabold text-[#F0C14B]">{blk.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <ToggleBadge
                  checked={blk.visible}
                  onChange={(v) => updateItem(blk.id, { visible: v })}
                />
                <button
                  type="button"
                  onClick={() => saveList(items.filter((x) => x.id !== blk.id))}
                  className="text-[#FF1744] p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <AdminField label="نوع البلوك">
                <select
                  value={blk.type}
                  onChange={(e) => updateItem(blk.id, { type: e.target.value })}
                  className={inputCls}
                >
                  <option value="full_banner">full_banner — بانر كامل</option>
                  <option value="product_row">product_row — صف منتجات أفقي</option>
                  <option value="product_grid">product_grid — شبكة منتجات</option>
                  <option value="sticky_bar">sticky_bar — شريط سفلي ثابت</option>
                </select>
              </AdminField>

              <AdminField label="العنوان">
                <input
                  type="text"
                  value={blk.title}
                  onChange={(e) => updateItem(blk.id, { title: e.target.value })}
                  className={inputCls}
                />
              </AdminField>

              <AdminField label="الوصف / كود الشريط">
                <input
                  type="text"
                  value={blk.subtitle || ''}
                  onChange={(e) => updateItem(blk.id, { subtitle: e.target.value })}
                  className={inputCls}
                />
              </AdminField>

              <AdminField label="نص الزر">
                <input
                  type="text"
                  value={blk.buttonText || ''}
                  onChange={(e) => updateItem(blk.id, { buttonText: e.target.value })}
                  className={inputCls}
                />
              </AdminField>

              <AdminField label="خلفية البلوك">
                <select
                  value={blk.bgTone}
                  onChange={(e) => updateItem(blk.id, { bgTone: e.target.value })}
                  className={inputCls}
                >
                  <option value="black">black — أسود ملكي</option>
                  <option value="gold">gold — تدرج ذهبي داكن</option>
                  <option value="cream">cream — كريمي دافئ</option>
                </select>
              </AdminField>

              <AdminField label="مصدر المنتجات">
                <select
                  value={blk.productSource}
                  onChange={(e) => updateItem(blk.id, { productSource: e.target.value })}
                  className={inputCls}
                >
                  <option value="selected">اختيار يدوي</option>
                  <option value="category">حسب القسم</option>
                </select>
              </AdminField>

              <AdminField label="نوع الرابط">
                <select
                  value={blk.linkType}
                  onChange={(e) => updateItem(blk.id, { linkType: e.target.value })}
                  className={inputCls}
                >
                  <option value="none">بدون</option>
                  <option value="route">مسار داخلي</option>
                  <option value="category">قسم</option>
                  <option value="product">منتج</option>
                  <option value="external">رابط خارجي</option>
                </select>
              </AdminField>

              <AdminField label="قيمة الرابط">
                <input
                  type="text"
                  dir="ltr"
                  value={blk.linkValue || ''}
                  onChange={(e) => updateItem(blk.id, { linkValue: e.target.value })}
                  className={inputCls}
                />
              </AdminField>

              {blk.productSource === 'category' && (
                <AdminField label="القسم المرتبط">
                  <select
                    value={blk.categoryId || ''}
                    onChange={(e) => updateItem(blk.id, { categoryId: e.target.value })}
                    className={inputCls}
                  >
                    {(cms.categories || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </AdminField>
              )}
            </div>

            {blk.type === 'full_banner' && (
              <AdminImageField
                label="صورة البانر"
                value={blk.imageUrl}
                onChange={(url) => updateItem(blk.id, { imageUrl: url })}
              />
            )}

            {(blk.type === 'product_row' || blk.type === 'product_grid') &&
              blk.productSource === 'selected' && (
                <div className="space-y-1.5 pt-2 border-t border-[#D4A017]/15">
                  <span className="block text-[11px] font-bold text-[#CDB8A4]">
                    المنتجات المختارة داخل هذا البلوك:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(cms.products || []).map((prd) => {
                      const active = (blk.productIds || []).includes(prd.id);
                      return (
                        <button
                          key={prd.id}
                          type="button"
                          onClick={() => toggleProductInBlock(blk, prd.id)}
                          className={`rounded-xl px-2.5 py-1 text-[10px] font-bold transition-colors ${
                            active
                              ? 'bg-[#F0C14B] text-[#07060A]'
                              : 'border border-[#D4A017]/30 bg-[#140C12] text-[#CDB8A4]'
                          }`}
                        >
                          {prd.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>
        ))}
      </div>
    </section>
  );
}
