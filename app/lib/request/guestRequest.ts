import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export type GuestStatus = "registered" | "staying" | "vacated";

export interface Guest {
  id: string;
  hostelId?: string;
  hostelName?: string;
  guestCode?: string;
  name: string;
  phone: string;
  gender: "Male" | "Female" | "";
  email: string;
  idProof: string;
  idNumber: string;
  address: string;
  purpose: string;
  /** Student being visited (optional). */
  studentId: string;
  studentName?: string;
  inTime: string;
  outTime?: string;
  status: GuestStatus;
  roomId: string;
  roomLabel?: string;
  bedNo: number | null;
  allocatedFrom?: string | null;
  remarks: string;
}

export async function listGuests(params?: Record<string, string>): Promise<Guest[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/guests`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load guests.");
  }
}

export async function createGuest(data: Record<string, any>): Promise<Guest> {
  try {
    return (await api.post(`${HOSTEL}/guests`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not register the guest.");
  }
}

export async function updateGuest(id: string, data: Record<string, any>): Promise<Guest> {
  try {
    return (await api.put(`${HOSTEL}/guests/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update the guest.");
  }
}

export async function deleteGuest(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/guests/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete the guest.");
  }
}

export async function allocateGuest(id: string, roomId: string, bedNo: number): Promise<Guest> {
  try {
    return (await api.post(`${HOSTEL}/guests/${id}/allocate`, { roomId, bedNo })).data;
  } catch (error: any) {
    throw requestError(error, "Could not allocate the room.");
  }
}

export async function transferGuest(id: string, roomId: string, bedNo: number): Promise<Guest> {
  try {
    return (await api.post(`${HOSTEL}/guests/${id}/transfer`, { roomId, bedNo })).data;
  } catch (error: any) {
    throw requestError(error, "Could not change the bed.");
  }
}

export async function vacateGuest(id: string): Promise<Guest> {
  try {
    return (await api.post(`${HOSTEL}/guests/${id}/vacate`)).data;
  } catch (error: any) {
    throw requestError(error, "Could not vacate the guest.");
  }
}
