export default function FederationFinancesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando Gestão Financeira"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
    </div>
  );
}
