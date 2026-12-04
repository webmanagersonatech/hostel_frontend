import { Suspense } from "react";
import EditMessPlanForm from "@/components/Forms/EditMessPlanForm";
import Spinner from "@/components/Spinner";

export default function EditMessPlanPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditMessPlanForm />
    </Suspense>
  );
}
