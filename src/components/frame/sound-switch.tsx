"use client";

import { useEffect } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { setSound, tap, useSound } from "@/lib/sound";

/* In the top bar. While it is on, every press on the page has its tap. */
export function SoundSwitch() {
  const on = useSound();
  useEffect(() => {
    if (!on) return;
    const press = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("a, button")) tap();
    };
    window.addEventListener("click", press, true);
    return () => window.removeEventListener("click", press, true);
  }, [on]);
  return (
    <button type="button" className="nav-sound" aria-label="Sound" aria-pressed={on} title={on ? "Sound is on" : "Sound is off"} onClick={() => setSound(!on)}>
      {on ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
    </button>
  );
}
