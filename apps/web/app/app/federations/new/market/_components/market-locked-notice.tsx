import { Lock } from "lucide-react";

interface MarketLockedNoticeProps {
  message: string;
}

export function MarketLockedNotice({ message }: MarketLockedNoticeProps) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-quaternary/40 bg-quaternary/5 px-3.5 py-2.5">
      <Lock
        aria-hidden="true"
        className="size-4 text-quaternary shrink-0 mt-0.5"
      />
      <p className="text-xs text-muted-foreground leading-relaxed">
        <strong className="text-quaternary">Mercado fechado na Seção 6:</strong>{" "}
        {message}
      </p>
    </div>
  );
}
