import { Suspense } from "react";
import EditStaffForm from "@/components/Forms/EditStaffForm";
import Spinner from "@/components/Spinner";

export default function EditStaffPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditStaffForm />
    </Suspense>
  );
}
