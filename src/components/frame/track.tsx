/* The length of page a section is read over, and how it arrives: rising over
   the one before (the default), or uncovered in place: from a small window
   that opens ("pill"), or square by square.
   With `turns`, the scroll goes through that many panels before it moves on.
   See step-scroll.ts. */
export function Track({ way, turns, children }: { way?: "pill" | "squares"; turns?: number; children: React.ReactNode }) {
  return (
    <div className="track" data-way={way} data-turns={turns}>
      {children}
    </div>
  );
}
