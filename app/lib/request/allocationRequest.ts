import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface Allocation {
  id: string;
  hostelId?: string;
  studentId: string;
  roomId: string;
  bedNo: number;
  from: string;
  to?: string;
  status: "active" | "transferred" | "vacated";
}

export async function listAllocations(params?: Record<string, string>): Promise<Allocation[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/allocations`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load allocations.");
  }
}

export async function allocateBed(studentId: string, roomId: string, bedNo: number): Promise<Allocation> {
  try {
    return (await api.post(`${HOSTEL}/allocations`, { studentId, roomId, bedNo })).data;
  } catch (error: any) {
    throw requestError(error, "Could not allocate the bed.");
  }
}

export async function transferBed(allocationId: string, roomId: string, bedNo: number): Promise<void> {
  try {
    await api.post(`${HOSTEL}/allocations/${allocationId}/transfer`, { roomId, bedNo });
  } catch (error: any) {
    throw requestError(error, "Could not transfer the student.");
  }
}

/** Fee of the student's current year of study (for the vacate dialog). */
export interface VacateFee {
  hasFee: boolean;
  year: string;
  total: number;
  paid: number;
  balance: number;
}

export async function vacateCheck(allocationId: string): Promise<VacateFee> {
  try {
    return (await api.get(`${HOSTEL}/allocations/${allocationId}/vacate-check`)).data.fee;
  } catch (error: any) {
    throw requestError(error, "Could not check the student's fees.");
  }
}

/** Vacates the bed. The student becomes inactive (cannot log in). `reason` is optional.
 *  With fees pending the server refuses unless `force` is true. */
export async function vacateBed(allocationId: string, reason?: string, force = false): Promise<void> {
  try {
    await api.post(`${HOSTEL}/allocations/${allocationId}/vacate`, { reason: (reason ?? "").trim(), force });
  } catch (error: any) {
    throw requestError(error, "Could not vacate the bed.");
  }
}
