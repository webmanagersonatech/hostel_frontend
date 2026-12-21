import api from "./authRequest";
import { requestError } from "@/app/lib/helpers";

// Backend: app.use('/api/hostel-students', ...)  — used by the Students page (list / add / edit / delete).
const BASE = "/hostel-students";

export interface Student {
  id: string;
  hostelId: string;
  hostelName: string;
  studentCode: string;
  username?: string;
  regNo: string;
  firstname: string;
  lastname: string;
  name: string;
  dob: string;
  gender: "Male" | "Female" | "";
  phone: string;
  email: string;
  college: string;
  program: string;
  year: string;
  academicYear: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  guardianRelation: string;
  address: string;
  hostelReason: string;
  level: "SCHOOL" | "DIPLOMA" | "UG" | "PG" | "PG_DIPLOMA" | "";
  category: string;
  country: string;
  state: string;
  city: string;
  source: "crm" | "manual";
  status: "active" | "inactive";
  /** Set when the bed was vacated (the student is then inactive). */
  vacatedAt: string | null;
  vacateReason: string;
  /** Current bed — empty / false when the student has not been allocated yet. */
  allocated: boolean;
  allocationId: string;
  blockName: string;
  roomNumber: string;
  floor: number | null;
  bedNo: number | null;
  roomType: string;
}

const fromStudent = (d: any): Student => ({
  id: String(d.id ?? d._id),
  hostelId: d.hostelId ?? "",
  hostelName: d.hostelName ?? "",
  studentCode: d.studentCode ?? "",
  regNo: d.regNo ?? "",
  firstname: d.firstname ?? "",
  lastname: d.lastname ?? "",
  name: d.name || [d.firstname, d.lastname].filter(Boolean).join(" ").trim() || d.studentCode || "Unknown",
  dob: d.dob ?? "",
  gender: d.gender ?? "",
  phone: d.phone ?? "",
  email: d.email ?? "",
  college: d.college ?? "",
  program: d.program ?? "",
  year: d.year ?? "",
  academicYear: d.academicYear ?? "",
  guardianName: d.guardianName ?? "",
  guardianPhone: d.guardianPhone ?? "",
  guardianEmail: d.guardianEmail ?? "",
  guardianRelation: d.guardianRelation ?? "",
  address: d.address ?? "",
  hostelReason: d.hostelReason ?? "",
  level: d.level ?? "",
  category: d.category ?? "",
  country: d.country ?? "",
  state: d.state ?? "",
  city: d.city ?? "",
  source: d.source ?? "manual",
  status: d.status ?? "active",
  vacatedAt: d.vacatedAt ?? null,
  vacateReason: d.vacateReason ?? "",
  allocated: !!d.allocated,
  allocationId: d.allocationId ?? "",
  blockName: d.blockName ?? "",
  roomNumber: d.roomNumber ?? "",
  floor: d.floor ?? null,
  bedNo: d.bedNo ?? null,
  roomType: d.roomType ?? "",
});

export interface StudentPage {
  docs: Student[];
  totalDocs: number;
  totalPages: number;
  page: number;
  /** Returned by the backend so the academic-year dropdown can be populated. */
  academicYears?: string[];
}

export async function listStudents(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  gender?: string;
  hostelId?: string;
  /** "yes" = has a bed, "no" = waiting for a bed. */
  allocated?: string;
  /** "yes" = only vacated students, "no" = hide vacated students. */
  vacated?: string;
  // NEW: narrow by institution (college) and course / academic year.
  instituteId?: string;
  programId?: string;
  academicYear?: string;
  /** Year of study: "1" .. "5". */
  year?: string;
  /** Day the student was added, from / to (YYYY-MM-DD, whole days in India time). */
  startDate?: string;
  endDate?: string;
}): Promise<StudentPage> {
  try {
    const query: Record<string, string | number> = {};
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== "all") query[k] = v;
    });
    const { data } = await api.get(BASE, { params: query });
    const p = data?.students;
    if (!p) throw new Error(data?.message || "Failed to load students.");
    return {
      docs: (p.docs ?? []).map(fromStudent),
      totalDocs: p.totalDocs ?? 0,
      totalPages: p.totalPages ?? 1,
      page: p.page ?? 1,
      academicYears: data?.academicYears ?? [],
    };
  } catch (error: any) {
    throw requestError(error, "Could not load students.");
  }
}

const STUDENT_FIELDS = [
  "name", "dob", "gender", "phone", "email", "regNo", "college", "program",
  "year", "academicYear", "guardianName", "guardianPhone", "guardianEmail", "guardianRelation", "address", "hostelReason", "level", "category", "country", "state", "city", "status",
];

function toBody(b: Record<string, any>, isNew: boolean) {
  const body: Record<string, any> = {};
  for (const k of STUDENT_FIELDS) {
    const v = typeof b[k] === "string" ? b[k].trim() : b[k];
    if (v === undefined || v === null) continue;
    if (v === "" && isNew) continue;
    body[k] = v;
  }
  if (isNew) {
    delete body.status;
    if (b.hostelId) body.hostelId = b.hostelId;
  }
  return body;
}

export async function createStudent(data: Record<string, any>): Promise<Student> {
  try {
    const res = await api.post(BASE, toBody(data, true));
    return fromStudent(res.data?.data);
  } catch (error: any) {
    throw requestError(error, "Could not add the student.");
  }
}

export async function updateStudent(id: string, data: Record<string, any>): Promise<Student> {
  try {
    const res = await api.put(`${BASE}/${id}`, toBody(data, false));
    return fromStudent(res.data);
  } catch (error: any) {
    throw requestError(error, "Could not update the student.");
  }
}

export async function deleteStudent(id: string): Promise<void> {
  try {
    await api.delete(`${BASE}/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not remove the student.");
  }
}
/** What the Bulk vacate dialog sends. At least an academic year or a year of study is required. */
export interface BulkVacateInput {
  hostelId?: string;
  instituteId?: string;
  academicYear?: string;
  /** Year of study: "1" .. "5". */
  year?: string;
  reason?: string;
  /** false (default): students who still owe fees for their current year are skipped. */
  includeDues?: boolean;
}

export interface BulkVacateSummary {
  /** Students matching the filters. */
  count: number;
  /** Fee for their current year fully paid. */
  paidCount: number;
  /** No fee structure set for their current year (nothing owed). */
  noFeeCount: number;
  /** Still owe fees for their current year. */
  dueCount: number;
  dueTotal: number;
  dues: { id: string; name: string; studentCode: string; year: string; balance: number }[];
  /** Bulk promote only: students whose program ends before the year they would move to. */
  beyondCount?: number;
  beyond?: { id: string; name: string; studentCode: string; program: string; duration: number }[];
}

/** Who matches and who still owes fees (nothing is changed). */
export async function previewBulkVacate(input: BulkVacateInput): Promise<BulkVacateSummary> {
  try {
    return (await api.post(`${BASE}/bulk-vacate`, { ...input, preview: true })).data;
  } catch (error: any) {
    throw requestError(error, "Could not count the students.");
  }
}

/** Vacates every matching student whose current-year fee is cleared (or all, with includeDues). */
export async function bulkVacateStudents(input: BulkVacateInput): Promise<{ vacated: number; bedsFreed: number; skipped: number }> {
  try {
    const d = (await api.post(`${BASE}/bulk-vacate`, input)).data;
    return { vacated: d.vacated ?? 0, bedsFreed: d.bedsFreed ?? 0, skipped: d.skipped ?? 0 };
  } catch (error: any) {
    throw requestError(error, "Could not vacate the students.");
  }
}

/** What the Move to next year dialog sends. */
export interface BulkPromoteInput {
  hostelId?: string;
  instituteId?: string;
  /** Only students of this program (filter). */
  programId?: string;
  /** Only students of this academic year (filter). */
  academicYear?: string;
  /** Year of study to move FROM: "1" .. "5" (required). */
  year: string;
  /** Year of study to move TO (default: year + 1). */
  toYear?: string;
  /** New academic year to give them, e.g. "2026-27" (optional). */
  toAcademicYear?: string;
  /** false (default): students who still owe this year's fee stay where they are. */
  includeDues?: boolean;
}

/** Who matches and who still owes this year's fee (nothing is changed). */
export async function previewBulkPromote(input: BulkPromoteInput): Promise<BulkVacateSummary> {
  try {
    return (await api.post(`${BASE}/bulk-promote`, { ...input, preview: true })).data;
  } catch (error: any) {
    throw requestError(error, "Could not check the students.");
  }
}

/** Moves every matching student whose fee is cleared (or all, with includeDues) to the next year. */
export async function bulkPromoteStudents(input: BulkPromoteInput): Promise<{ promoted: number; skipped: number }> {
  try {
    const d = (await api.post(`${BASE}/bulk-promote`, input)).data;
    return { promoted: d.promoted ?? 0, skipped: d.skipped ?? 0 };
  } catch (error: any) {
    throw requestError(error, "Could not move the students to the next year.");
  }
}
