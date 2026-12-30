import React from 'react';

// Placeholders shaped like the content that is about to appear.
const Bar = ({ className = '' }) => <span className={`sd-shimmer ${className}`} />;

function Wrap({ className = '', children }) {
  return (
    <div className={className} role="status">
      <span className="sr-only">Loading</span>
      {children}
    </div>
  );
}

const CARDS = {
  stat: () => (
    <>
      <Bar className="h-3 w-24" />
      <Bar className="h-8 w-28 mt-3" />
      <Bar className="h-3 w-20 mt-2" />
    </>
  ),
  food: () => (
    <>
      <Bar className="h-16 w-full !rounded-xl" />
      <Bar className="h-3.5 w-3/4 mt-3" />
      <Bar className="h-3 w-1/3 mt-2" />
    </>
  ),
  order: () => (
    <>
      <div className="flex justify-between gap-3">
        <Bar className="h-7 w-28" />
        <Bar className="h-7 w-16" />
      </div>
      <Bar className="h-3 w-40 mt-3" />
      <Bar className="h-3.5 w-5/6 mt-5" />
      <Bar className="h-3.5 w-2/3 mt-2" />
      <Bar className="h-10 w-full mt-5 !rounded-xl" />
    </>
  ),
  table: () => (
    <>
      <div className="flex justify-between gap-3">
        <Bar className="h-5 w-20" />
        <Bar className="h-5 w-16 !rounded-full" />
      </div>
      <Bar className="h-3 w-28 mt-2" />
      <Bar className="h-9 w-full mt-6 !rounded-xl" />
    </>
  ),
  person: () => (
    <div className="flex gap-3">
      <Bar className="h-11 w-11 shrink-0 !rounded-full" />
      <div className="flex-1">
        <Bar className="h-4 w-1/2" />
        <Bar className="h-3 w-3/4 mt-2" />
        <Bar className="h-8 w-full mt-4" />
      </div>
    </div>
  ),
};

export function CardsSkeleton({ variant = 'stat', count = 4, className = 'grid grid-cols-2 xl:grid-cols-4 gap-4' }) {
  const Body = CARDS[variant];
  return (
    <Wrap className={className}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="sd-panel p-4"><Body /></div>
      ))}
    </Wrap>
  );
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <Wrap className="sd-panel divide-y divide-slate-100">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="p-4 flex items-center gap-3">
          <Bar className="h-9 w-9 shrink-0 !rounded-xl" />
          <div className="flex-1">
            <Bar className="h-3.5 w-2/5" />
            <Bar className="h-3 w-3/5 mt-2" />
          </div>
          <Bar className="h-3.5 w-14" />
        </div>
      ))}
    </Wrap>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <Bar className="h-24 w-full !rounded-2xl" />
      <CardsSkeleton />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="sd-panel p-5 lg:col-span-2">
          <Bar className="h-4 w-48" />
          <div className="flex items-end gap-3 h-44 mt-5">
            {[40, 65, 50, 80, 55, 70, 90].map((h, i) => (
              <span key={i} className="flex-1 flex items-end h-full">
                <span className="sd-shimmer w-full" style={{ height: `${h}%` }} />
              </span>
            ))}
          </div>
        </div>
        <ListSkeleton rows={3} />
      </div>
    </div>
  );
}
