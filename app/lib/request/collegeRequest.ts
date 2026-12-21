import api from "./authRequest";
import { requestError } from "@/app/lib/helpers";

/** A college / school. Stored in the hostel database (collection `institutions`). */
export interface College {
  instituteId: string;
  name: string;
}

export interface Program {
  programId: string;
  name: string;
  /** Length of the program in years (e.g. MBA 2, medical 4). null/undefined = not set. */
  durationYears?: number | null;
}

/**
 * Colleges for the student forms (active ones only).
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

/** Active programs of one college. */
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

/** A program together with the college it belongs to (for the multi-select program filter). */
export interface ProgramOption extends Program {
  instituteId: string;
}

/**
 * Active programs of several colleges at once. Pass no ids to get the programs of every college.
 * Backed by GET /hostel-students/programs?instituteId=INS-1,INS-2
 */
export async function listProgramsOf(instituteIds: string[] = []): Promise<ProgramOption[]> {
  try {
    const res = await api.get(`/hostel-students/programs`, {
      params: instituteIds.length ? { instituteId: instituteIds.join(",") } : {},
    });
    return res.data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load programs.");
  }
}

/* ------------------------------------------------------------------ *
 *  Colleges page (super admin): full records, incl. inactive ones
 * ------------------------------------------------------------------ */
export type ActiveStatus = "active" | "inactive";
export type ProgramLevel = "" | "SCHOOL" | "DIPLOMA" | "UG" | "PG" | "PG_DIPLOMA";

export interface CollegeRecord {
  instituteId: string;
  name: string;
  shortName: string;
  instituteType: string;
  country: string;
  state: string;
  location: string;
  contactPerson: string;
  email: string;
  phoneNo: string;
  status: ActiveStatus;
  programCount?: number;
}

export interface ProgramRecord {
  programId: string;
  instituteId: string;
  name: string;
  level: ProgramLevel;
  durationYears: number | null;
  status: ActiveStatus;
}

export type CollegeInput = Partial<Omit<CollegeRecord, "instituteId" | "programCount">> & { name: string };
export type ProgramInput = {
  name: string;
  level?: ProgramLevel;
  durationYears?: number;
  status?: ActiveStatus;
};

const BASE = "/hostel/institutions";

export async function listCollegeRecords(): Promise<CollegeRecord[]> {
  try {
    return (await api.get(BASE)).data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load colleges.");
  }
}

export async function createCollege(body: CollegeInput): Promise<CollegeRecord> {
  try {
    return (await api.post(BASE, body)).data?.data;
  } catch (error: any) {
    throw requestError(error, "Could not add the college.");
  }
}

export async function updateCollege(instituteId: string, body: Partial<CollegeInput>): Promise<CollegeRecord> {
  try {
    return (await api.put(`${BASE}/${encodeURIComponent(instituteId)}`, body)).data?.data;
  } catch (error: any) {
    throw requestError(error, "Could not update the college.");
  }
}

export async function deleteCollege(instituteId: string): Promise<void> {
  try {
    await api.delete(`${BASE}/${encodeURIComponent(instituteId)}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete the college.");
  }
}

export async function listProgramRecords(instituteId: string): Promise<ProgramRecord[]> {
  try {
    return (await api.get(`${BASE}/${encodeURIComponent(instituteId)}/programs`)).data?.data ?? [];
  } catch (error: any) {
    throw requestError(error, "Could not load programs.");
  }
}

export async function createProgram(instituteId: string, body: ProgramInput): Promise<ProgramRecord> {
  try {
    return (await api.post(`${BASE}/${encodeURIComponent(instituteId)}/programs`, body)).data?.data;
  } catch (error: any) {
    throw requestError(error, "Could not add the program.");
  }
}

export async function updateProgram(programId: string, body: Partial<ProgramInput>): Promise<ProgramRecord> {
  try {
    return (await api.put(`/hostel/programs/${encodeURIComponent(programId)}`, body)).data?.data;
  } catch (error: any) {
    throw requestError(error, "Could not update the program.");
  }
}

export async function deleteProgram(programId: string): Promise<void> {
  try {
    await api.delete(`/hostel/programs/${encodeURIComponent(programId)}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete the program.");
  }
}
