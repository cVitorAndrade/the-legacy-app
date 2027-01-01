export default function FederationStandingRankingLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando classificação individual"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
        <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
      <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
    </div>
  );
}
