import React from 'react';

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl card-kings p-2.5 space-y-2.5" aria-hidden="true">
      <div className="aspect-square w-full rounded-2xl kings-shimmer" />
      <div className="space-y-2 px-1 pb-1">
        <div className="h-3.5 w-4/5 rounded-lg kings-shimmer" />
        <div className="h-3 w-2/5 rounded-lg kings-shimmer" />
        <div className="h-9 w-full rounded-xl kings-shimmer" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}
