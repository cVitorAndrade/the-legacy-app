import { FederationSlugResolver } from "../_components/federation-slug-resolver";

interface FederationSlugEntryPageProps {
  params: Promise<{ slug: string }>;
}

function safeDecodeSlugParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function FederationSlugEntryPage({
  params,
}: FederationSlugEntryPageProps) {
  const { slug } = await params;
  const decodedSlug = safeDecodeSlugParam(slug);

  return <FederationSlugResolver key={decodedSlug} slug={decodedSlug} />;
}
