export default function FederationStandingsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando classificação da federação"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
      <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
    </div>
  );
}
