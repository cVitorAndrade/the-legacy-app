export default function FederationSquadLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando Central de Elenco"
      className="flex flex-col gap-5 pb-10 pt-4"
    >
      <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="h-[740px] flex-1 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-[580px] w-full shrink-0 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse lg:w-72 xl:w-88" />
      </div>
    </div>
  );
}
