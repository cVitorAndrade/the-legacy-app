export default function FederationsCatalogLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando catálogo de federações"
      className="flex flex-col gap-6 pb-6 pt-4"
    >
      <div className="space-y-3 border-b border-border/50 pb-5">
        <div className="h-6 w-48 rounded-sm bg-bento-card motion-safe:animate-pulse" />
        <div className="h-11 w-80 max-w-full rounded-md bg-bento-card motion-safe:animate-pulse" />
        <div className="h-4 w-[520px] max-w-full rounded-sm bg-bento-card motion-safe:animate-pulse" />
      </div>
      <div className="h-32 rounded-lg border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-96 rounded-lg border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
