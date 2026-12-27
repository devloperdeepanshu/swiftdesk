const EARTH_RADIUS_M = 6371000;
const MIN_RADIUS = 50;
const MAX_RADIUS = 2000;
// A phone indoors is rarely exact, so part of its reported error is forgiven.
const MAX_GRACE_M = 100;
// Worse than this is a network/IP guess, not a position.
const MAX_ACCURACY_M = 500;

function validCoords(lat, lng) {
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  );
}

function distanceMeters(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Returns null when the request may proceed, otherwise { code, message }. */
function checkGeoFence(fence, location) {
  if (!fence?.enabled || !validCoords(fence.lat, fence.lng)) return null;

  const { lat, lng, accuracy } = location || {};
  if (!validCoords(lat, lng) || !(typeof accuracy === 'number' && accuracy >= 0)) {
    return { code: 'LOCATION_REQUIRED', message: 'Please allow location access to order. Ordering works only at the restaurant.' };
  }
  if (accuracy > MAX_ACCURACY_M) {
    return { code: 'LOCATION_INACCURATE', message: 'Your location is not precise enough. Turn on GPS / precise location and try again, or order with the staff.' };
  }
  const allowed = fence.radiusMeters + Math.min(accuracy, MAX_GRACE_M);
  if (distanceMeters(fence, { lat, lng }) > allowed) {
    return { code: 'OUTSIDE_AREA', message: 'You seem to be away from the restaurant. Ordering works only inside the restaurant area.' };
  }
  return null;
}

module.exports = { checkGeoFence, distanceMeters, validCoords, MIN_RADIUS, MAX_RADIUS };
