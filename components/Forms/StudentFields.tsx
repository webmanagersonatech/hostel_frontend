"use client";

import { useMemo } from "react";
import Select from "react-select";
import CreatableSelect from "react-select/creatable";
import { City, Country, State } from "country-state-city";

type Opt = { value: string; label: string };

export const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

export const selectStyles = {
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

const labelCls = "text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1";
const Req = () => <span className="text-red-500">*</span>;

export const LEVEL_OPTIONS: Opt[] = [
  { value: "SCHOOL", label: "School Education" },
  { value: "DIPLOMA", label: "Diploma" },
  { value: "UG", label: "UG (Undergraduate)" },
  { value: "PG", label: "PG (Postgraduate)" },
  { value: "PG_DIPLOMA", label: "PG Diploma" },
];
/** UG / PG picker. */
export function LevelField({ value, onChange, required = true }: { value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div className="flex flex-col">
      <label className={labelCls}>Level (UG / PG) {required && <Req />}</label>
      <Select
        options={LEVEL_OPTIONS}
        value={LEVEL_OPTIONS.find((o) => o.value === value) ?? null}
        onChange={(s) => onChange(s?.value ?? "")}
        placeholder="Select UG or PG"
        isClearable={!required}
        styles={selectStyles}
      />
    </div>
  );
}

/** Category is plain text (BC, MBC, SC, OC ...). */
export function CategoryField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col">
      <label className={labelCls}>Category</label>
      <input
        type="text"
        value={value}
        maxLength={60}
        onChange={(e) => onChange(e.target.value)}
       
        className={inputClass}
      />
    </div>
  );
}

/**
 * Country > State > City dropdowns. Values are stored as names (not codes).
 * A name that is not in the list (old data, small town) is kept and shown; the city can also be typed.
 */
export function LocationFields({
  country,
  state,
  city,
  onChange,
  required = true,
}: {
  country: string;
  state: string;
  city: string;
  onChange: (patch: { country?: string; state?: string; city?: string }) => void;
  required?: boolean;
}) {
  // India first: most students are from there, and typing "India" would otherwise match "British Indian Ocean Territory" first.
  const countries = useMemo<Opt[]>(() => {
    const all = Country.getAllCountries().map((c) => ({ value: c.isoCode, label: c.name }));
    return [...all.filter((c) => c.value === "IN"), ...all.filter((c) => c.value !== "IN")];
  }, []);
  const pickedCountry = countries.find((c) => c.label === country) ?? null;

  const states = useMemo<Opt[]>(
    () => (pickedCountry ? State.getStatesOfCountry(pickedCountry.value).map((s) => ({ value: s.isoCode, label: s.name })) : []),
    [pickedCountry]
  );
  const pickedState = states.find((s) => s.label === state) ?? null;

  const cities = useMemo<Opt[]>(
    () =>
      pickedCountry && pickedState
        ? City.getCitiesOfState(pickedCountry.value, pickedState.value).map((c) => ({ value: c.name, label: c.name }))
        : [],
    [pickedCountry, pickedState]
  );
  const noStates = !!pickedCountry && states.length === 0;

  return (
    <>
      <div className="flex flex-col">
        <label className={labelCls}>Country {required && <Req />}</label>
        <Select
          options={countries}
          value={pickedCountry}
          onChange={(s) => onChange({ country: s?.label ?? "", state: "", city: "" })}
          placeholder={country && !pickedCountry ? country : "Select country"}
          isClearable
          isSearchable
          styles={selectStyles}
        />
      </div>

      <div className="flex flex-col">
        <label className={labelCls}>State {required && <Req />}</label>
        {noStates ? (
          <input type="text" className={inputClass} placeholder="Type the state" value={state} onChange={(e) => onChange({ state: e.target.value, city: "" })} />
        ) : (
          <Select
            options={states}
            value={pickedState}
            onChange={(s) => onChange({ state: s?.label ?? "", city: "" })}
            placeholder={state && !pickedState ? state : pickedCountry ? "Select state" : "Select country first"}
            isDisabled={!pickedCountry}
            isClearable
            isSearchable
            styles={selectStyles}
          />
        )}
      </div>

      <div className="flex flex-col">
        <label className={labelCls}>City {required && <Req />}</label>
        {noStates || (pickedState && cities.length === 0) ? (
          <input type="text" className={inputClass} placeholder="Type the city" value={city} onChange={(e) => onChange({ city: e.target.value })} />
        ) : (
          <CreatableSelect
            options={cities}
            value={city ? { value: city, label: city } : null}
            onChange={(s) => onChange({ city: (s as Opt | null)?.value ?? "" })}
            placeholder={pickedState || state ? "Select or type the city" : "Select state first"}
            isDisabled={!pickedState && !(state && !pickedState && country)}
            isClearable
            isSearchable
            formatCreateLabel={(t) => `Use "${t}"`}
            styles={selectStyles}
          />
        )}
      </div>
    </>
  );
}
