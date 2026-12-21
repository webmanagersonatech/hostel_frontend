import axios from "axios";
import type { ModulePermission } from "@/app/lib/modules";
import CryptoJS from "crypto-js";
import type { Role } from "@/app/lib/roles";
import type { AuthUser } from "@/app/lib/auth";
import { requestError } from "@/app/lib/helpers";

/**
 * Backend (hostel_backend, database "hostel"):
 *   /api/hostel-users/*  hostel logins: login, forgot password, users CRUD
 *   /api/hostels/*       hostels CRUD
 *   /api/hostel/*        the remaining hostel modules (students, rooms, fees ...)
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
// Passwords are AES-encrypted before they are sent. Must match PASSWORD_AES_KEY on the backend.
const PASSWORD_KEY = process.env.NEXT_PUBLIC_PASSWORD_KEY || "sonacassecretkey@2025";

export const encryptPassword = (s: string) => CryptoJS.AES.encrypt(s, PASSWORD_KEY).toString();

export interface AppUser {
  id: string;
  /** firstname + lastname, for display and search. */
  name: string;
  firstname: string;
  lastname: string;
  username: string;
  email: string;
  mobileNo: string;
  designation: string;
  role: Role;
  /** Business id of the hostel (e.g. HST-1A2B3C4D). Empty for a super admin. */
  hostelId: string;
  hostelName: string;
  /** true = works in every hostel. */
  allHostels: boolean;
  /** Years of study chosen for this user. */
  years: string[];
  /** Module-wise access saved for this user. */
  permissions?: ModulePermission[];
  status: "active" | "inactive";
  /** Only sent when creating a user or resetting a password. */
  password?: string;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (r) => r,
  (error) => {
    // Expired session -> back to login. (Not for the login call itself.)
    const url = String(error.config?.url);
    const isAuthCall =
      url.includes("/hostel-users/login") ||
      url.includes("/hostel-users/forgot-password") ||
      url.includes("/hostel-users/changenewpassword");
    if (error.response?.status === 401 && typeof window !== "undefined" && !isAuthCall) {
      localStorage.removeItem("token");
      if (window.location.pathname !== "/") window.location.href = "/";
    }
    return Promise.reject(error);
  }
);

/** Reads every page of a paginated list ({ [key]: { docs, hasNextPage } }). */
export async function fetchAllPages(
  path: string,
  key: string,
  params?: Record<string, string>
): Promise<any[]> {
  const out: any[] = [];
  for (let page = 1; page < 100; page++) {
    const { data } = await api.get(path, { params: { ...params, page, limit: 100 } });
    const p = data[key];
    out.push(...(p?.docs ?? []));
    if (!p?.hasNextPage) break;
  }
  return out;
}

/* ----------------------------- role mapping ------------------------------ */
/** The backend has exactly three roles: superadmin, admin and user. */
function toRole(u: { role?: string }): Role | null {
  return u.role === "superadmin" || u.role === "admin" || u.role === "user" ? u.role : null;
}

/* --------------------------------- auth ---------------------------------- */
export async function loginRequest(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  try {
    const { data } = await api.post("/hostel-users/login", {
      email: email.trim().toLowerCase(),
      password: encryptPassword(password),
    });
    const role = toRole(data.user);
    if (!role) throw new Error("Your account has no hostel role yet. Ask a super admin to set one.");
    const u = data.user;
    return {
      token: data.token,
      user: {
        id: u.id,
        name: `${u.firstname || ""} ${u.lastname || ""}`.trim() || email,
        email: u.email || email,
        role,
        hostelId: u.hostelId,
        allHostels: !!u.allHostels,
        years: (u.years ?? []).map(String),
        permissions: u.permissions ?? [],
      },
    };
  } catch (error: any) {
    throw requestError(error, "Login failed. Check your email and password.");
  }
}

/** The logged-in user. The server reads the _id from the token, so nothing but the token is stored here. */
export async function meRequest(): Promise<AuthUser> {
  try {
    const { data } = await api.get("/hostel-users/me");
    const u = data.user;
    const role = toRole(u);
    if (!role) throw new Error("Your account has no hostel role yet. Ask a super admin to set one.");
    return {
      id: u._id ?? u.id,
      name: `${u.firstname || ""} ${u.lastname || ""}`.trim() || u.email,
      email: u.email,
      role,
      hostelId: u.hostelId,
      allHostels: !!u.allHostels,
      years: (u.years ?? []).map(String),
      permissions: u.permissions ?? [],
    };
  } catch (error: any) {
    throw requestError(error, "Could not load your account.");
  }
}

/** Forgot password: send code -> verify code (returns a reset token) -> set new password. */
export async function sendOtpRequest(email: string) {
  try {
    const response = await api.post("/hostel-users/forgot-password/send", {
      email: email.trim().toLowerCase(),
    });
    return response.data;
  } catch (error: any) {
    throw requestError(error, "Could not send the code.");
  }
}

export async function verifyOtpRequest(email: string, otp: string): Promise<string> {
  try {
    const response = await api.post("/hostel-users/forgot-password/verify", {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
    });
    return response.data.resetToken;
  } catch (error: any) {
    throw requestError(error, "That code is not valid.");
  }
}

export async function changePasswordRequest(email: string, password: string, resetToken: string) {
  try {
    const response = await api.post("/hostel-users/changenewpassword", {
      email: email.trim().toLowerCase(),
      resetToken,
      newPassword: encryptPassword(password),
      confirmPassword: encryptPassword(password),
    });
    return response.data;
  } catch (error: any) {
    throw requestError(error, "Could not change the password.");
  }
}

/* --------------------------------- users --------------------------------- */
const fromUser = (u: any): AppUser => ({
  id: u.id ?? u._id,
  firstname: u.firstname ?? "",
  lastname: u.lastname ?? "",
  name: `${u.firstname ?? ""} ${u.lastname ?? ""}`.trim(),
  username: u.username ?? "",
  email: u.email ?? "",
  mobileNo: u.mobileNo ?? "",
  designation: u.designation ?? "",
  role: toRole(u) ?? "user",
  hostelId: u.hostelId ?? "",
  hostelName: u.hostel?.name ?? "",
  allHostels: !!u.allHostels,
  years: u.years ?? [],
  permissions: u.permissions ?? [],
  status: u.status ?? "inactive",
});

function toUserBody(b: Record<string, any>, isNew: boolean) {
  const body: Record<string, any> = {
    firstname: b.firstname,
    lastname: b.lastname,
    username: b.username,
    email: b.email,
    mobileNo: b.mobileNo,
    designation: b.designation,
    status: b.status,
    role: b.role,
  };
  // hostelId "all" = the user works in every hostel
  if (b.role !== "superadmin" && b.hostelId) body.hostelId = b.hostelId;
  body.years = b.years ?? [];
  // module-wise access (view / create / edit / delete / download) - stored by the backend
  // a super admin has access to every module, so nothing is stored for them
  if (b.role === "superadmin") body.permissions = [];
  else if (b.permissions) body.permissions = b.permissions;
  if (b.password) body.password = encryptPassword(b.password);
  if (!isNew && b.role === "superadmin") body.hostelId = "";
  return body;
}

export async function listUsersRequest(params?: Record<string, string>): Promise<AppUser[]> {
  try {
    return (await fetchAllPages("/hostel-users/users", "users", params)).map(fromUser);
  } catch (error: any) {
    throw requestError(error, "Could not load users.");
  }
}

export async function getUserById(id: string): Promise<AppUser> {
  const user = (await listUsersRequest()).find((u) => u.id === id);
  if (!user) throw new Error("User not found.");
  return user;
}

export async function createUserRequest(data: Record<string, any>) {
  try {
    await api.post("/hostel-users/register", toUserBody(data, true));
    return data;
  } catch (error: any) {
    throw requestError(error, "Could not create user.");
  }
}

export async function updateUserRequest(userId: string, data: Record<string, any>): Promise<AppUser> {
  try {
    const response = await api.put(`/hostel-users/${userId}`, toUserBody(data, false));
    return fromUser(response.data.user);
  } catch (error: any) {
    throw requestError(error, "Could not update user.");
  }
}

export async function deleteUserRequest(userId: string) {
  try {
    await api.delete(`/hostel-users/${userId}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete user.");
  }
}

export default api;
