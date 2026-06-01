const TZ = 'Asia/Kolkata';
const LOCALE = 'en-IN';

/**
 * SQLite/FastAPI returns naive datetime strings like "2026-05-28T04:38:00.000000"
 * (no Z / +00:00). JS treats those as local time, so the IST conversion becomes a
 * no-op. Appending "Z" forces JS to treat the value as UTC before converting.
 */
const toUTCDate = (iso: string | Date): Date => {
  if (iso instanceof Date) return iso;
  // Already has timezone info → parse as-is
  if (/Z$|[+-]\d{2}:\d{2}$/.test(iso)) return new Date(iso);
  // Naive datetime → treat as UTC
  return new Date(iso + 'Z');
};

/** "28 May 2026, 10:08 am" */
export const formatDateTimeIST = (iso: string | Date): string =>
  toUTCDate(iso).toLocaleString(LOCALE, {
    timeZone: TZ,
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

/** "10:08 am" */
export const formatTimeIST = (iso: string | Date): string =>
  toUTCDate(iso).toLocaleTimeString(LOCALE, {
    timeZone: TZ,
    hour: '2-digit', minute: '2-digit',
  });

/** "10:08:05 am" */
export const formatTimeWithSecondsIST = (iso: string | Date): string =>
  toUTCDate(iso).toLocaleTimeString(LOCALE, {
    timeZone: TZ,
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

/** "Thursday, 28 May 2026" */
export const formatFullDateIST = (iso: string | Date): string =>
  toUTCDate(iso).toLocaleDateString(LOCALE, {
    timeZone: TZ,
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
