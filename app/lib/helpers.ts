/** Small shared helpers (formatting, request errors, client-side paging). */

export const PAGE_SIZE = 10;

/** Build an Error from an axios error, with a friendly message when the backend is down. */
export function requestError(e: any, fallback: string) {
  return new Error(
    e?.response?.data?.message ||
      (e?.code === "ERR_NETWORK" ? "Can't reach the server. Is the backend running?" : e?.message) ||
      fallback
  );
}

/** Backend list endpoints answer either with an array or with { data } / { items }. */
export function unwrapList(data: any): any[] {
  return Array.isArray(data) ? data : data?.data ?? data?.items ?? [];
}

/** Slice a list for the DataTable footer. */
export function paginate<T>(rows: T[], page: number, size = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, totalPages);
  return { rows: rows.slice((current - 1) * size, current * size), totalPages };
}

export const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");

export const fmtDate = (s?: string) =>
  s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "–";

export const fmtTime = (s?: string) =>
  s ? new Date(s).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "–";

export const todayStr = () => new Date().toISOString().slice(0, 10);

export const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);

/** Floor 0 is the ground floor. */
export const floorLabel = (n: number) => (n === 0 ? "Ground floor" : `Floor ${n}`);

/** A block with `total` floors has floors 0 .. total-1 (0 = ground). */
export const floorNumbers = (total: number) => Array.from({ length: Math.max(1, Number(total) || 1) }, (_, i) => i);

/** "1" -> "1st year" ... "5" -> "5th year". */
export const studyYearLabel = (y: string | number) => {
  const n = Number(y);
  return `${n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`} year`;
};

const YEAR_WORDS: Record<string, string[]> = {
  "1": ["1", "1st", "i", "first"],
  "2": ["2", "2nd", "ii", "second"],
  "3": ["3", "3rd", "iii", "third"],
  "4": ["4", "4th", "iv", "fourth"],
  "5": ["5", "5th", "v", "fifth"],
};

/** A student's year as written ("1st year", "II", "first") -> "1" ... "5". "" when it is not a year of study. Same rule as the backend. */
export const normStudyYear = (v?: string | null): string => {
  const t = String(v ?? "").trim().toLowerCase().replace(/\s*year\s*$/, "").trim();
  return Object.keys(YEAR_WORDS).find((y) => YEAR_WORDS[y].includes(t)) ?? "";
};

/** Most years a program can have (the longest year of study the system knows). */
export const MAX_STUDY_YEAR = 5;

/** Years 1..duration of a program ("1".."4" for a 4-year course). 5 years when the duration is not known. */
export const programYears = (durationYears?: number | null): string[] =>
  Array.from({ length: Math.min(MAX_STUDY_YEAR, Math.max(1, Number(durationYears) || MAX_STUDY_YEAR)) }, (_, i) => String(i + 1));
