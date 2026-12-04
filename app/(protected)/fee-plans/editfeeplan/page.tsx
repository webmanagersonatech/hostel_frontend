import { Suspense } from "react";
import EditFeePlanForm from "@/components/Forms/EditFeePlanForm";
import Spinner from "@/components/Spinner";

export default function EditFeePlanPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditFeePlanForm />
    </Suspense>
  );
}
