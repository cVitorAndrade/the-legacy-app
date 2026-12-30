import { fetchPublicFederationsServer } from "../../../lib/federations.api";
import { parseCatalogSearchParams } from "./_components/federation-catalog-utils";
import { FederationsCatalog } from "./_components/federations-catalog";

export const dynamic = "force-dynamic";

interface FederationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Regra: A02-08, A02-10, A02-15, A02-19 — busca server-side com searchParams na URL e erro explícito
export default async function FederationsPage({
  searchParams,
}: FederationsPageProps) {
  const resolvedSearchParams = await searchParams;
  const parsedUrlState = parseCatalogSearchParams(resolvedSearchParams);

  const result = await fetchPublicFederationsServer({
    search: parsedUrlState.filters.search || undefined,
    status: parsedUrlState.filters.status,
    format:
      parsedUrlState.filters.format !== "all"
        ? parsedUrlState.filters.format
        : undefined,
    patch:
      parsedUrlState.filters.patch !== "all"
        ? parsedUrlState.filters.patch
        : undefined,
    onlyWithSlots: parsedUrlState.filters.onlyWithSlots || undefined,
    onlyVerified: parsedUrlState.filters.onlyVerified || undefined,
    sortBy: parsedUrlState.filters.sortBy,
    page: parsedUrlState.page,
    limit: parsedUrlState.pageSize,
  });

  return (
    <div className="flex flex-col gap-6 pb-6 pt-4">
      <header className="border-b border-border/50 pb-5">
        <div className="mb-3 flex w-fit items-center gap-1.5 rounded-sm border border-primary/30 bg-primary/10 px-2.5 py-1">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse shadow-[0_0_10px_var(--primary)]"
          />
          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            Federações Ativas de PES 6
          </span>
        </div>

        <h1 className="mb-2 font-heading text-4xl font-black uppercase tracking-tighter text-foreground md:text-5xl">
          Explorar{" "}
          <span className="text-primary drop-shadow-[0_0_12px_color-mix(in_srgb,var(--primary)_45%,transparent)]">
            Federações
          </span>
        </h1>

        <p className="max-w-2xl font-sans text-sm font-medium leading-relaxed text-muted-foreground">
          Encontre ligas de Master Liga, circuitos competitivos X1 e federações
          clássicas de PES 6. Compare patches, regras de súmula, vagas
          disponíveis e solicite sua filiação.
        </p>
      </header>

      <FederationsCatalog
        initialCatalog={result.ok ? result.data : null}
        initialError={result.ok ? null : result.errorMessage}
        initialFilters={parsedUrlState.filters}
        initialPage={parsedUrlState.page}
        initialPageSize={parsedUrlState.pageSize}
        banners={[]}
      />
    </div>
  );
}
