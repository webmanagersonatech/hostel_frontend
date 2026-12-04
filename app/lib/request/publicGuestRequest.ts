import axios from "axios";
import { requestError } from "@/app/lib/helpers";

// Public (no login) calls for the guest self-registration page.
// A plain axios instance on purpose: no token is attached and a 401 never redirects to the login page.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const pub = axios.create({ baseURL: API_BASE_URL, headers: { "Content-Type": "application/json" } });

export interface PublicHostel {
  hostelId: string;
  name: string;
  hostelType?: string;
}

export interface PublicGuestReceipt {
  guestCode: string;
  name: string;
  hostelName: string;
  inTime: string;
}

export async function getPublicHostel(hostelId: string): Promise<PublicHostel> {
  try {
    return (await pub.get(`/hostel/guests/public/${encodeURIComponent(hostelId)}`)).data;
  } catch (error: any) {
    throw requestError(error, "This registration link is not valid.");
  }
}

export async function registerGuestPublic(hostelId: string, data: Record<string, any>): Promise<PublicGuestReceipt> {
  try {
    return (await pub.post(`/hostel/guests/public/${encodeURIComponent(hostelId)}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not register. Please try again.");
  }
}

/**
 * The link (and QR) of a hostel. Guests scan the QR and land here.
 * Set NEXT_PUBLIC_PUBLIC_URL (e.g. https://hostel.yourcollege.edu) if staff open the admin on an
 * internal address that guests cannot reach.
 */
export const guestRegisterLink = (hostelId: string) => {
  const base = (process.env.NEXT_PUBLIC_PUBLIC_URL || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");
  return `${base}/guest-register?h=${encodeURIComponent(hostelId)}`;
};
