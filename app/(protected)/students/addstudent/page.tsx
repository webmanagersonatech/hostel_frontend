"use client";

import { useState } from "react";
import CreateStudentForm from "@/components/Forms/CreateStudentForm";
import BulkImportStudentsForm from "@/components/Forms/BulkImportStudentsForm";
import Tabs from "@/components/Tabs";

type AddMode = "manual" | "bulk";

/** Add students: type one in by hand, or import a sheet. */
export default function AddStudentPage() {
  const [tab, setTab] = useState<AddMode>("manual");

  return (
    <div>
      <div className="px-6 pt-6">
        <Tabs
          tabs={[
            { id: "manual", label: "Add by hand" },
            { id: "bulk", label: "Bulk import" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === "manual" && <CreateStudentForm />}
      {tab === "bulk" && <BulkImportStudentsForm />}
    </div>
  );
}