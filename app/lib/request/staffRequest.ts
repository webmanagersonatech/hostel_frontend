import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface Staff {
  id: string;
  hostelId?: string;
  hostelName?: string;
  staffCode?: string;
  name: string;
  role: string;
  phone: string;
  gender: "Male" | "Female" | "";
  shift: "Morning" | "Evening" | "Night";
  joinDate: string;
  status: "active" | "inactive";
  /** true while the staff member sleeps in the hostel. */
  stays?: boolean;
  roomId?: string;
  roomLabel?: string;
  bedNo?: number | null;
}

export async function listStaff(params?: Record<string, string>): Promise<Staff[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/staff`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load staff.");
  }
}

export async function getStaffById(id: string): Promise<Staff> {
  try {
    return (await api.get(`${HOSTEL}/staff/${id}`)).data;
  } catch (error: any) {
    throw requestError(error, "Staff member not found.");
  }
}

export async function createStaff(data: Record<string, any>): Promise<Staff> {
  try {
    return (await api.post(`${HOSTEL}/staff`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create staff.");
  }
}

export async function updateStaff(id: string, data: Record<string, any>): Promise<Staff> {
  try {
    return (await api.put(`${HOSTEL}/staff/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update staff.");
  }
}

export async function deleteStaff(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/staff/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete staff.");
  }
}

export async function allocateStaff(id: string, roomId: string, bedNo: number): Promise<Staff> {
  try {
    return (await api.post(`${HOSTEL}/staff/${id}/allocate`, { roomId, bedNo })).data;
  } catch (error: any) {
    throw requestError(error, "Could not allocate the room.");
  }
}

export async function transferStaff(id: string, roomId: string, bedNo: number): Promise<Staff> {
  try {
    return (await api.post(`${HOSTEL}/staff/${id}/transfer`, { roomId, bedNo })).data;
  } catch (error: any) {
    throw requestError(error, "Could not change the bed.");
  }
}

export async function vacateStaff(id: string): Promise<Staff> {
  try {
    return (await api.post(`${HOSTEL}/staff/${id}/vacate`)).data;
  } catch (error: any) {
    throw requestError(error, "Could not vacate the bed.");
  }
}
