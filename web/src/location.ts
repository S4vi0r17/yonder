import type { Location } from './connection.ts';

export function watchLocation(onChange: (location: Location) => void, onDenied: () => void): () => void {
  const watch = navigator.geolocation.watchPosition(
    ({ coords }) => onChange({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }),
    (error) => {
      if (error.code === error.PERMISSION_DENIED) onDenied();
    },
    { enableHighAccuracy: true, maximumAge: 10_000 },
  );
  return () => navigator.geolocation.clearWatch(watch);
}
