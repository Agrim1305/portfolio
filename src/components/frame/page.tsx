import { sections } from "@/lib/sections";

/* One section of the home page: a screen of its own where the page steps,
   an ordinary section everywhere else (see frame.css). */
export function Page({
  id,
  title,
  anchor,
  children,
}: {
  id: string;
  title: string;
  /** A second address for the same section. */
  anchor?: string;
  children: React.ReactNode;
}) {
  const { background, ink } = sections.find((s) => s.id === id)!;
  return (
    <section
      id={id}
     
      aria-labelledby={`${id}-title`}
      className="page"
      style={{ background, color: ink }}
    >
      {anchor && <span id={anchor} />}
      <div className="page-scroll" role="group" aria-labelledby={`${id}-title`}>
        <div className="page-body">
          <h2 id={`${id}-title`}>{title}</h2>
          {children}
        </div>
      </div>
    </section>
  );
}
