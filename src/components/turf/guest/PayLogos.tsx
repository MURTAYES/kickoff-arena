// Payment-rail brand marks — REAL vector logos sourced from the project's
// upload assets (bKash / Nagad / Visa / Mastercard), served from
// /public/payments and mounted on white chips so brand colours read on any
// surface (dark navy POS tiles, lime active states, grey pills). Rocket has
// no official asset in the set, so it keeps a flat vector redraw on the same
// white chip. One signature everywhere: <Mark className="h-4 w-7" />.

const CHIP =
  "inline-flex items-center justify-center overflow-hidden rounded-[4px] bg-white shrink-0";

function Chip({
  className = "",
  label,
  children,
}: {
  className?: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`${CHIP} ${className}`} role="img" aria-label={label}>
      {children}
    </span>
  );
}

const IMG =
  "pointer-events-none select-none object-contain";

export function BkashMark({ className = "" }: { className?: string }) {
  return (
    <Chip className={className} label="bKash">
      {/* source: BKash-bKash-Logo.wine.svg — pink wordmark + rickshaw art */}
      <img src="/payments/bkash.svg" alt="" className={`${IMG} h-[62%] w-[84%]`} draggable={false} />
    </Chip>
  );
}

export function NagadMark({ className = "" }: { className?: string }) {
  return (
    <Chip className={className} label="Nagad">
      {/* source: Nagad-Logo.wine.svg — red/orange wordmark */}
      <img src="/payments/nagad.svg" alt="" className={`${IMG} h-[58%] w-[86%]`} draggable={false} />
    </Chip>
  );
}

export function RocketMark({ className = "" }: { className?: string }) {
  return (
    <Chip className={className} label="Rocket">
      {/* flat redraw on the shared chip — purple wordmark + orange swoosh */}
      <svg viewBox="0 0 64 26" className="h-[68%] w-[88%]" aria-hidden>
        <path d="M43.5 6.5c-8.5-3.4-20-1.2-26.5 5.2" stroke="#f6921e" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <text x="6" y="23.5" fontFamily="Arial, Helvetica, sans-serif" fontWeight="800" fontSize="16.5" fill="#8c3494">
          Rocket
        </text>
      </svg>
    </Chip>
  );
}

export function CardMark({ className = "" }: { className?: string }) {
  return (
    <Chip className={`${className} flex-col gap-[7%]`} label="Visa and Mastercard accepted">
      {/* stacked badge like real checkout rails: Visa over Mastercard */}
      <img src="/payments/visa.svg" alt="" className={`${IMG} h-[34%] w-[66%]`} draggable={false} />
      <img src="/payments/mastercard.svg" alt="" className={`${IMG} h-[46%] w-[46%]`} draggable={false} />
    </Chip>
  );
}
