import { Suspense } from "react";
import { ActiveFederationDashboard } from "./_components/active-federation-dashboard";
import AppDashboardLoading from "./loading";

export default function AppHomePage() {
  return (
    <Suspense fallback={<AppDashboardLoading />}>
      <ActiveFederationDashboard />
    </Suspense>
  );
}
