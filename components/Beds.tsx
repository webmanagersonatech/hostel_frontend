import clsx from "clsx";

/** Row of beds: filled = occupied. */
export default function Beds({ total, used }: { total: number; used: number }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${used} of ${total} beds occupied`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={clsx("bed", i < used && "bed-on")} />
      ))}
    </span>
  );
}
