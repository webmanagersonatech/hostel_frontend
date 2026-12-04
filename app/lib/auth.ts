"use client";
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import type { Role } from "./roles";
import { meRequest } from "./request/authRequest";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  hostelId?: string;
  /** true = this admin / user works in every hostel. */
  allHostels?: boolean;
  /** Study years ("1".."5") this login may see. Super admin: all. */
  years?: string[];
  /** Module-wise access of this login. */
  permissions?: import("./modules").ModulePermission[];
}

/** A super admin, or a login that covers every hostel: sees all hostels and picks one when adding. */
export function seesAllHostels(u?: AuthUser | null): boolean {
  return !!u && (u.role === "superadmin" || !!u.allHostels);
}

/** Can this login do `action` on `module`? Super admin can do everything. */
export function can(u: AuthUser | null | undefined, module: string, action: "view" | "create" | "edit" | "delete" | "download"): boolean {
  if (!u) return false;
  if (u.role === "superadmin") return true;
  return !!u.permissions?.some((p) => p.moduleName === module && p[action] === true);
}

/** Study years this login may pick in filters (1-5). Super admin gets all five. */
export function allowedYears(u?: AuthUser | null): string[] {
  const all = ["1", "2", "3", "4", "5"];
  if (!u || u.role === "superadmin") return all;
  return all.filter((y) => (u.years ?? []).map(String).includes(y));
}

/** Short helper for pages: const perm = usePerm("rooms"); perm.create ... */
export function usePerm(module: string) {
  const u = useUser();
  return {
    view: can(u, module, "view"),
    create: can(u, module, "create"),
    edit: can(u, module, "edit"),
    delete: can(u, module, "delete"),
    download: can(u, module, "download"),
  };
}

/* ------------------------- token is the only thing stored ------------------------- */

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("token");
  } catch {
    return null;
  }
}

/** Reads the payload of the JWT (no verification - the server does that on every call). */
export function decodeToken(token?: string | null): { id?: string; role?: string; exp?: number } | null {
  if (!token) return null;
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part));
  } catch {
    return null;
  }
}

/** The logged-in user's _id, read from the token. */
export function getUserIdFromToken(): string | null {
  return decodeToken(getToken())?.id ?? null;
}

/** true when a token is stored and has not expired. */
export function hasValidToken(): boolean {
  const p = decodeToken(getToken());
  if (!p?.id) return false;
  return !p.exp || p.exp * 1000 > Date.now();
}

export function saveSession(token: string) {
  localStorage.setItem("token", token);
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user"); // old versions stored the user here
}

/* ----------------- user is loaded from the API using the token's _id ----------------- */

const UserContext = createContext<AuthUser | null>(null);

/** Gives every page the logged-in user (name, role, hostel ...). Fetched with the token. */
export function UserProvider({ user, children }: { user: AuthUser | null; children: ReactNode }) {
  return createElement(UserContext.Provider, { value: user }, children);
}

export function useUser(): AuthUser | null {
  return useContext(UserContext);
}

/** Loads the user for the stored token. `status` is "loading" | "ready" | "invalid". */
export function useSessionUser() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "invalid">("loading");

  useEffect(() => {
    let alive = true;
    if (!hasValidToken()) {
      clearSession();
      setStatus("invalid");
      return;
    }
    meRequest()
      .then((u) => {
        if (!alive) return;
        setUser(u);
        setStatus("ready");
      })
      .catch(() => {
        if (!alive) return;
        clearSession();
        setStatus("invalid");
      });
    return () => {
      alive = false;
    };
  }, []);

  return { user, status };
}
