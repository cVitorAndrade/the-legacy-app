import { FederationInvitesShell } from "./_components/federation-invites-shell";

interface FederationInvitesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationInvitesPage({
  params,
}: FederationInvitesPageProps) {
  const { federationId } = await params;

  return <FederationInvitesShell key={federationId} federationId={federationId} />;
}
