import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Edit3,
  LogOut,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';
import { openSafeExternalUrl, readImageFileAsDataUrl } from '../utils/cmsLogic';
import CmsIcon from '../components/CmsIcon';
import PWAInstallBanner from '../components/PWAInstallBanner';

export default function AccountPage() {
  const navigate = useNavigate();
  const { cms, t, profile, setProfile, resetCustomerSession } = useStore();

  const visibleGroups = [...(cms.accountGroups || [])]
    .filter((g) => g.visible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const [openGroups, setOpenGroups] = useState(() => {
    const initial = {};
    (cms.accountGroups || []).forEach((g) => {
      initial[g.id] = true;
    });
    return initial;
  });

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name || '');
  const [phoneInput, setPhoneInput] = useState(profile.phone || '');
  const [avatarInput, setAvatarInput] = useState(profile.avatarUrl || BRAND_IDENTITY_IMAGE);
  const [avatarError, setAvatarError] = useState('');

  const [activeModal, setActiveModal] = useState(null); // 'share' | 'language' | null

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenEdit = () => {
    setNameInput(profile.name || '');
    setPhoneInput(profile.phone || '');
    setAvatarInput(profile.avatarUrl || BRAND_IDENTITY_IMAGE);
    setAvatarError('');
    setEditOpen(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setProfile((prev) => ({
      ...prev,
      name: nameInput.trim() || prev.name,
      phone: phoneInput.trim(),
      avatarUrl: avatarInput.trim() || BRAND_IDENTITY_IMAGE,
    }));
    setEditOpen(false);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setAvatarInput(dataUrl);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'تعذر قراءة الصورة المختارة.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRowClick = (row) => {
    if (row.actionType === 'route') {
      navigate(row.actionValue || '/');
      return;
    }
    if (row.actionType === 'page') {
      navigate(`/page/${row.actionValue}`);
      return;
    }
    if (row.actionType === 'external' && row.actionValue) {
      openSafeExternalUrl(row.actionValue);
      return;
    }
    if (row.actionType === 'modal') {
      if (row.actionValue === 'share') {
        navigator.clipboard?.writeText(window.location.origin).catch(() => {});
        setActiveModal('share');
      } else if (row.actionValue === 'language') {
        setActiveModal('language');
      }
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-3 sm:px-6 pt-3 pb-28 space-y-4">
      {/* Black-Gold Gradient Profile Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-[#F0C14B]/55 bg-gradient-to-l from-[#1C1018] via-[#271C0B] to-[#0E070A] p-4 sm:p-6 shadow-[0_18px_38px_-14px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#F0C14B] p-0.5 bg-[#07060A] shadow-[0_0_16px_rgba(240,193,75,0.3)] overflow-hidden">
              <img
                src={profile.avatarUrl || BRAND_IDENTITY_IMAGE}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-xl object-cover"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h1 className="text-base sm:text-lg font-extrabold text-gold-metallic truncate">
                {profile.name}
              </h1>
              {profile.phone && (
                <p className="text-xs text-[#CDB8A4] font-mono" dir="ltr">
                  {profile.phone}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenEdit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl btn-gold-metallic px-3.5 py-1.5 text-xs shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{t('account_edit_btn')}</span>
          </button>
        </div>
      </section>

      {/* Collapsible CMS Accordion Groups */}
      <div className="space-y-3">
        {visibleGroups.map((group) => {
          const isOpen = openGroups[group.id] !== false;
          const visibleRows = [...(group.rows || [])]
            .filter((r) => r.visible)
            .sort((a, b) => (a.order || 0) - (b.order || 0));

          if (visibleRows.length === 0) return null;

          return (
            <section
              key={group.id}
              className="overflow-hidden rounded-3xl card-kings"
            >
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-right hover:bg-[#1C1018]/70 transition-colors"
              >
                <span className="text-sm font-extrabold text-gold-metallic">{group.title}</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#F0C14B] transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="divide-y divide-[#D4A017]/15 border-t border-[#D4A017]/20">
                  {visibleRows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => handleRowClick(row)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right hover:bg-[#1C1018]/50 transition-colors active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4A017]/30 bg-[#07060A] text-[#F0C14B]">
                          <CmsIcon name={row.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-bold text-[#FFF6E8] truncate">
                            {row.title}
                          </span>
                          {row.subtitle && (
                            <span className="block text-[11px] text-[#CDB8A4] truncate">
                              {row.subtitle}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {row.badgeText && (
                          <span className="rounded-full bg-[#FF2D78]/20 border border-[#FF4FA3]/55 px-2.5 py-0.5 text-[10px] font-bold text-[#FFF1B8]">
                            {row.badgeText}
                          </span>
                        )}
                        <ChevronLeft className="h-4 w-4 text-[#CDB8A4]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Android App & PWA Install Card */}
      <PWAInstallBanner />

      {/* Red Logout Button + Small Admin Link + Dynamic Version */}
      <div className="space-y-3 pt-2">
        <button
          type="button"
          onClick={resetCustomerSession}
          className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-2xl border border-[#FF1744]/70 bg-[#FF1744]/15 text-xs sm:text-sm font-extrabold text-[#FF1744] hover:bg-[#FF1744]/25 active:scale-[0.99] transition-all"
        >
          <LogOut className="h-4 w-4" />
          <span>{t('account_logout_btn')}</span>
        </button>

        <div className="flex items-center justify-between px-2 pt-1 text-[11px] text-[#CDB8A4]">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 font-bold text-[#2F7BFF] hover:text-[#F0C14B] transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{t('admin_entry_label')}</span>
          </Link>

          <span className="font-mono">
            {t('account_version_prefix')} {cms.general.version}
          </span>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/85 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-3xl card-kings p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-gold-metallic">
                {t('account_edit_btn')}
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4A017]/30 bg-[#07060A] text-[#CDB8A4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block mb-1 font-bold text-[#CDB8A4]">
                  {t('account_name_label')}
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-[#FFF6E8] focus:border-[#F0C14B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-[#CDB8A4]">
                  {t('account_phone_label')}
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D4A017]/35 bg-[#07060A] px-3 py-2.5 text-[#FFF6E8] focus:border-[#F0C14B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-[#CDB8A4]">
                  {t('account_avatar_label')}
                </label>
                <div className="flex items-center gap-2.5">
                  <img
                    src={avatarInput || BRAND_IDENTITY_IMAGE}
                    alt=""
                    className="h-12 w-12 rounded-xl object-cover border border-[#D4A017]/40 shrink-0"
                  />
                  <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4A017]/40 bg-[#07060A] px-3 py-2.5 font-bold text-[#F0C14B] hover:border-[#F0C14B]">
                    <Upload className="h-4 w-4" />
                    <span>{t('account_avatar_label')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {avatarError && (
                  <p className="mt-1.5 text-[11px] font-bold text-[#FF1744]">{avatarError}</p>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[42px] rounded-2xl btn-gold-metallic text-xs"
              >
                {t('account_save_btn')}
              </button>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="min-h-[42px] rounded-2xl border border-[#D4A017]/35 bg-[#07060A] px-4 text-xs font-bold text-[#CDB8A4]"
              >
                {t('cancel_btn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Share / Language Modals */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl card-kings p-5 text-center space-y-4">
            {activeModal === 'share' ? (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FF2D78]/20 border border-[#FF4FA3] text-[#FF4FA3]">
                  <Check className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[#FFF6E8]">{t('share_done_msg')}</p>
              </>
            ) : (
              <>
                <h2 className="text-base font-extrabold text-gold-metallic">
                  {t('language_modal_title')}
                </h2>
                <div className="rounded-2xl border border-[#F0C14B] bg-[#07060A] px-4 py-3 text-xs font-bold text-[#FFF1B8] flex items-center justify-between">
                  <span>{t('language_arabic_label')}</span>
                  <Check className="h-4 w-4 text-[#F0C14B]" />
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="w-full min-h-[42px] rounded-2xl btn-gold-metallic text-xs"
            >
              {t('account_save_btn')}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
