"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Spinner from "@/components/Spinner";
import { UserProvider, useSessionUser } from "@/app/lib/auth";
import { canAccess } from "@/app/lib/roles";
import { can } from "@/app/lib/auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  // The token is all that is stored; the user (name, role ...) is fetched with the _id inside it.
  const { user, status } = useSessionUser();

  // Sign-in guard
  useEffect(() => {
    if (status === "invalid") router.replace("/");
  }, [status, router]);

  // Close mobile sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (status !== "ready") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  // Role gate + the module's "view" permission ("/rooms/…" -> "rooms"). The dashboard is always open.
  const moduleKey = pathname.split("/").filter(Boolean)[0] ?? "";
  const allowed =
    canAccess(user?.role, pathname) &&
    (!moduleKey || moduleKey === "dashboard" || user?.role === "superadmin" || can(user, moduleKey, "view") || ["staff", "users", "hostels"].includes(moduleKey));


  return (
    <UserProvider user={user}>
    <div className="min-h-screen w-full bg-gray-100 dark:bg-neutral-950">
      {/* Mobile overlay */}
      <div
        className={clsx(
          "fixed inset-0 z-30 bg-black/40 transition-opacity lg:hidden",
          sidebarOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
         user={user}
        role={user?.role}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      {/* Main content — padding shifts when collapsed */}
      <div
        className={clsx(
          "transition-[padding] duration-300 ease-out",
          collapsed ? "lg:pl-[76px]" : "lg:pl-72"
        )}
      >
        <Header onMenuOpen={() => setSidebarOpen(true)} user={user} />
        <main className="p-4 md:p-6">
          {allowed ? (
            children
          ) : (
            <div className="card mx-auto mt-16 max-w-md p-8 text-center">
              <h1 className="text-lg font-semibold">You don’t have access to this page</h1>
              <p className="mt-1 text-sm text-gray-500">
                Ask an admin to change your role if you need it.
              </p>
              <Link
                href="/dashboard"
                className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Back to dashboard
              </Link>
            </div>
          )}
        </main>
        <Footer />
      </div>
    </div>
    </UserProvider>
  );
}
