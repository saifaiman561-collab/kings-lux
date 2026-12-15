import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Upload } from 'lucide-react';
import { BRAND_IDENTITY_IMAGE } from '../../data/defaultStoreData';
import { readImageFileAsDataUrl } from '../../utils/cmsLogic';

export function AdminField({ label, children, className = '' }) {
  return (
    <div className={`space-y-1 ${className}`}>
      {label && <label className="block text-[11px] font-bold text-[#CDB8A4]">{label}</label>}
      {children}
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2 text-xs text-[#FFF6E8] placeholder:text-[#CDB8A4]/50 focus:border-[#F0C14B] focus:outline-none';

export function AdminImageField({ label, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [fileError, setFileError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFileError('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <AdminField label={label}>
      <div className="flex items-center gap-2.5">
        <img
          src={value || BRAND_IDENTITY_IMAGE}
          alt=""
          referrerPolicy="no-referrer"
          className="h-12 w-12 shrink-0 rounded-xl border border-[#D4A017]/40 bg-[#07060A] object-cover"
        />
        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... أو data:image/..."
            dir="ltr"
            className={inputCls}
          />
          <div className="flex flex-wrap gap-1.5">
            <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[#F0C14B]/50 bg-[#1C1018] px-2.5 py-1 text-[10px] font-bold text-[#F0C14B] hover:border-[#F0C14B]">
              <Upload className="h-3 w-3" />
              <span>{busy ? '...' : 'رفع صورة'}</span>
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => onChange(BRAND_IDENTITY_IMAGE)}
              className="rounded-lg border border-[#D4A017]/30 bg-[#07060A] px-2.5 py-1 text-[10px] font-bold text-[#CDB8A4] hover:text-[#FFF6E8]"
            >
              صورة الشعار
            </button>
          </div>
          {fileError && <p className="text-[10px] font-bold text-[#FF1744]">{fileError}</p>}
        </div>
      </div>
    </AdminField>
  );
}

export function ReorderControls({ index, total, onMove }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <span
        className="cursor-grab text-[#CDB8A4]/60 hover:text-[#F0C14B] p-1"
        title="اسحب لإعادة الترتيب"
      >
        <GripVertical className="h-4 w-4" />
      </span>
      <button
        type="button"
        disabled={index <= 0}
        onClick={() => onMove(index, index - 1)}
        aria-label="تحريك للأعلى"
        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4A017]/30 bg-[#07060A] text-[#F0C14B] disabled:opacity-30"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={index >= total - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label="تحريك للأسفل"
        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4A017]/30 bg-[#07060A] text-[#F0C14B] disabled:opacity-30"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ToggleBadge({ checked, onChange, labelOn = 'ظاهر', labelOff = 'مخفي' }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`rounded-full px-3 py-1 text-[10px] font-extrabold transition-colors ${
        checked
          ? 'bg-[#F0C14B] text-[#07060A]'
          : 'border border-[#FF1744]/50 bg-[#FF1744]/15 text-[#FF1744]'
      }`}
    >
      {checked ? labelOn : labelOff}
    </button>
  );
}
