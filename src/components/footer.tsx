// Bottom padding leaves room for the floating Ask launcher.
export function Footer() {
  return (
    <footer className="wrap flex flex-col gap-2 pb-24 pt-6 text-[13px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
      <span>© {new Date().getFullYear()} Agrim Sharma</span>
      <span>Built with Next.js · Deployed on Vercel</span>
    </footer>
  );
}
