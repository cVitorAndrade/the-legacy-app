import { InviteRedemptionShell } from "./_components/invite-redemption-shell";

interface JoinFederationByInvitePageProps {
  params: Promise<{ code: string }>;
}

function safeDecodeInviteParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function JoinFederationByInvitePage({
  params,
}: JoinFederationByInvitePageProps) {
  const { code } = await params;
  const decodedCode = safeDecodeInviteParam(code);

  return <InviteRedemptionShell key={decodedCode} rawCode={decodedCode} />;
}
