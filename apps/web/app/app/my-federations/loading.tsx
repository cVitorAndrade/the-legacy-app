export default function MyFederationsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando suas federações e clubes"
      className="flex flex-col gap-6 pb-10 pt-5"
    >
      <div className="h-36 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="h-14 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-80 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
