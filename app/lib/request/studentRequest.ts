import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";


const HOSTEL_STUDENTS = "/hostel-students";   // matches app.use('/api/hostel-students', ...)

export interface Student {
  id: string;
  hostelId?: string;
  hostelName?: string;
  studentCode: string;
  /** Login username given to the student. */
  username?: string;
  applicationId?: string;
  regNo: string;
  name: string;
  firstname?: string;
  lastname?: string;
  dob?: string;
  gender: "Male" | "Female" | "";
  phone: string;
  email: string;
  course: string;
  programId: string;
  college: string;
  collegeId: string;
  year: string;
  academicYear: string;
  source?: "crm" | "manual"; // "crm" only on old records copied from the CRM
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
  guardianRelation?: string;
  address: string;
  hostelReason: string;
  /** UG or PG. Empty on old records. */
  level?: "SCHOOL" | "DIPLOMA" | "UG" | "PG" | "PG_DIPLOMA" | "";
  /** Free text, e.g. BC, MBC, SC. */
  category?: string;
  country?: string;
  state?: string;
  city?: string;
  /** 12-digit Aadhaar number. Empty on old records. */
  aadhaarNumber?: string;
  /** Saved path of the Aadhaar proof, e.g. /uploads/hostelassets/aadhaarProof-1.pdf */
  aadhaarProof?: string;
  /** Saved path of the student photo (optional). */
  studentPhoto?: string;
  status: "active" | "inactive";
  vacatedAt?: string | null;
  vacateReason?: string;
}

export interface HostelStudentRow extends Student {
  instituteId: string;
  instituteName: string;
  hostelName: string;
  programName: string;
  bed: string;
  roomBlock: string;
  roomNumber: string;
  bedNo: string;
}

export interface HostelStudentsMeta {
  hostelId: string;
  instituteNames: { id: string; name: string }[];
  hostelNames: { id: string; name: string }[];
  programs: { id: string; name: string; instituteId: string }[];
  rolesByInstitute: { instituteId: string; role: string }[];
  stats: { total: number; allocated: number; waiting: number };
}

// ---- ADD THIS to the bottom of studentRequest.ts (same file as addStudentManually) ----

/** A login created for a student when they were added. The password is shown once - only its hash is stored. */
export interface IssuedLogin {
  name: string;
  phone?: string;
  username: string;
  password: string;
}

/** A CRM student / application that matches the typed mobile number (used to auto-fill the form). */
export interface ApplicationMatch {
  applicationId: string;
  crmStudentId: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: "Male" | "Female" | "";
  regNo: string;
  /** The hostel's own college id ("" when the hostel has no college with the CRM college's name). */
  instituteId: string;
  college: string;
  collegeInHostel: boolean;
  programId: string;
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
  alreadyAdded: boolean;
}

/** Looks the typed mobile number up in the CRM database (read-only, done by the hostel backend). */
export async function lookupApplications(params: { phone: string; hostelId?: string }): Promise<ApplicationMatch[]> {
  try {
    const query: Record<string, string> = { phone: params.phone };
    if (params.hostelId) query.hostelId = params.hostelId;
    const res = await api.get(`${HOSTEL_STUDENTS}/application-lookup`, { params: query });
    return res.data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not search the CRM.");
  }
}

/** New password for a student (creates the username too when the student has none). */
export async function resetStudentCredentials(id: string): Promise<IssuedLogin> {
  try {
    const res = await api.post(`${HOSTEL_STUDENTS}/${id}/reset-credentials`);
    return res.data?.data;
  } catch (error: any) {
    throw requestError(error, "Could not reset the login.");
  }
}

export type BulkRowError = { row: number; name: string; messages: string[] };

export type BulkImportResult =
  | { ok: true; imported: number; message: string; credentials: IssuedLogin[] }
  | { ok: false; message: string; totalRows: number; errors: BulkRowError[] };

/**
 * Sends the whole sheet to the backend. The backend checks every row and either saves
 * all of them or saves nothing and returns the list of problems.
 */
export async function bulkImportStudents(file: File, hostelId: string): Promise<BulkImportResult> {
  try {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("hostelId", hostelId);
    const res = await api.post(`${HOSTEL_STUDENTS}/bulk`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return {
      ok: true,
      imported: res.data?.data?.imported ?? 0,
      credentials: res.data?.data?.credentials ?? [],
      message: res.data?.message || "Students added.",
    };
  } catch (error: any) {
    const data = error?.response?.data;
    // 400 = the sheet itself was rejected (errors for the user to fix)
    if (error?.response?.status === 400 && data) {
      return {
        ok: false,
        message: data.message || "The sheet has errors.",
        totalRows: data.totalRows ?? 0,
        errors: Array.isArray(data.errors) ? data.errors : [],
      };
    }
    throw requestError(error, "Could not upload the sheet.");
  }
}

export async function listHostelStudents(params: {
  hostelId?: string;          // ← add this
  page?: number;
  limit?: number;
  search?: string;
  instituteId?: string;
  programId?: string;
  status?: string;
  source?: string;
  year?: string;
  academicYear?: string;
}): Promise<{
  students: {
    docs: HostelStudentRow[];
    totalDocs: number;
    totalPages: number;
    page: number;
    limit: number;
  };
  meta: HostelStudentsMeta;
  hostelId: string;
}> {
  try {
    const query: Record<string, string | number> = {};
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") query[k] = v;
    });

    const res = await api.get(HOSTEL_STUDENTS, { params: query });
    const json = res.data;

    if (!json?.status || !json?.students) {
      throw new Error(json?.message || "Failed to load hostel students");
    }

    const docs: HostelStudentRow[] = (json.students.docs || []).map((d: any) => {
      const fullName = [d.firstname, d.lastname].filter(Boolean).join(" ").trim();
      return {
        ...d,
        id: String(d._id),
        name: fullName || d.studentCode || "Unknown",
        course: d.programName || d.program || d.course || "",
        college: d.instituteName || d.college || "",
        collegeId: d.instituteId || d.collegeId || "",
      } as HostelStudentRow;
    });

    return {
      students: {
        docs,
        totalDocs: json.students.totalDocs ?? docs.length,
        totalPages: json.students.totalPages ?? 1,
        page: json.students.page ?? 1,
        limit: json.students.limit ?? docs.length,
      },
      meta: json.meta as HostelStudentsMeta,
      hostelId: json.hostelId ?? json.meta?.hostelId,
    };
  } catch (error: any) {
    throw requestError(error, "Could not load hostel students.");
  }
}

export async function getStudentById(id: string): Promise<Student> {
  try {
    const raw = (await api.get(`${HOSTEL_STUDENTS}/${id}`)).data;
    const name = [raw.firstname, raw.lastname].filter(Boolean).join(" ").trim();
    return {
      ...raw,
      id: String(raw._id),
      name: name || raw.studentCode || "Unknown",
      course: raw.programName || raw.program || raw.course || "",
      college: raw.instituteName || raw.college || "",
      collegeId: raw.instituteId || raw.collegeId || "",
    };
  } catch (error: any) {
    throw requestError(error, "Could not load student.");
  }
}

/** Files that go with a student (sent as multipart so they are stored in uploads/hostelassets). */
export interface StudentFiles {
  aadhaarProof?: File | null;
  studentPhoto?: File | null;
}

/** Full URL of a saved file (the backend serves /uploads next to /api). */
export function fileUrl(path?: string): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const origin = String(api.defaults.baseURL || "").replace(/\/api\/?$/, "");
  return `${origin}${path}`;
}

/** Plain fields + optional files as multipart form data. */
function toFormData(body: Record<string, any>, files?: StudentFiles): FormData {
  const fd = new FormData();
  Object.entries(body).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, String(v));
  });
  if (files?.aadhaarProof) fd.append("aadhaarProof", files.aadhaarProof);
  if (files?.studentPhoto) fd.append("studentPhoto", files.studentPhoto);
  return fd;
}

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export async function updateStudent(
  id: string,
  data: Record<string, any>,
  files?: StudentFiles,
  opts?: { removePhoto?: boolean }
): Promise<Student> {
  try {
    const body = opts?.removePhoto ? { ...data, removePhoto: true } : data;
    return (await api.put(`${HOSTEL_STUDENTS}/${id}`, toFormData(body, files), MULTIPART)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update student.");
  }
}

export async function removeStudentFromHostel(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL_STUDENTS}/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not remove student.");
  }
}

/** Adds a student by hand. */
export async function addStudentManually(
  body: Record<string, any>,
  files?: StudentFiles
): Promise<{ student: Student; credentials: { username: string; password: string } }> {
  try {
    const res = await api.post(HOSTEL_STUDENTS, toFormData(body, files), MULTIPART);
    // backend wraps: { message, data: student, credentials: { username, password } }
    return { student: res.data?.data, credentials: res.data?.credentials };
  } catch (error: any) {
    throw requestError(error, "Could not add the student.");
  }
}
/** Every hostel student (all pages) as a flat list, for dropdowns, the floor map and allocation. */
export async function listStudents(params: { hostelId?: string; status?: string } = {}): Promise<Student[]> {
  const out: Student[] = [];
  for (let page = 1; page < 100; page++) {
    const r = await listHostelStudents({ ...params, page, limit: 200 });
    out.push(...r.students.docs);
    if (page >= r.students.totalPages) break;
  }
  return out;
}


/* ------------------------- fee structure of a student (one per year of study) ------------------------- */
export interface StudentFee {
  id: string;
  /** Year of study: "1" ... "5". */
  year: string;
  academicYear: string;
  planId: string;
  planName: string;
  category: string;
  sharing: string;
  accommodationFee: number;
  messFee: number;
  total: number;
  planTotal: number;
  adjustmentReason: string;
  /** false until a super admin approves it. An approved fee is locked and is the only one the student sees. */
  approved?: boolean;
  /** Why a super admin sent it back (empty otherwise). */
  rejectReason?: string;
}

export interface FeeStructurePlan {
  id: string;
  name: string;
  categories: { name: string; sharing: string; accommodationFee: number; messFee: number; total: number }[];
}

const STUDENT_FEES = "/hostel/student-fees";

/** Every saved year of the student + the fee plans of the student's hostel. */
export async function getStudentFees(id: string): Promise<{ studentYear: string; fees: StudentFee[]; plans: FeeStructurePlan[] }> {
  try {
    const { data } = await api.get(`${STUDENT_FEES}/${id}`);
    return { studentYear: data.student?.year || "", fees: data.fees || [], plans: data.plans || [] };
  } catch (error: any) {
    throw requestError(error, "Could not load the fee structure.");
  }
}

export async function saveStudentFee(
  id: string,
  body: { year: string; planId: string; category: string; accommodationFee: number; messFee: number; total: number; adjustmentReason: string }
): Promise<{ fee: StudentFee; message: string }> {
  try {
    const { data } = await api.put(`${STUDENT_FEES}/${id}`, body);
    return { fee: data.fee, message: data.message || "Fee structure saved." };
  } catch (error: any) {
    throw requestError(error, "Could not save the fee structure.");
  }
}


/* ------------------------- fee approval (super admin) ------------------------- */
export interface FeeValues {
  planId: string;
  planName: string;
  category: string;
  sharing: string;
  accommodationFee: number;
  messFee: number;
  total: number;
  planTotal: number;
  adjustmentReason: string;
  academicYear: string;
}

export interface PendingFee {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  /** College short name. */
  college: string;
  hostelId: string;
  year: string;
  fee: FeeValues;
  createdBy: string;
  createdAt: string;
}

export async function listPendingFees(): Promise<PendingFee[]> {
  try {
    return (await api.get(`${STUDENT_FEES}/pending`)).data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load the fees waiting for approval.");
  }
}

export async function approveStudentFee(studentId: string, year: string): Promise<string> {
  try {
    return (await api.post(`${STUDENT_FEES}/${studentId}/${year}/approve`)).data?.message || "Fee approved.";
  } catch (error: any) {
    throw requestError(error, "Could not approve the fee.");
  }
}

export async function rejectStudentFee(studentId: string, year: string, reason: string): Promise<string> {
  try {
    return (await api.post(`${STUDENT_FEES}/${studentId}/${year}/reject`, { reason })).data?.message || "Fee rejected.";
  } catch (error: any) {
    throw requestError(error, "Could not reject the fee.");
  }
}

export async function approveAllStudentFees(): Promise<string> {
  try {
    return (await api.post(`${STUDENT_FEES}/approve-all`)).data?.message || "Approved.";
  } catch (error: any) {
    throw requestError(error, "Could not approve the fees.");
  }
}
