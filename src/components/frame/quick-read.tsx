"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { isPlainClick, useGoTo } from "./page-cover";

const LINKS = [
  {
    id: "experience",
    title: "I ship software people use",
    text: "A voice assistant for live meetings at Viemo Capital. In internal use, with 31 of my changes merged.",
  },
  {
    id: "checks",
    title: "I think about the whole system",
    text: "I load-tested my own sign-in and measured three fixes. My pick cuts the slowest step from 0.65 seconds to 0.017 in tests.",
  },
  {
    id: "p-decision-guard",
    title: "I test honestly",
    text: "8 of 10 warnings were right in a blind test, and I published every miss.",
  },
  {
    id: "p-adelaide-rising-stars",
    title: "I work well with clients",
    text: "A tennis academy site in three weeks. It has helped win 10+ new clients.",
  },
];

/* The 30-second version: a small window with the summary, four ways in, and
   the two things a recruiter needs. */
export function QuickRead() {
  const [open, setOpen] = useState(false);
  const goTo = useGoTo();
  return (
    <>
      <button type="button" className="quick-open" onClick={() => setOpen(true)}>
        <span className="wide-only">30-second version</span>
        <span className="phone-only">Quick read</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="quick-title" className="quick">
        <div className="quick-body">
          <div className="quick-head">
            <h2 id="quick-title">Me in 30 seconds</h2>
            <button type="button" onClick={() => setOpen(false)}>
              Close
              <X aria-hidden />
            </button>
          </div>
          <p>
            Software engineer in Adelaide. Computer Science (AI) graduate, December 2026. Full working rights in
            Australia, free to start now, happy to relocate.
          </p>
          <ul>
            {LINKS.map(({ id, title, text }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={(e) => {
                    if (!isPlainClick(e)) return;
                    e.preventDefault();
                    goTo(id, { before: () => setOpen(false) });
                  }}
                >
                  <b>{title}</b>
                  <span>{text}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="quick-tools">TypeScript, Python, Java, React, Next.js, Node, PostgreSQL</p>
          <div className="quick-foot">
            <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
              Resume
            </a>
            <a href="mailto:agrimsh22@gmail.com">Email me</a>
          </div>
        </div>
      </Sheet>
    </>
  );
}
