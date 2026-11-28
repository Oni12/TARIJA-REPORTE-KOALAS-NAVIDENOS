export const TARIJA_CENTER: [number, number] = [-21.5355, -64.7329];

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

// Área amplia: departamento de Tarija con margen generoso.
export const TARIJA_BBOX: {
  south: number;
  west: number;
  north: number;
  east: number;
} = {
  south: -22.4,
  west: -65.3,
  north: -21.0,
  east: -64.2,
};

export function isInTarija(lat: number, lon: number) {
  return (
    lat >= TARIJA_BBOX.south &&
    lat <= TARIJA_BBOX.north &&
    lon >= TARIJA_BBOX.west &&
    lon <= TARIJA_BBOX.east
  );
}

export const MAX_REPORT_DISTANCE_M = 25000;
export const MAX_EVIDENCE_DISTANCE_M = 250;