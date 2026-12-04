import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface Block {
  id: string;
  hostelId?: string;
  /** Rooms in this block, filled in by the backend. */
  roomCount?: number;
  name: string;
  gender: "Boys" | "Girls" | "Any";
  /** Total floors including the ground floor: 3 = Ground, Floor 1, Floor 2. */
  floors: number;
  description: string;
  status: "active" | "inactive";
}

// Paginated list for the Blocks page (same shape as the CRM lists: { blocks: { docs, totalDocs } })
export async function getAllBlocks(params: { page?: number; search?: string; status?: string; limit?: number }) {
  try {
    return (await api.get(`${HOSTEL}/blocks`, { params })).data;
  } catch (error: any) {
    throw requestError(error, "Could not load blocks.");
  }
}

// Whole list, no paging - used by the room forms, rooms page and floor map dropdowns.
export async function listBlocks(params?: Record<string, string>): Promise<Block[]> {
  try {
    return (await api.get(`${HOSTEL}/blocks/active`, { params })).data?.data || [];
  } catch (error: any) {
    throw requestError(error, "Could not load blocks.");
  }
}

export async function getBlockById(id: string): Promise<Block> {
  try {
    return (await api.get(`${HOSTEL}/blocks/${id}`)).data;
  } catch (error: any) {
    throw requestError(error, "Block not found.");
  }
}

export async function createBlock(data: Record<string, any>): Promise<Block> {
  try {
    return (await api.post(`${HOSTEL}/blocks`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create blocks.");
  }
}

export async function updateBlock(id: string, data: Record<string, any>): Promise<Block> {
  try {
    return (await api.put(`${HOSTEL}/blocks/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update blocks.");
  }
}

export async function deleteBlock(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/blocks/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete blocks.");
  }
}
