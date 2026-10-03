import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="Proof home">
      <span className="brand-symbol" aria-hidden="true">P</span>
      {!compact && <span className="brand-word">Proof</span>}
    </Link>
  );
}
