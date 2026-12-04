"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { ShieldCheck } from "lucide-react";
import { getUserById, updateUserRequest } from "@/app/lib/request/authRequest";
import { listHostels, type Hostel } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels } from "@/app/lib/auth";
import { allHostelsOption, yearOptions } from "./userOptions";
import ModulePermissions from "./ModulePermissions";
import { buildPermissions } from "@/app/lib/modules";
import { ROLE_LABEL } from "@/app/lib/roles";
import { isEmail } from "@/app/lib/helpers";
import Spinner from "@/components/Spinner";

type OptionType = { value: string; label: string };

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

const customSelectStyles = {
  control: (provided: any, state: any) => ({
    ...provided,
    borderColor: "#3a4480",
    borderRadius: "0.375rem",
    minHeight: "38px",
    backgroundColor: state.isDisabled ? "#f3f4f6" : "white",
    "&:hover": { borderColor: "#3a4480" },
  }),
  menu: (provided: any) => ({ ...provided, zIndex: 9999 }),
};

const statusOptions: OptionType[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export default function EditUserForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const me = useUser();
  const isSuper = me?.role === "superadmin";
  // Super admins, and admins whose login covers every hostel, choose the hostel of a new user
  const canPickHostel = seesAllHostels(me);
  const editingSelf = id === me?.id;
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [form, setForm] = useState<Record<string, any>>({
    firstname: "",
    lastname: "",
    username: "",
    email: "",
    mobileNo: "",
    designation: "",
    role: isSuper ? "admin" : "user",
    hostelId: "",
    years: [] as string[],
    permissions: buildPermissions(),
    status: "active",
    password: ""
  });
  const [hostels, setHostels] = useState<Hostel[]>([]);

  // Super admin can add every kind of login. An admin can only add users to their own hostel.
  const roleOptions: OptionType[] = (isSuper ? ["superadmin", "admin", "user"] : ["user"]).map(
    (value) => ({ value, label: ROLE_LABEL[value as keyof typeof ROLE_LABEL] })
  );
  const hostelOptions: OptionType[] = [
    allHostelsOption,
    ...hostels.filter((h) => h.status === "active").map((h) => ({ value: h.hostelId, label: h.name })),
  ];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  useEffect(() => {
    if (!id) {
      toast.error("User id is missing.");
      router.push("/users");
      return;
    }
    (async () => {
      try {
        const u = await getUserById(id);
        if (!isSuper && u.role === "superadmin") {
          toast.error("You can't edit a super admin.");
          router.push("/users");
          return;
        }
        setForm({
          firstname: u.firstname,
          lastname: u.lastname,
          username: u.username,
          email: u.email,
          mobileNo: u.mobileNo,
          designation: u.designation,
          role: u.role,
          hostelId: u.allHostels ? "all" : u.hostelId,
          years: u.years ?? [],
          permissions: buildPermissions(u.permissions),
          status: u.status,
          password: "",
        });
      } catch (error: any) {
        toast.error(error.message || "Failed to load user.");
        router.push("/users");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router, isSuper]);

  useEffect(() => {
    if (canPickHostel) listHostels().then(setHostels).catch((e) => toast.error(e.message));
  }, [canPickHostel]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const required: [string, string][] = [
      ["firstname", "First name"],
      ["lastname", "Last name"],
      ["username", "Username"],
      ["email", "Email"],
      ["mobileNo", "Mobile number"],
      ["designation", "Designation"],
    ];
    for (const [key, label] of required) {
      if (!String(form[key] ?? "").trim()) return toast.error(`${label} is required.`);
    }

    const problem = !/^[a-zA-Z0-9]{3,30}$/.test(form.username)
      ? "Username must be 3 to 30 letters or digits."
      : !isEmail(form.email)
      ? "Enter a valid email address."
      : !/^\d{10,15}$/.test(String(form.mobileNo))
      ? "Mobile number must be 10 to 15 digits."
      : form.role !== "superadmin" && canPickHostel && !form.hostelId
      ? "Choose a hostel (or All hostels) for this user."
      : form.password && String(form.password).length < 6
      ? "Password must be at least 6 characters."
      : null;
    if (problem) return toast.error(problem);

    setLoading(true);
    try {
      if (!id) return;
      await updateUserRequest(id, form);
      toast.success("User updated successfully!");
      router.push("/users");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save user.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <ShieldCheck className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Edit User</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* First Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">First Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="firstname"
            placeholder="First Name"
            value={form.firstname}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Last Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Last Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="lastname"
            placeholder="Last Name"
            value={form.lastname}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Username */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Username <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="username"
            placeholder="Username"
            value={form.username}
            onChange={handleChange}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-gray-500">Letters and digits only.</p>
        </div>

        {/* Email */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Email <span className="text-red-500">*</span></label>
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Mobile Number */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Mobile Number <span className="text-red-500">*</span></label>
          <input
            type="tel"
            name="mobileNo"
            placeholder="Mobile Number"
            value={form.mobileNo}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Designation */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Designation <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="designation"
            placeholder="e.g. Hostel manager, warden, etc."
            value={form.designation}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Role */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Role</label>
          <Select
            options={roleOptions}
            value={roleOptions.find((o) => o.value === form.role) ?? null}
            onChange={(selected) => handleSelectChange("role", selected)}
            isDisabled={editingSelf}
            styles={customSelectStyles}
          />
        </div>

        {/* Hostel */}
        {canPickHostel && form.role !== "superadmin" && (
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Hostel <span className="text-red-500">*</span></label>
            <Select
              options={hostelOptions}
              value={hostelOptions.find((o) => o.value === form.hostelId) ?? null}
              onChange={(selected) => handleSelectChange("hostelId", selected)}
              placeholder="Select hostel"
              isSearchable
              styles={customSelectStyles}
            />
            <p className="mt-1 text-xs text-gray-500">Choose "All hostels" if this user works in every hostel.</p>
          </div>
        )}

        {/* Years (multiple) */}
        {form.role !== "superadmin" && (
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Years</label>
            <Select
              isMulti
              closeMenuOnSelect={false}
              options={yearOptions}
              value={yearOptions.filter((o) => (form.years ?? []).includes(o.value))}
              onChange={(selected) =>
                setForm((prev) => ({ ...prev, years: (selected ?? []).map((o) => o.value) }))
              }
              placeholder="Select one or more years"
              styles={customSelectStyles}
            />
          </div>
        )}

        {/* Status */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Status</label>
          <Select
            options={statusOptions}
            value={statusOptions.find((o) => o.value === form.status) ?? null}
            onChange={(selected) => handleSelectChange("status", selected)}
            isDisabled={editingSelf}
            styles={customSelectStyles}
          />
        </div>

        {/* Password */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Password</label>
          <input
            type="password"
            name="password"
            placeholder="Leave blank to keep the current one"
            value={form.password}
            onChange={handleChange}
            autoComplete="new-password"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-gray-500">At least 6 characters.</p>
        </div>

        {/* Module-wise permissions */}
        {form.role !== "superadmin" && (
          <ModulePermissions
            value={form.permissions}
            onChange={(permissions) => setForm((prev) => ({ ...prev, permissions }))}
          />
        )}

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/users")}
            className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? "Saving..." : "Update"}
          </button>
        </div>
      </form>
    </div>
  );
}
