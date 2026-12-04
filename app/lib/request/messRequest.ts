import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface MessPlan {
  id: string;
  name: string;
  mealsPerDay: number;
  monthlyCharge: number;
  description: string;
}

export interface MessCount {
  id: string;
  date: string;
  breakfast: number;
  lunch: number;
  dinner: number;
}

/* ------------------------------- mess plans ------------------------------ */
export async function listMessPlans(params?: Record<string, string>): Promise<MessPlan[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/mess-plans`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load mess-plans.");
  }
}

export async function getMessPlanById(id: string): Promise<MessPlan> {
  const plan = (await listMessPlans()).find((p) => p.id === id);
  if (!plan) throw new Error("Mess plan not found.");
  return plan;
}

export async function createMessPlan(data: Record<string, any>): Promise<MessPlan> {
  try {
    return (await api.post(`${HOSTEL}/mess-plans`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create mess-plans.");
  }
}

export async function updateMessPlan(id: string, data: Record<string, any>): Promise<MessPlan> {
  try {
    return (await api.put(`${HOSTEL}/mess-plans/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update mess-plans.");
  }
}

export async function deleteMessPlan(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/mess-plans/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete mess-plans.");
  }
}

/* ------------------------------ daily headcount -------------------------- */
export async function listMessCounts(params?: Record<string, string>): Promise<MessCount[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/mess-counts`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load mess-counts.");
  }
}

export async function createMessCount(data: Record<string, any>): Promise<MessCount> {
  try {
    return (await api.post(`${HOSTEL}/mess-counts`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create mess-counts.");
  }
}

export async function updateMessCount(id: string, data: Record<string, any>): Promise<MessCount> {
  try {
    return (await api.put(`${HOSTEL}/mess-counts/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update mess-counts.");
  }
}
