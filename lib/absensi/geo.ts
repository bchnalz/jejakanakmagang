// Geofence math. Coordinates are [lat, lng] in degrees. The area is small
// (a few hundred metres), so a flat projection around the area is accurate
// to well under a metre.

export type Titik = [number, number];

const M_PER_DEG = 111_320;

function proyeksi(lat0: number) {
  const k = Math.cos((lat0 * Math.PI) / 180);
  return ([lat, lng]: Titik): [number, number] => [lng * M_PER_DEG * k, lat * M_PER_DEG];
}

/** Ray casting: true when the point lies inside the polygon. */
export function diDalam(p: Titik, poli: Titik[]): boolean {
  let dalam = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [yi, xi] = poli[i];
    const [yj, xj] = poli[j];
    if (yi > p[0] !== yj > p[0] && p[1] < ((xj - xi) * (p[0] - yi)) / (yj - yi) + xi) dalam = !dalam;
  }
  return dalam;
}

/** Distance in metres from the point to the polygon's edge (0 when inside). */
export function jarakKeArea(p: Titik, poli: Titik[]): number {
  if (poli.length < 3) return Infinity;
  if (diDalam(p, poli)) return 0;
  const f = proyeksi(p[0]);
  const [px, py] = f(p);
  let min = Infinity;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [ax, ay] = f(poli[j]);
    const [bx, by] = f(poli[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
    min = Math.min(min, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return min;
}

export function validPoligon(v: unknown): v is Titik[] {
  return (
    Array.isArray(v) &&
    v.length >= 3 &&
    v.length <= 200 &&
    v.every(
      (t) =>
        Array.isArray(t) && t.length === 2 &&
        Number.isFinite(t[0]) && Number.isFinite(t[1]) &&
        Math.abs(t[0]) <= 90 && Math.abs(t[1]) <= 180,
    )
  );
}

/**
 * Starting area: traced from the red line the admin drew around RSUD Sidoarjo
 * (Jl. Erlangga IX – Jl. Raya Surabaya-Mojokerto – Jl. Cendekia). Approximate:
 * the admin should check it on the map in Admin › Absensi and adjust.
 */
export const AREA_AWAL: Titik[] = [
  [-7.463837, 112.715], [-7.463989, 112.715417], [-7.464065, 112.716074], [-7.463913, 112.716146],
  [-7.463647, 112.716219], [-7.463571, 112.716365], [-7.463609, 112.716767], [-7.463837, 112.717168],
  [-7.464369, 112.717132], [-7.465129, 112.717022], [-7.466041, 112.716876], [-7.46674, 112.716716],
  [-7.466649, 112.71611], [-7.466573, 112.715672], [-7.466459, 112.715015], [-7.466193, 112.714227],
  [-7.465737, 112.714358], [-7.464901, 112.714686], [-7.464445, 112.714869],
];
