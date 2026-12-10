import { Link } from "@tanstack/react-router";

export function Header({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#050505]/88 backdrop-blur-xl">
      <nav className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <img src="/favicon.png" alt="Zuup" className="h-6 w-6 object-contain" />
          <span className="font-bold tracking-tight text-white text-base">
            Zuup{" "}
            <span className="font-hand text-2xl text-[#FF3D7F] font-semibold leading-none ml-0.5">
              Validate
            </span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
          <Link to="/" hash="verify" className="hover:text-white transition-colors">
            Verify
          </Link>
          <Link to="/" hash="studio" className="hover:text-white transition-colors">
            Studio
          </Link>
          <Link to="/" hash="features" className="hover:text-white transition-colors">
            Protocol
          </Link>
          <a
            href="https://dash.zuup.dev"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Control Plane
          </a>
        </div>

        <div className="flex items-center gap-3 text-sm font-medium shrink-0">
          {right !== undefined ? (
            right
          ) : (
            <Link
              to="/admin"
              className="zuup-btn bg-[#FF3D7F] text-white hover:bg-[#e62e6e] px-4 py-2 rounded-lg font-semibold whitespace-nowrap shadow-[0_0_24px_rgba(255,61,127,0.28)]"
            >
              Issuer Console
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
