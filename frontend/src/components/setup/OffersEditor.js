import React from 'react';

function OffersEditor({ offers, onChange }) {
  const update = (i, field, value) => onChange(offers.map((o, n) => (n === i ? { ...o, [field]: value } : o)));
  return (
    <div className="space-y-2">
      {offers.map((o, i) => (
        <div key={i} className="rounded-2xl border border-orange-100 p-3 space-y-2">
          <input className="sd-input" maxLength={80} placeholder="Offer, e.g. 10% off on lunch" value={o.title} onChange={(e) => update(i, 'title', e.target.value)} />
          <input className="sd-input" maxLength={160} placeholder="Details (optional), e.g. 12–3 pm, weekdays" value={o.detail} onChange={(e) => update(i, 'detail', e.target.value)} />
          <button type="button" className="text-xs font-bold text-rose-600" onClick={() => onChange(offers.filter((_, n) => n !== i))}>
            Remove
          </button>
        </div>
      ))}
      {offers.length < 6 && (
        <button type="button" className="sd-btn-secondary !text-xs" onClick={() => onChange([...offers, { title: '', detail: '' }])}>
          + Add offer
        </button>
      )}
      <p className="text-xs text-slate-500">Offers are shown on the QR menu. Apply the discount at billing time.</p>
    </div>
  );
}

export default OffersEditor;
