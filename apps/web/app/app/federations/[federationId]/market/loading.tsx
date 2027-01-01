export default function FederationMarketLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando Mercado e Leilões"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-56 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
      <div className="h-72 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
    </div>
  );
}
