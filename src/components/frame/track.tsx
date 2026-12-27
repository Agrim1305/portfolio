/* The length of page a section is read over, and how it arrives. The first
   screen's squares part every two of them; for Work ("grand") they stop on its
   name on the way.
   With `turns`, the scroll goes through that many panels before it moves on.
   See step-scroll.ts. */
export function Track({ way, turns, children }: { way?: "grand"; turns?: number; children: React.ReactNode }) {
  return (
    <div className="track" data-way={way} data-turns={turns}>
      {children}
    </div>
  );
}
