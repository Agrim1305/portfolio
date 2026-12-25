"use client";

import { Component, lazy, Suspense, useEffect, useRef, useState } from "react";

const DEMOS: Record<string, React.LazyExoticComponent<React.ComponentType<{ address: string }>>> = {
  "decision-guard": lazy(() => import("./decision-guard-demo")),
  metaplay: lazy(() => import("./metaplay-demo")),
  pathfinder: lazy(() => import("./pathfinder-demo")),
};

/* Anything a demo throws, or a script that never came, leaves the still. */
class Safely extends Component<{ still: React.ReactNode; children: React.ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? this.props.still : this.props.children;
  }
}

/* A project's demo. Its script and data are fetched once the visitor is one
   section away; until then, and if they fail, the project's screenshot
   (`children`) stands there. `address` is where the real app lives, for a demo
   that shows it. */
export function Demo({ slug, address = "", children }: { slug: string; address?: string; children: React.ReactNode }) {
  const [near, setNear] = useState(false);
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "50% 0px" });
    seen.observe(mark.current!.closest("section")!);
    return () => seen.disconnect();
  }, []);
  const Live = DEMOS[slug];
  return (
    <>
      <span ref={mark} hidden />
      <Safely still={children}>
        <Suspense fallback={children}>{near && Live ? <Live address={address} /> : children}</Suspense>
      </Safely>
    </>
  );
}
