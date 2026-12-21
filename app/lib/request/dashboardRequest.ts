import api from "./authRequest";
import { requestError } from "@/app/lib/helpers";

export interface FloorStat {
  floor: number;
  label: string;
  rooms: number;
  maintenanceRooms: number;
  beds: number;
  occupied: number;
  vacant: number;
  occupancyPct: number;
}

export interface BlockStat {
  id: string;
  name: string;
  rooms: number;
  beds: number;
  occupied: number;
  occupancyPct: number;
  floors: FloorStat[];
}

export interface AttendanceDay {
  date: string;
  session: "morning" | "afternoon" | "evening" | null;
  present: number;
  absent: number;
  leave: number;
}

export type PayMode = "online" | "cash" | "upi" | "card" | "cheque" | "bank";

export interface YearAttendance {
  year: string;
  label: string;
  total: number;
  present: number;
  absent: number;
  leave: number;
  notMarked: number;
}

export interface PaymentsSummary {
  totalFee: number;
  collected: number;
  balance: number;
  collectedPct: number;
  /** Number of fee records (one per student per year of study). */
  feeRecords: number;
  status: { paid: number; partial: number; unpaid: number };
  today: { amount: number; count: number };
  month: { amount: number; count: number };
  /** Online checkouts started in the last 24 hours that are not finished yet. */
  pendingOnline: number;
  /** Active students with no fee set for the year they are studying in. */
  studentsWithoutFee: number;
  byMode: { mode: PayMode; amount: number; count: number }[];
  byYear: { year: string; label: string; students: number; total: number; paid: number; balance: number; pct: number }[];
  dailyTrend: { date: string; amount: number; count: number }[];
  monthlyTrend: { month: string; amount: number; count: number }[];
  recent: { id: string; studentId: string; name: string; college: string; amount: number; mode: PayMode; receiptNo: string; paidAt: string }[];
  defaulters: { studentId: string; name: string; college: string; year: string; total: number; paid: number; balance: number }[];
}

/**
 * Every section is optional: the backend only sends what this login may see
 * (view permission on the module + the study years given to the user). Check `access` before drawing one.
 */
export interface DashboardData {
  generatedAt: string;
  date: string;
  access: {
    occupancy: boolean;
    attendance: boolean;
    leaves: boolean;
    payments: boolean;
    students: boolean;
    staff: boolean;
    guests: boolean;
  };
  scope: { hostelId: string; year: string; years: string[]; role: string; instituteId: string; programId: string; academicYear: string };
  /** Choices for the College / Academic year filters. */
  filters: { colleges: { instituteId: string; name: string; shortName: string }[]; programs: { programId: string; instituteId: string; name: string }[]; academicYears: string[] };
  rooms?: {
    total: number;
    /** Working rooms with at least one free bed. */
    available: number;
    /** Rooms with at least one person in them. */
    occupied: number;
    full: number;
    partlyFilled: number;
    empty: number;
    maintenance: number;
  };
  beds?: {
    total: number;
    occupied: number;
    vacant: number;
    occupancyPct: number;
    byKind: { student: number; staff: number; guest: number };
  };
  floors?: FloorStat[];
  blocks?: BlockStat[];
  attendance?: {
    today: {
      date: string;
      session: "morning" | "afternoon" | "evening" | null;
      sessions: { session: string; marked: number }[];
      totalStudents: number;
      marked: number;
      present: number;
      absent: number;
      leave: number;
      notMarked: number;
      presentPct: number;
      byYear: YearAttendance[];
      absentees: { studentId: string; name: string; year: string; room: string }[];
    };
    trend: AttendanceDay[];
  };
  leaves?: {
    pending: number;
    approved: number;
    rejected: number;
    total: number;
    onLeaveToday: number;
    pendingList: { id: string; studentId: string; name: string; year: string; from: string; to: string; reason: string }[];
  };
  payments?: PaymentsSummary;
  people: {
    students?: { active: number; vacated: number; vacatedList: { id: string; name: string; studentCode: string; year: string; vacatedAt: string; reason: string }[]; allocated: number; unallocated: number; byYear: { year: string; label: string; count: number }[] };
    staff?: { total: number; active: number; inBed: number };
    guestsInside?: number;
  };
}

/**
 * One call for the whole dashboard. A super admin (or all-hostel login) can pass a hostelId.
 * `years` ("1".."5"), `instituteIds`, `programIds` and `academicYears` are lists: tick several to see them together.
 */
export async function getDashboard(opts: { hostelId?: string; years?: string[]; instituteIds?: string[]; programIds?: string[]; academicYears?: string[] } = {}): Promise<DashboardData> {
  try {
    const params: Record<string, string> = {};
    if (opts.hostelId && opts.hostelId !== "all") params.hostelId = opts.hostelId;
    if (opts.years?.length) params.year = opts.years.join(",");
    if (opts.instituteIds?.length) params.instituteId = opts.instituteIds.join(",");
    if (opts.programIds?.length) params.programId = opts.programIds.join(",");
    if (opts.academicYears?.length) params.academicYear = opts.academicYears.join(",");
    return (await api.get("/hostel/dashboard", { params })).data;
  } catch (error: any) {
    throw requestError(error, "Could not load the dashboard.");
  }
}
