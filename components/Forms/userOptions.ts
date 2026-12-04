export type OptionType = { value: string; label: string };

/** Years of study that can be chosen for a user (multi-select). */
export const yearOptions: OptionType[] = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
  { value: "5", label: "5th Year" },
];

/** Hostel choice of a user: one hostel, or every hostel. */
export const ALL_HOSTELS = "all";
export const allHostelsOption: OptionType = { value: ALL_HOSTELS, label: "All hostels" };
