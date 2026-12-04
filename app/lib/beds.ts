import type { Allocation } from "@/app/lib/request/allocationRequest";
import type { Guest } from "@/app/lib/request/guestRequest";
import type { Staff } from "@/app/lib/request/staffRequest";
import type { Student } from "@/app/lib/request/studentRequest";

export type OccupantKind = "student" | "staff" | "guest";

export interface Occupant {
  kind: OccupantKind;
  id: string;
  name: string;
  roomId: string;
  bedNo: number;
}

export const KIND_LABEL: Record<OccupantKind, string> = { student: "Student", staff: "Staff", guest: "Guest" };

/** Tailwind classes per kind, so students, staff and guests look different everywhere. */
export const KIND_STYLE: Record<OccupantKind, { bed: string; tag: string }> = {
  student: { bed: "border-blue-600 bg-blue-500", tag: "bg-blue-100 text-blue-700" },
  staff: { bed: "border-violet-600 bg-violet-500", tag: "bg-violet-100 text-violet-700" },
  guest: { bed: "border-amber-600 bg-amber-400", tag: "bg-amber-100 text-amber-800" },
};

/** Everyone who is in a bed right now: students, staff and guests. */
export function occupantsOf(
  allocations: Allocation[],
  students: Student[],
  staff: Staff[] = [],
  guests: Guest[] = []
): Occupant[] {
  const out: Occupant[] = [];
  allocations
    .filter((a) => a.status === "active")
    .forEach((a) =>
      out.push({ kind: "student", id: a.studentId, name: students.find((s) => s.id === a.studentId)?.name ?? "Unknown", roomId: a.roomId, bedNo: a.bedNo })
    );
  staff.forEach((s) => s.roomId && s.bedNo && out.push({ kind: "staff", id: s.id, name: s.name, roomId: s.roomId, bedNo: s.bedNo }));
  guests.forEach((g) => g.status === "staying" && g.roomId && g.bedNo && out.push({ kind: "guest", id: g.id, name: g.name, roomId: g.roomId, bedNo: g.bedNo }));
  return out;
}

/** Beds held by staff and guests, shaped like allocations so the student bed pickers treat them as taken. */
export function externalBeds(staff: Staff[], guests: Guest[]): Allocation[] {
  return occupantsOf([], [], staff, guests).map((o) => ({
    id: `${o.kind}:${o.id}`,
    studentId: `${o.kind}:${o.id}`,
    roomId: o.roomId,
    bedNo: o.bedNo,
    from: "",
    status: "active" as const,
  }));
}
