import { Suspense } from "react";
import EditUserForm from "@/components/Forms/EditUserForm";
import Spinner from "@/components/Spinner";

export default function EditUserPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditUserForm />
    </Suspense>
  );
}
