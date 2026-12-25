"use client";

import { useState } from "react";

/* A row of buttons where one is always on. Plain buttons, so Tab reaches
   each one and the arrow keys keep turning the page. */
export function Choices({
  label,
  names,
  chosen,
  onChoose,
  className,
}: {
  label: string;
  names: readonly string[];
  chosen: number | null;
  onChoose: (i: number) => void;
  className: string;
}) {
  return (
    <div className={className} role="group" aria-label={label}>
      {names.map((name, i) => (
        <button key={name} type="button" aria-pressed={i === chosen} onClick={() => onChoose(i)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export type Screen = { name: string; caption: string; picture: React.ReactNode };

/** A picture with its own crop for phones, at `<src>-phone.webp`. */
export function ScreenShot({ src, alt }: { src: string; alt: string }) {
  return (
    <picture>
      <source media="(width <= 620px)" srcSet={`${src}-phone.webp`} />
      <img src={`${src}.webp`} alt={alt} />
    </picture>
  );
}

/* Real screens of the app, one at a time, in a browser frame. */
export function AppScreens({ address, screens, note }: { address: string; screens: Screen[]; note: string }) {
  const [at, setAt] = useState(0);
  const { caption, picture } = screens[at];
  return (
    <>
      <Choices
        label="Screens of the app"
        names={screens.map((s) => s.name)}
        chosen={at}
        onChoose={setAt}
        className="demo-screens"
      />
      <div className="demo-frame">
        <p>{address}</p>
        {/* Keyed, so a new screen never shows the last one while it loads. */}
        <div key={at}>{picture}</div>
      </div>
      <output className="demo-caption">{caption}</output>
      <p className="demo-note">{note}</p>
    </>
  );
}
