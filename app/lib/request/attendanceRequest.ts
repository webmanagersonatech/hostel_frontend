import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export type AttendanceMark = "present" | "absent" | "leave";
export type AttendanceSession = "morning" | "afternoon" | "evening";

/** Morning and evening are taken every day; afternoon only on some days. */
export const SESSIONS: { id: AttendanceSession; label: string; optional?: boolean }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon", optional: true },
  { id: "evening", label: "Evening" },
];

export const sessionLabel = (s: AttendanceSession) => SESSIONS.find((x) => x.id === s)?.label ?? s;

export interface AttendanceRecord {
  id: string;
  date: string;
  session: AttendanceSession;
  studentId: string;
  status: AttendanceMark;
  markedByName?: string;
  /** true = the student is on APPROVED leave that day, so it is "leave" and cannot be changed. */
  auto?: boolean;
  locked?: boolean;
  /** true = this session is closed for this student. */
  closed?: boolean;
  closedByName?: string;
}

/** A student whose leave is approved for the chosen day. */
export interface OnLeaveStudent {
  studentId: string;
  leaveId: string;
  from: string;
  to: string;
  reason: string;
}

export async function listAttendance(params?: Record<string, string>): Promise<AttendanceRecord[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/attendance`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load attendance.");
  }
}

/** Students whose leave is approved for `date` (optionally one year of study). They are saved as "leave" and cannot be edited. */
export async function listOnLeave(params: { date: string; year?: string }): Promise<OnLeaveStudent[]> {
  try {
    return (await api.get(`${HOSTEL}/attendance/on-leave`, { params })).data?.students ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load students on leave.");
  }
}

export async function saveAttendance(
  date: string,
  session: AttendanceSession,
  marks: Record<string, AttendanceMark>
): Promise<{ saved: number; lockedOnLeave: number }> {
  try {
    const { data } = await api.post(`${HOSTEL}/attendance/bulk`, { date, session, marks });
    return { saved: data?.saved ?? 0, lockedOnLeave: data?.lockedOnLeave ?? 0 };
  } catch (error: any) {
    throw requestError(error, "Could not save attendance.");
  }
}

/** Close a session. Students with no mark are saved as absent. */
export async function closeAttendance(
  date: string,
  session: AttendanceSession,
  studentIds: string[]
): Promise<{ present: number; absent: number; leave: number }> {
  try {
    return (await api.post(`${HOSTEL}/attendance/close`, { date, session, studentIds })).data;
  } catch (error: any) {
    throw requestError(error, "Could not close attendance.");
  }
}

export async function reopenAttendance(date: string, session: AttendanceSession, studentIds: string[]): Promise<void> {
  try {
    await api.post(`${HOSTEL}/attendance/reopen`, { date, session, studentIds });
  } catch (error: any) {
    throw requestError(error, "Could not reopen attendance.");
  }
}
