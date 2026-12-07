import type { ReactNode } from "react";

export default function MarketLayout({ children }: { children: ReactNode }) {
  return <div className="w-full min-w-0 py-4">{children}</div>;
}
