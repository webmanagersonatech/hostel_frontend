import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface Room {
  id: string;
  hostelId?: string;
  /** Hostel name, filled in by the backend. */
  hostelName?: string;
  number: string;
  blockId: string;
  maintenanceReason?: string;
  /** Block name, filled in by the backend. */
  block: string;
  blockGender?: "Boys" | "Girls" | "Any";
  blockStatus?: "active" | "inactive";
  floor: number;
  capacity: number;
  type: "AC" | "Non-AC";
  /** Who the room is for. New rooms default to "student". */
  occupantType: RoomFor;
  status: "available" | "maintenance";
  /** Filled in by the backend: beds in use / still free. */
  occupied?: number;
  vacant?: number;
}

export type RoomFor = "student" | "staff" | "guest";

export const ROOM_FOR_LABEL: Record<RoomFor, string> = {
  student: "Student room",
  staff: "Staff room",
  guest: "Guest room",
};

export interface RoomPage {
  data: Room[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** One page of rooms. Searching, filtering and slicing all happen on the server. */
export async function listRoomsPage(params: Record<string, string | number>): Promise<RoomPage> {
  try {
    const d = (await api.get(`${HOSTEL}/rooms`, { params })).data;
    return {
      data: d.data ?? [],
      total: d.total ?? 0,
      page: d.page ?? 1,
      limit: d.limit ?? 10,
      totalPages: d.totalPages ?? 1,
    };
  } catch (error: any) {
    throw requestError(error, "Could not load rooms.");
  }
}

export interface FloorMapBed {
  bedNo: number;
  occupant: { kind: "student" | "staff" | "guest"; id: string; name: string; details?: Record<string, string>; allocationId?: string } | null;
}
export interface FloorMapRoom extends Room {
  beds: FloorMapBed[];
}
export interface FloorMapBlock {
  id: string;
  hostelId?: string;
  hostelName?: string;
  name: string;
  gender?: string;
  status?: string;
  floors: { floor: number; rooms: FloorMapRoom[] }[];
  totalBeds: number;
  occupiedBeds: number;
}
export interface FloorMapData {
  blocks: FloorMapBlock[];
  counts: { student: number; staff: number; guest: number };
}

/** The whole floor map, built on the server. */
export async function getFloorMap(params?: Record<string, string>): Promise<FloorMapData> {
  try {
    return (await api.get(`${HOSTEL}/rooms/floor-map`, { params })).data;
  } catch (error: any) {
    throw requestError(error, "Could not load the floor map.");
  }
}

export async function listRooms(params?: Record<string, string>): Promise<Room[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/rooms`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load rooms.");
  }
}

export async function getRoomById(id: string): Promise<Room> {
  const room = (await listRooms()).find((r) => r.id === id);
  if (!room) throw new Error("Room not found.");
  return room;
}

export async function createRoom(data: Record<string, any>): Promise<Room> {
  try {
    return (await api.post(`${HOSTEL}/rooms`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create rooms.");
  }
}

export async function updateRoom(id: string, data: Record<string, any>): Promise<Room> {
  try {
    return (await api.put(`${HOSTEL}/rooms/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update rooms.");
  }
}

export async function deleteRoom(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/rooms/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete rooms.");
  }
}

/** Add a run of rooms in one go, e.g. 101 to 110 on floor 1. */
export async function bulkCreateRooms(body: {
  blockId: string;
  floor: number;
  prefix: string;
  from: number;
  to: number;
  capacity: number;
  type: string;
  occupantType?: RoomFor;
}) {
  try {
    return (await api.post(`${HOSTEL}/rooms/bulk`, body)).data as { created: number; skipped: number };
  } catch (error: any) {
    throw requestError(error, "Could not create the rooms.");
  }
}

/** Beds-per-room sizes that exist in the hostel, e.g. [1, 2, 4, 6]. */
export async function listSharing(params?: Record<string, string>): Promise<number[]> {
  try {
    return (await api.get(`${HOSTEL}/rooms/sharing`, { params })).data ?? [];
  } catch {
    return [];
  }
}

export const sharingLabel = (n: number) => (n === 1 ? "Single sharing" : `${n} sharing`);
