import api, { fetchAllPages } from "./authRequest";
import { requestError } from "@/app/lib/helpers";


export interface HostelOption {
  hostelId: string;
  name: string;
}
export interface Hostel {
  id: string;
  hostelId: string;
  name: string;
  country: string;
  state: string;
  location: string;
  contactPerson: string;
  email: string;
  phoneNo: string;
  hostelType: "boys" | "girls" | "co-ed" | "";
  capacity: number | "";
  status: "active" | "inactive";
}
const HOSTEL = "/hostel"; 
const fromHostel = (h: any): Hostel => ({
  id: h.id ?? h._id,
  hostelId: h.hostelId ?? "",
  name: h.name ?? "",
  country: h.country ?? "",
  state: h.state ?? "",
  location: h.location ?? "",
  contactPerson: h.contactPerson ?? "",
  email: h.email ?? "",
  phoneNo: h.phoneNo ?? "",
  hostelType: h.hostelType ?? "",
  capacity: h.capacity ?? "",
  status: h.status ?? "inactive",
});

function toHostelBody(b: Record<string, any>, isNew: boolean) {
  const body: Record<string, any> = {};
  for (const k of ["name", "country", "state", "location", "contactPerson", "email", "phoneNo", "hostelType", "status"]) {
    const v = typeof b[k] === "string" ? b[k].trim() : b[k];
    // On create, blank optional fields are left out. On update a blank clears the field.
    if (v === "" || v == null) {
      if (!isNew && k !== "hostelType" && k !== "name" && k !== "country") body[k] = "";
      continue;
    }
    body[k] = v;
  }
  if (b.capacity !== "" && b.capacity != null && !Number.isNaN(Number(b.capacity))) {
    body.capacity = Number(b.capacity);
  }
  return body;
}

export async function listHostels(params?: Record<string, string>): Promise<Hostel[]> {
  try {
    return (await fetchAllPages("/hostels", "hostels", params)).map(fromHostel);
  } catch (error: any) {
    throw requestError(error, "Could not load hostels.");
  }
}

export async function listActiveHostels(): Promise<HostelOption[]> {
  try {
    const res = await api.get("/hostels/active-hostels");
    const list: any[] = res.data?.data ?? [];
    return list.map((h) => ({
      hostelId: h.hostelId,
      name: h.name,
    }));
  } catch (error: any) {
    throw requestError(error, "Could not load hostels.");
  }
}

export async function getHostelById(id: string): Promise<Hostel> {
  const hostel = (await listHostels()).find((h) => h.id === id);
  if (!hostel) throw new Error("Hostel not found.");
  return hostel;
}

export async function createHostel(data: Record<string, any>): Promise<Hostel> {
  try {
    const response = await api.post("/hostels", toHostelBody(data, true));
    return fromHostel(response.data.data);
  } catch (error: any) {
    throw requestError(error, "Could not create hostel.");
  }
}

export async function updateHostel(id: string, data: Record<string, any>): Promise<Hostel> {
  try {
    const response = await api.put(`/hostels/${id}`, toHostelBody(data, false));
    return fromHostel(response.data);
  } catch (error: any) {
    throw requestError(error, "Could not update hostel.");
  }
}

export async function deleteHostel(id: string) {
  try {
    await api.delete(`/hostels/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete hostel.");
  }
}
