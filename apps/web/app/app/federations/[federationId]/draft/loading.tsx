export default function FederationDraftLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando Sala de Draft"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-52 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="h-28 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
        <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
