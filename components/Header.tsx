"use client";

import { ChevronDown, LogOut, Menu, KeyRound } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import clsx from "clsx";

import { clearSession, type AuthUser } from "@/app/lib/auth";
import { ROLE_LABEL } from "@/app/lib/roles";

type HeaderProps = {
  onMenuOpen: () => void;
  user: AuthUser | null;
};

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";

const PLATFORM_NAME = "Hostel Management";

export default function Header({ onMenuOpen, user }: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();


  console.log("Header user:", user); // Debugging line to check the user prop

  /* ---------- click outside ---------- */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* ---------- logout ---------- */
  const handleLogout = () => {
    try {
      clearSession();
      const toastId = toast.loading("Logging out...");
      setTimeout(() => {
        toast.update(toastId, {
          render: "Logged out successfully",
          type: "success",
          isLoading: false,
          autoClose: 2000,
        });
        setTimeout(() => router.replace("/"), 500);
      }, 500);
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("Something went wrong during logout");
    }
  };

  /* ---------- helpers ---------- */
  const getRoleBadgeColor = () => {
    switch (user?.role) {
      case "admin":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "superadmin":
        return "bg-amber-50 text-amber-700 border-amber-200";
      default:
        return "bg-blue-50 text-blue-700 border-blue-200";
    }
  };

  const displayRole = user ? ROLE_LABEL[user.role] : "";
  const displayName = user?.name || "User";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 text-slate-900 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        {/* ---------- Left ---------- */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onMenuOpen}
            className={clsx(
              "rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden",
              focusRing
            )}
            aria-label="Open sidebar"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-blue-50 ring-1 ring-blue-100">
              <KeyRound className="h-4 w-4 text-blue-600" strokeWidth={1.75} />
            </div>

            <div className="hidden sm:block leading-tight">
              <h1 className="whitespace-nowrap text-[15px] font-semibold text-slate-900">
                {PLATFORM_NAME}
              </h1>
              <p className="text-[12px] capitalize text-slate-500">{displayRole} Portal</p>
            </div>
          </div>
        </div>

        {/* ---------- Right ---------- */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <p className="mr-2 hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 xl:block">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>

          {/* User dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((o) => !o)}
              className={clsx(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-100 sm:gap-3 sm:px-3",
                focusRing
              )}
            >
              <div className="relative">
                <div className="grid h-9 w-9 place-items-center rounded-full bg-blue-600 text-sm font-semibold uppercase text-white">
                  {displayName.charAt(0) || "U"}
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-green-500 ring-2 ring-white" />
              </div>

              <div className="hidden text-left leading-tight md:block">
                <p className="max-w-[150px] truncate text-[13.5px] font-medium text-slate-900">{displayName}</p>
                <span
                  className={clsx(
                    "mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-medium capitalize",
                    getRoleBadgeColor()
                  )}
                >
                  {displayRole}
                </span>
              </div>

              <ChevronDown
                className={clsx(
                  "h-4 w-4 text-slate-400 transition-transform duration-200",
                  isDropdownOpen && "rotate-180"
                )}
                strokeWidth={1.75}
              />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl shadow-slate-900/10">
                <div className="border-b border-slate-200 bg-slate-50 p-4">
                  <p className="truncate text-[13.5px] font-medium text-slate-900">{user?.email}</p>
                  <p className="mt-1 text-[11.5px] capitalize text-slate-500">{displayRole} Account</p>
                </div>

                <div className="border-t border-slate-200 p-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className={clsx(
                      "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium text-red-600 transition-colors hover:bg-red-50",
                      focusRing
                    )}
                  >
                    <LogOut
                      className="h-[16px] w-[16px] transition-transform duration-300 group-hover:rotate-180"
                      strokeWidth={1.75}
                    />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile portal name */}
      <div className="-mt-2 px-4 pb-3 sm:hidden">
        <h1 className="truncate text-[13.5px] font-semibold text-slate-900">{PLATFORM_NAME}</h1>
        <p className="text-[11.5px] capitalize text-slate-500">{displayRole} Portal</p>
      </div>
    </header>
  );
}
