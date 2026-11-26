import FederationsGrid from "./_components/federation-grid";

export default function FederationsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center gap-1 mb-2 bg-primary/10 p-1.5 rounded-md border border-primary w-fit">
          <span className="size-2 bg-primary rounded-full animate-pulse shadow-[0_0_10px_#9cff93]"></span>
          <span className="text-accent-foreground font-heading font-bold text-[10px] tracking-widest uppercase -mb-0.5">
            Janela de Transferências Aberta
          </span>
        </div>
        <h2 className="text-4xl md:text-5xl font-heading uppercase font-black tracking-tighter text-white mb-2">
          Mercado de{" "}
          <span className=" text-accent-foreground drop-shadow-[0_0_8px_rgba(156,255,147,0.6)]">
            Transferências
          </span>
        </h2>
        <p className="text-muted-foreground font-medium max-w-xl">
          Explore o mercado global, faça lances estratégicos e construa o elenco
          perfeito para dominar a liga. Gerencie suas negociações em tempo real.
        </p>
      </div>


      <FederationsGrid />
    </div>
  );
}
