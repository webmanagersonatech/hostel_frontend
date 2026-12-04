import api from "./authRequest";
import { requestError } from "@/app/lib/helpers";

const HOSTEL = "/hostels";

/** A college is a CRM institution. */
export interface College {
  instituteId: string;
  name: string;
}

export interface Program {
  programId: string;
  name: string;
}

/**
 * Colleges (CRM institutions), for the student forms.
 * Backed by GET /hostel-students/colleges → { success, data: [{ name, instituteId }] }
 */
export async function listColleges(): Promise<College[]> {
  try {
    const res = await api.get(`/hostel-students/colleges`);
    return res.data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load colleges.");
  }
}

/** Programs of one college (from the CRM). */
export async function listPrograms(instituteId: string): Promise<Program[]> {
  try {
    const res = await api.get(
      `/hostel-students/colleges/${encodeURIComponent(instituteId)}/programs`
    );
    return res.data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load programs.");
  }
}