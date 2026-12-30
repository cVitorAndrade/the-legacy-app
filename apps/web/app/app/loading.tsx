export default function AppDashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando painel da federação ativa"
      className="flex flex-col gap-5 pb-10 pt-5"
    >
      <div className="h-11 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="h-72 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.95fr)]">
        <div className="space-y-5">
          <div className="h-56 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-80 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
        <div className="space-y-5">
          <div className="h-64 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-64 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}
