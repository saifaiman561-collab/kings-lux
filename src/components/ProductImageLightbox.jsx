import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(t1, t2) {
  const dx = t2.clientX - t1.clientX;
  const dy = t2.clientY - t1.clientY;
  return Math.hypot(dx, dy);
}

export default function ProductImageLightbox({
  images,
  activeIndex,
  onChangeIndex,
  productName,
  onClose,
}) {
  const safeImages = Array.isArray(images) && images.length > 0 ? images : [BRAND_IDENTITY_IMAGE];
  const safeIndex =
    ((Number(activeIndex) || 0) % safeImages.length + safeImages.length) % safeImages.length;
  const currentImg = safeImages[safeIndex] || BRAND_IDENTITY_IMAGE;

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [swipeDragX, setSwipeDragX] = useState(0);

  const stageRef = useRef(null);
  const lastTapRef = useRef(0);
  const pointerDragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0 });
  const touchRef = useRef({
    mode: 'none',
    startDistance: 0,
    startScale: 1,
    startX: 0,
    startY: 0,
    startOffset: { x: 0, y: 0 },
    deltaX: 0,
    deltaY: 0,
  });

  const clampOffset = useCallback((x, y, nextScale) => {
    if (nextScale <= 1.01) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const w = rect?.width || window.innerWidth;
    const h = rect?.height || window.innerHeight;
    const maxX = ((nextScale - 1) * w) / 2;
    const maxY = ((nextScale - 1) * h) / 2;
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  }, []);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setSwipeDragX(0);
  }, []);

  useEffect(() => {
    resetZoom();
  }, [safeIndex, resetZoom]);

  const goPrev = useCallback(() => {
    if (safeImages.length <= 1) return;
    onChangeIndex((safeIndex - 1 + safeImages.length) % safeImages.length);
  }, [onChangeIndex, safeImages.length, safeIndex]);

  const goNext = useCallback(() => {
    if (safeImages.length <= 1) return;
    onChangeIndex((safeIndex + 1) % safeImages.length);
  }, [onChangeIndex, safeImages.length, safeIndex]);

  const adjustScale = useCallback(
    (delta) => {
      setScale((prev) => {
        const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
        setOffset((cur) => clampOffset(cur.x, cur.y, next));
        return next;
      });
    },
    [clampOffset]
  );

  const toggleDoubleZoom = useCallback(() => {
    setScale((prev) => {
      if (prev > 1.2) {
        setOffset({ x: 0, y: 0 });
        return 1;
      }
      return 2.2;
    });
  }, []);

  // Lock background scroll and bind keyboard navigation
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        goPrev();
      } else if (e.key === 'ArrowLeft') {
        goNext();
      } else if (e.key === '+' || e.key === '=') {
        adjustScale(0.5);
      } else if (e.key === '-') {
        adjustScale(-0.5);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [adjustScale, goNext, goPrev, onClose]);

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      touchRef.current = {
        mode: 'pinch',
        startDistance: Math.max(1, dist),
        startScale: scale,
        startX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        startY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        startOffset: offset,
        deltaX: 0,
        deltaY: 0,
      };
      setSwipeDragX(0);
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        lastTapRef.current = 0;
        toggleDoubleZoom();
        touchRef.current.mode = 'none';
        return;
      }
      lastTapRef.current = now;

      const t = e.touches[0];
      touchRef.current = {
        mode: scale > 1.05 ? 'pan' : 'swipe',
        startDistance: 0,
        startScale: scale,
        startX: t.clientX,
        startY: t.clientY,
        startOffset: offset,
        deltaX: 0,
        deltaY: 0,
      };
    }
  };

  const handleTouchMove = (e) => {
    const state = touchRef.current;

    if (state.mode === 'pinch' && e.touches.length === 2) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextScale = clamp(state.startScale * (dist / state.startDistance), MIN_SCALE, MAX_SCALE);
      setScale(nextScale);
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const dx = midX - state.startX;
      const dy = midY - state.startY;
      setOffset(clampOffset(state.startOffset.x + dx, state.startOffset.y + dy, nextScale));
      return;
    }

    if (state.mode === 'pan' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - state.startX;
      const dy = t.clientY - state.startY;
      setOffset(clampOffset(state.startOffset.x + dx, state.startOffset.y + dy, scale));
      return;
    }

    if (state.mode === 'swipe' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - state.startX;
      const dy = t.clientY - state.startY;
      state.deltaX = dx;
      state.deltaY = dy;
      if (safeImages.length > 1 && Math.abs(dx) > Math.abs(dy)) {
        setSwipeDragX(clamp(dx * 0.35, -90, 90));
      }
    }
  };

  const handleTouchEnd = (e) => {
    const state = touchRef.current;
    if (
      state.mode === 'swipe' &&
      safeImages.length > 1 &&
      Math.abs(state.deltaX) > 48 &&
      Math.abs(state.deltaX) > Math.abs(state.deltaY)
    ) {
      if (state.deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
    setSwipeDragX(0);
    if (e.touches.length === 0) {
      touchRef.current.mode = 'none';
    }
  };

  const handleMouseDown = (e) => {
    if (scale <= 1.05) return;
    pointerDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onNativeWheel = (e) => {
      e.preventDefault();
      adjustScale(e.deltaY < 0 ? 0.25 : -0.25);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [adjustScale]);

  const handleMouseMove = (e) => {
    const drag = pointerDragRef.current;
    if (!drag.active || scale <= 1.05) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampOffset(drag.baseX + dx, drag.baseY + dy, scale));
  };

  const handleMouseUp = () => {
    pointerDragRef.current.active = false;
  };

  const translateX = scale > 1.02 ? offset.x : swipeDragX;
  const translateY = scale > 1.02 ? offset.y : 0;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={productName}
      className="fixed inset-0 z-[100] flex flex-col bg-[#050408] text-[#FFF6E8]"
    >
      {/* Top Controls Bar */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#D4A017]/25 bg-[#07060A]/90 px-3 sm:px-5 py-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#D4A017]/50 bg-[#140C12] px-3 text-xs font-bold text-[#F0C14B] active:scale-95"
        >
          <X className="h-4 w-4" />
          <span>إغلاق</span>
        </button>

        <span className="rounded-full border border-[#D4A017]/30 bg-[#140C12] px-3 py-1 text-xs font-extrabold text-[#FFF1B8] tabular-nums">
          {safeIndex + 1} / {safeImages.length}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={scale <= MIN_SCALE}
            onClick={() => adjustScale(-0.5)}
            aria-label="تصغير"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B] disabled:opacity-35 active:scale-95"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={resetZoom}
            aria-label="إعادة ضبط التكبير"
            className="min-w-[3.2rem] rounded-full border border-[#D4A017]/35 bg-[#140C12] px-2 py-1.5 text-[11px] font-extrabold text-[#FFF1B8] tabular-nums"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            type="button"
            disabled={scale >= MAX_SCALE}
            onClick={() => adjustScale(0.5)}
            aria-label="تكبير"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A017]/40 bg-[#140C12] text-[#F0C14B] disabled:opacity-35 active:scale-95"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          {scale > 1.05 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="إعادة الحجم الأصلي"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-[#FF2D78]/45 bg-[#FF2D78]/15 text-[#FF4FA3]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Zoom / Pinch / Pan Viewport */}
      <div
        ref={stageRef}
        onClick={(e) => {
          if (e.target === e.currentTarget && scale <= 1.02) {
            onClose();
          }
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="relative flex-1 overflow-hidden flex items-center justify-center p-3 sm:p-6 touch-none select-none"
      >
        <img
          src={currentImg}
          alt={productName}
          referrerPolicy="no-referrer"
          draggable={false}
          onDoubleClick={toggleDoubleZoom}
          style={{
            transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
          }}
          className={`max-h-full max-w-full w-auto h-auto rounded-2xl object-contain transition-transform duration-75 ${
            scale > 1.05 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
        />

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="الصورة السابقة"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-[#D4A017]/55 bg-[#140C12]/90 text-[#F0C14B] shadow-lg active:scale-90"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="الصورة التالية"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-[#D4A017]/55 bg-[#140C12]/90 text-[#F0C14B] shadow-lg active:scale-90"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnail Strip + Hint */}
      <div className="shrink-0 border-t border-[#D4A017]/20 bg-[#07060A]/90 px-3 py-2.5 space-y-2 backdrop-blur-md">
        {safeImages.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {safeImages.map((url, idx) => (
              <button
                key={`${idx}-${url.slice(-24)}-${url.length}`}
                type="button"
                onClick={() => onChangeIndex(idx)}
                aria-label={`عرض صورة ${idx + 1}`}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 bg-[#140C12] p-0.5 transition-all ${
                  idx === safeIndex
                    ? 'border-[#F0C14B] scale-105'
                    : 'border-[#D4A017]/25 opacity-65 hover:opacity-100'
                }`}
              >
                <img
                  src={url}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-lg object-contain"
                />
              </button>
            ))}
          </div>
        )}
        <p className="text-center text-[11px] text-[#CDB8A4]/75">
          اضغط مرتين أو استخدم إصبعين للتكبير والتصغير · اسحب للتنقل بين الصور
        </p>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
