import { ClubOnboardingShell } from "./_components/club-onboarding-shell";

interface FederationClubOnboardingPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationClubOnboardingPage({
  params,
}: FederationClubOnboardingPageProps) {
  const { federationId } = await params;

  return <ClubOnboardingShell key={federationId} federationId={federationId} />;
}
