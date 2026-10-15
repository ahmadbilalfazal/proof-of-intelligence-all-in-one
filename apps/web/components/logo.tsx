import Link from "next/link";

export function Logo({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className="proof-logo" aria-label="Proof home">
      <span className="proof-mark" aria-hidden="true">
        <span />
        <span />
      </span>
      {!compact && <span className="proof-word">Proof</span>}
    </Link>
  );
}
