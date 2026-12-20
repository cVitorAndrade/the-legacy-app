import { Suspense } from "react";
import FederationDraftLoading from "./loading";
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

  return (
    <Suspense fallback={<FederationDraftLoading />}>
      <DraftRoomShell
        key={federationId}
        federationId={federationId}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
