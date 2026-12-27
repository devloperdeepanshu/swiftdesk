// Needs HTTPS (or localhost): browsers refuse location on plain http.
export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    const fail = (locationMessage) => reject(Object.assign(new Error(locationMessage), { locationMessage }));
    if (!navigator.geolocation) {
      fail('This browser cannot share location. Please order with the staff.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (err) =>
        fail(
          err.code === 1
            ? 'Location is blocked. Allow it for this site in your browser settings, then try again.'
            : 'Could not get your location. Turn on GPS and try again.'
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  });
}
