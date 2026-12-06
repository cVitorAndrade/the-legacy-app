import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { DraftRoomShell } from "./_components/draft-room-shell";

interface FederationDraftRoomPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function FederationDraftRoomPage({
  params,
  searchParams,
}: FederationDraftRoomPageProps) {
  const { federationId } = await params;
  const { tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Carregando Sala de Draft"
          className="flex flex-col gap-5 pb-10 pt-4"
        >
          <div className="h-52 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      }
    >
      <DraftRoomShell
        key={federationId}
        federationId={federationId}
        initialScenario={initialScenario}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
