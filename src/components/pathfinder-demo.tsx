"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { arisReacts } from "@/components/cloud";
import { AppScreens, Choices, ScreenShot } from "@/components/demo-parts";
import { useView } from "@/lib/step-scroll";
import { createStreetMap, load, namedTrip, randomTrip, type Result, type Streets } from "@/lib/street-map";

const CITY = "/images/demos/pathfinder-city";
const CITY_ALT = "Pathfinder searching the streets of Adelaide until it finds a route";

/* The real app racing at its own 0.5x speed, with its "Junctions A* skipped"
   layer on, over and over while its section is up. */
function Recording() {
  const { id } = useView();
  const here = id === "p-pathfinder";
  // This only ever renders in the browser (demo.tsx), so it can look.
  const [phone] = useState(() => window.matchMedia("(width <= 620px)").matches);
  const [playing, setPlaying] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    // Refused (a phone saving power) leaves the first picture. Leaving before
    // it starts also rejects, but it should play on coming back.
    if (here && playing) video.current?.play().catch((e: DOMException) => e.name === "NotAllowedError" && setPlaying(false));
    else video.current?.pause();
  }, [here, playing]);
  const name = phone ? "pathfinder-phone" : "pathfinder";
  return (
    <>
      <video
        ref={video}
        src={`/videos/demos/${name}.mp4`}
        poster={`${CITY}${phone ? "-phone" : ""}.webp`}
        role="img"
        aria-label={`A recording of ${CITY_ALT}`}
        muted
        loop
        playsInline
      />
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause the recording" : "Play the recording"}>
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
      </button>
    </>
  );
}

const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TRIPS = ["Victoria Square to Rundle Mall", "Hindmarsh Square to Victoria Square", "Surprise me"];
const LOOK_PX = 60;
const LOOK: Record<string, [number, number]> = {
  ArrowLeft: [LOOK_PX, 0],
  ArrowRight: [-LOOK_PX, 0],
  ArrowUp: [0, LOOK_PX],
  ArrowDown: [0, -LOOK_PX],
};

function TrySearch({ streets }: { streets: Streets }) {
  const graph = useMemo(() => load(streets), [streets]);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<ReturnType<typeof createStreetMap>>(null);
  const [trip, setTrip] = useState<number | null>(0);
  const [counts, setCounts] = useState([0, 0]);
  const [result, setResult] = useState<Result>();
  const [zoom, setZoom] = useState({ in: true, out: false });

  useEffect(() => {
    const made = createStreetMap(host.current!, streets, graph, {
      onCount: (astar, dijkstra) => setCounts([astar, dijkstra]),
      onStart: () => setResult(undefined),
      onDone: (result) => {
        setResult(result);
        arisReacts("yes");
      },
      onZoom: setZoom,
      onPick: () => setTrip(null),
    });
    map.current = made;
    made.go(namedTrip(graph, "Victoria Square", "Rundle Mall"));
    return made.destroy;
  }, [streets, graph]);

  const most = result?.dijkstra.order.length ?? Math.max(1, counts[1]);
  const metres = result?.astar.dist ?? 0;
  return (
    <>
      <Choices
        label="Trips to try"
        names={TRIPS}
        chosen={trip}
        onChoose={(i) => {
          setTrip(i);
          map.current?.go(
            i === 0
              ? namedTrip(graph, "Victoria Square", "Rundle Mall")
              : i === 1
                ? namedTrip(graph, "Hindmarsh Square", "Victoria Square")
                : randomTrip(graph),
          );
        }}
        className="demo-choices"
      />
      <div ref={host} className="map">
        <div
          role="img"
          aria-label="Street map of central Adelaide. When it is zoomed in, the arrow keys look around."
          tabIndex={0}
          onKeyDown={(e) => {
            // Handled here, the arrows don't also turn the page.
            if (LOOK[e.key] && map.current?.look(...LOOK[e.key])) e.preventDefault();
          }}
        >
          <canvas />
          <canvas />
          <canvas />
        </div>
        {!isStill() && (
          <button type="button" className="map-again" onClick={() => map.current?.again()}>
            Play again
          </button>
        )}
        <div className="map-zoom" role="group" aria-label="Map zoom">
          <button type="button" aria-label="Zoom in" disabled={!zoom.in} onClick={() => map.current?.zoomBy(1.8)}>
            <span aria-hidden>+</span>
          </button>
          <button type="button" aria-label="Zoom out" disabled={!zoom.out} onClick={() => map.current?.zoomBy(1 / 1.8)}>
            <span aria-hidden>&minus;</span>
          </button>
          {zoom.out && (
            <button type="button" onClick={() => map.current?.fit()}>
              Fit
            </button>
          )}
        </div>
        <p>Tap to move the finish. Pinch to zoom.</p>
      </div>
      <dl className="map-counts">
        {["A*, aims for the finish", "Dijkstra, looks everywhere"].map((name, i) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{counts[i].toLocaleString("en-AU")}</dd>
            <i aria-hidden style={{ "--share": `${(counts[i] / most) * 100}%` } as React.CSSProperties} />
          </div>
        ))}
      </dl>
      <output className="map-result">
        {result ? (
          <>
            Same {metres < 1000 ? `${Math.round(metres)} metre` : `${(metres / 1000).toFixed(1)} km`} walk,{" "}
            <b>
              with {Math.round((1 - result.astar.order.length / result.dijkstra.order.length) * 100)}% less searching
            </b>
            . Each dot is a street corner it checked.
          </>
        ) : (
          "Both searches start together, at the same speed."
        )}
      </output>
      {!isStill() && <p className="map-pace">Slowed down so you can see it.</p>}
    </>
  );
}

export default function PathfinderDemo({ address }: { address: string }) {
  const [tab, setTab] = useState(0);
  const [streets, setStreets] = useState<Streets | "failed">();
  useEffect(() => {
    fetch("/data/adelaide.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setStreets)
      .catch(() => setStreets("failed"));
  }, []);

  const screens = [
    {
      name: "The city",
      caption: "Pick two places in Adelaide. Three searches race to find the walk.",
      picture: isStill() ? <ScreenShot src={CITY} alt={CITY_ALT} /> : <Recording />,
    },
    {
      name: "On a hill",
      caption: "The same searches on a small board, so you can see every square they check.",
      picture: (
        <ScreenShot
          src="/images/demos/pathfinder-grid"
          alt="Pathfinder on a small hill, with one route over it and one around it"
        />
      ),
    },
    {
      name: "Line by line",
      caption: "Run the code one line at a time and watch it think.",
      picture: (
        <ScreenShot
          src="/images/demos/pathfinder-step"
          alt="Pathfinder stepping through its search code one line at a time"
        />
      ),
    },
  ];
  return (
    <div className="demo pathfinder">
      <Choices
        label="Pathfinder"
        names={["The app", "Try the search"]}
        chosen={tab}
        onChoose={setTab}
        className="demo-tabs"
      />
      {tab === 0 ? (
        <AppScreens address={address} screens={screens} note="The real app, recorded while it runs." />
      ) : streets === "failed" ? (
        <>
          <div className="demo-frame">
            <div>
              <ScreenShot src={CITY} alt={CITY_ALT} />
            </div>
          </div>
          <output className="demo-caption">The street map did not load. This is a picture of the real app.</output>
        </>
      ) : streets ? (
        <TrySearch streets={streets} />
      ) : (
        <output className="demo-caption">Loading the street map</output>
      )}
      <p className="demo-credit">
        Map data ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}
