/**
 * Times are stored as local site time (no offset) and the site is in India, so every
 * timestamp is shown as IST. One place to change if a site uses another zone.
 */
export const TZ = "IST"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "00:01" */
export function hhmm(iso: string): string {
  return iso.slice(11, 16)
}

/** "00:01:00" */
export function hhmmss(iso: string): string {
  return iso.slice(11, 19)
}

/** "1 Dec 2026, 00:01:00 IST" (for tooltips). */
export function full(iso: string): string {
  const [d, t = ""] = iso.split("T")
  const [y, m, day] = d.split("-")
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${y}, ${t.slice(0, 8)} ${TZ}`
}
