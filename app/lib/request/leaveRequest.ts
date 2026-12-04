import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface Leave {
  id: string;
  studentId: string;
  from: string;
  to: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  remark?: string;
}

export async function listLeaves(params?: Record<string, string>): Promise<Leave[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/leaves`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load leaves.");
  }
}

export async function createLeave(data: Record<string, any>): Promise<Leave> {
  try {
    return (await api.post(`${HOSTEL}/leaves`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create leaves.");
  }
}

export async function decideLeave(id: string, status: Leave["status"], remark: string): Promise<void> {
  try {
    await api.patch(`${HOSTEL}/leaves/${id}/decision`, { status, remark });
  } catch (error: any) {
    throw requestError(error, "Could not save the decision.");
  }
}
