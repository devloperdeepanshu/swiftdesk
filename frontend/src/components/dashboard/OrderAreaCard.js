import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getCurrentLocation } from '../../utils/location';

const AREAS = [50, 100, 150, 300, 500, 1000];

function OrderAreaCard() {
  const { restaurant, setRestaurant } = useAuth();
  const toast = useToast();
  const saved = restaurant?.geoFence || {};
  const hasLocation = typeof saved.lat === 'number' && typeof saved.lng === 'number';
  const radius = saved.radiusMeters || 150;
  const [busy, setBusy] = useState(false);

  async function save(changes, done) {
    const res = await api.put('/restaurant/location', {
      enabled: Boolean(saved.enabled),
      lat: saved.lat ?? null,
      lng: saved.lng ?? null,
      radiusMeters: radius,
      ...changes,
    });
    setRestaurant(res.data.data.restaurant);
    toast.success(done);
  }

  async function run(task) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      toast.error(err.response?.data?.message || err.locationMessage || 'Could not save the ordering area.');
    } finally {
      setBusy(false);
    }
  }

  const setHere = () =>
    run(async () => {
      const here = await getCurrentLocation();
      // A rough fix would lock real guests out.
      if (here.accuracy > 100) {
        toast.error(`Location is only accurate to ${Math.round(here.accuracy)} m. Use a phone with GPS on, near the entrance or a window.`);
        return;
      }
      await save({ lat: here.lat, lng: here.lng, enabled: true }, 'Location saved. QR ordering now works only in this area.');
    });

  return (
    <section className="sd-panel p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <MapPin className="w-5 h-5 shrink-0 mt-0.5 text-blue-600" />
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            QR ordering area · {saved.enabled ? `On, within ${radius} m` : 'Off'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {saved.enabled
              ? 'Guests must be at the restaurant to order or call staff from the QR menu.'
              : 'Anyone with your QR link can order, even from home. Set your location while you are at the restaurant.'}
          </p>
          {hasLocation && (
            <a
              href={`https://www.google.com/maps?q=${saved.lat},${saved.lng}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Check saved location on map
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="sd-input !w-auto !py-2"
          aria-label="Ordering area radius"
          value={radius}
          disabled={busy}
          onChange={(e) => run(() => save({ radiusMeters: Number(e.target.value) }, 'Area updated.'))}
        >
          {AREAS.map((m) => (
            <option key={m} value={m}>{m >= 1000 ? `${m / 1000} km` : `${m} m`}</option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={setHere} className="sd-btn-primary !py-2">
          {busy ? 'Please wait…' : hasLocation ? 'Update to my location' : 'Use my current location'}
        </button>
        {hasLocation && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => save({ enabled: !saved.enabled }, saved.enabled ? 'Location check turned off.' : 'Location check turned on.'))}
            className="sd-btn-secondary !py-2"
          >
            {saved.enabled ? 'Turn off' : 'Turn on'}
          </button>
        )}
      </div>
    </section>
  );
}

export default OrderAreaCard;
