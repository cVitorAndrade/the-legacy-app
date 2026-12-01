import { FEDERATION_BANNERS_MOCK_DATA } from "./_components/federation-banners-data";
import { FederationsGrid } from "./_components/federation-grid";
import { FEDERATIONS_MOCK_DATA } from "./_components/federation-mock-data";

export default function FederationsPage() {
  return (
    <div className="flex flex-col gap-6 pb-6 pt-4">
      <header className="border-b border-border/50 pb-5">
        <div className="mb-3 flex w-fit items-center gap-1.5 rounded-sm border border-primary/30 bg-primary/10 px-2.5 py-1">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse shadow-[0_0_10px_var(--primary)]"
          />
          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            Comunidades Ativas de PES 6
          </span>
        </div>

        <h1 className="mb-2 font-heading text-4xl font-black uppercase tracking-tighter text-foreground md:text-5xl">
          Explorar{" "}
          <span className="text-primary drop-shadow-[0_0_12px_color-mix(in_srgb,var(--primary)_45%,transparent)]">
            Federações
          </span>
        </h1>

        <p className="max-w-2xl font-sans text-sm font-medium leading-relaxed text-muted-foreground">
          Encontre ligas de Master Liga, circuitos competitivos X1 e comunidades
          clássicas de PES 6. Compare patches, vagas disponíveis e solicite sua
          filiação.
        </p>
      </header>

      <FederationsGrid
        federations={FEDERATIONS_MOCK_DATA}
        banners={FEDERATION_BANNERS_MOCK_DATA}
      />
    </div>
  );
}
