// The API returns UTC ISO strings. Intl formats them in the browser's own time zone.

const dateTime = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
const dateOnly = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" })
// Weekly buckets are cut in Asia/Kolkata on the server, so label them in the same zone.
const weekLabel = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })

/** "17 Dec 2026, 09:30" */
export const full = (iso: string) => dateTime.format(new Date(iso))

/** "17 Dec 2026" */
export const day = (iso: string) => dateOnly.format(new Date(iso))

/** "15 Dec": start of a stats week */
export const week = (iso: string) => weekLabel.format(new Date(iso))

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

/** "3 days ago" */
export function ago(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return "just now"
}
