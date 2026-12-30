import { Suspense } from "react";
import { MyFederationsWorkspace } from "./_components/my-federations-workspace";
import MyFederationsLoading from "./loading";

export default function MyFederationsPage() {
  return (
    <Suspense fallback={<MyFederationsLoading />}>
      <MyFederationsWorkspace />
    </Suspense>
  );
}
