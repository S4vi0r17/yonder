import type { Location } from './connection.ts';
import { normalize } from './geo.ts';

// Lo que Safari agrega y TypeScript no conoce
interface SafariOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}
type SafariOrientation = { requestPermission?: () => Promise<'granted' | 'denied'> };

export const compass = { heading: null as number | null, needsCalibration: false, hasOnlyRelativeReadings: false };

/** En iPhone el permiso solo se puede pedir dentro de un toque. */
export async function startCompass(): Promise<void> {
  if (!('DeviceOrientationEvent' in window)) return;
  const { requestPermission } = DeviceOrientationEvent as unknown as SafariOrientation;
  await requestPermission?.call(DeviceOrientationEvent).catch((error) => console.warn('Sin permiso de brújula', error));
  // Se escucha aunque el permiso falle: Chrome puede negarlo y mandar lecturas igual
  for (const event of ['deviceorientationabsolute', 'deviceorientation']) {
    window.addEventListener(event, (reading) => read(reading as SafariOrientationEvent));
  }
}

function read(event: SafariOrientationEvent) {
  const heading = headingFrom(event);
  if (heading === null) {
    if (event.alpha !== null) compass.hasOnlyRelativeReadings = true;
    return;
  }
  compass.heading = normalize(heading + screen.orientation.angle);
  compass.needsCalibration = (event.webkitCompassAccuracy ?? 0) < 0;
}

function headingFrom(event: SafariOrientationEvent): number | null {
  if (event.webkitCompassHeading !== undefined) return event.webkitCompassHeading;
  // Un alpha relativo no sabe dónde está el norte
  return event.absolute && event.alpha !== null ? 360 - event.alpha : null;
}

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
