import type { Metadata } from "next";
import Link from "next/link";
import "./story.css";

export const metadata: Metadata = { title: "Page not found | Agrim Sharma" };

export default function NotFound() {
  return (
    <main className="wrap flex min-h-svh flex-col items-start justify-center gap-8">
      <h1 className="max-w-[18ch] text-[clamp(40px,5.4vw,84px)] font-bold leading-[1.06] tracking-[-0.032em]">
        This page does not exist.
      </h1>
      <Link href="/" className="pill">
        Back to the home page
      </Link>
    </main>
  );
}
