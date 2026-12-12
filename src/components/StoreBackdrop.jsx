import React from 'react';
import { useStore } from '../context/StoreContext';
import { BRAND_IDENTITY_IMAGE } from '../data/defaultStoreData';

const StoreBackdrop = React.memo(function StoreBackdrop() {
  const { cms } = useStore();
  const bgUrl = cms.general.backgroundImageUrl || BRAND_IDENTITY_IMAGE;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <img
        src={bgUrl}
        alt=""
        loading="eager"
        decoding="async"
        fetchPriority="low"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center opacity-20 scale-105"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 15%, rgba(255, 45, 120, 0.08) 0%, rgba(7, 6, 10, 0.88) 48%, rgba(7, 6, 10, 0.96) 100%)',
        }}
      />
    </div>
  );
});

export default StoreBackdrop;
