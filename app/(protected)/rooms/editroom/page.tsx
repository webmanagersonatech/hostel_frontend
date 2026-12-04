import { Suspense } from "react";
import EditRoomForm from "@/components/Forms/EditRoomForm";
import Spinner from "@/components/Spinner";

export default function EditRoomPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditRoomForm />
    </Suspense>
  );
}
