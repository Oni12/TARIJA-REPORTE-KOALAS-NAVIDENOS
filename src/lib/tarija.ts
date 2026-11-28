export const TARIJA_CENTER: [number, number] = [-21.5355, -64.7329];

export const TARIJA_BOUNDS: [[number, number], [number, number]] = [
  [-21.62, -64.83],
  [-21.44, -64.63],
];

export function distanceMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const MAX_REPORT_DISTANCE_M = 3000;