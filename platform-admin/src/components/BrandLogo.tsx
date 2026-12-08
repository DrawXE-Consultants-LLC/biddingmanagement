import { BriefcaseBusiness } from "lucide-react";

interface BrandLogoProps {
  subtitle: string;
  inverse?: boolean;
  compact?: boolean;
}

export default function BrandLogo({
  subtitle,
  inverse = false,
  compact = false,
}: BrandLogoProps) {
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-3 ${
        inverse ? "text-white" : "text-slate-900"
      }`}
    >
      <span
        aria-hidden="true"
        className={`brand-mark flex shrink-0 items-center justify-center rounded-xl text-white ${
          compact ? "h-9 w-9" : "h-11 w-11"
        }`}
      >
        <BriefcaseBusiness size={compact ? 17 : 20} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-display text-base font-bold tracking-tight">
          BidFlow
        </span>
        <span
          className={`block truncate text-[11px] ${
            inverse ? "text-slate-300" : "text-slate-500"
          }`}
        >
          {subtitle}
        </span>
      </span>
    </span>
  );
}
