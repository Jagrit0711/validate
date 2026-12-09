import { Link } from "@tanstack/react-router";

export const ZUUP_LOGO =
  "https://raw.githubusercontent.com/Jagrit0711/zuup-main/bc25cc6dafa9026827ffffa84f5d6740d86950ab/public/lovable-uploads/b44b8051-6117-4b37-999d-014c4c33dd13.png";

export function Header({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-6 z-50 w-full max-w-6xl mx-auto px-4 mb-12">
      <nav className="flex items-center justify-between px-6 py-3 rounded-lg bg-[#111114]/90 backdrop-blur-xl border border-white/10 shadow-xl">
        
        {/* Left: Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <img src={ZUUP_LOGO} alt="Zuup" className="h-6 w-6 object-contain" />
          <span className="font-semibold tracking-tight text-white">
            Validate
          </span>
        </Link>

        {/* Center: Links (Hidden on small screens) */}
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
          <Link to="/" hash="verify" className="hover:text-white transition-colors">
            Verify
          </Link>
          <Link to="/" hash="features" className="hover:text-white transition-colors">
            Architecture
          </Link>
          <Link to="/admin" className="hover:text-white transition-colors">
            Studio
          </Link>
        </div>

        {/* Right: CTAs */}
        <div className="flex items-center gap-3 text-sm font-medium">
          {right !== undefined ? (
            right
          ) : (
            <Link
              to="/admin"
              className="bg-emerald-500 text-zinc-950 hover:bg-emerald-400 px-4 py-2 rounded-md font-semibold transition-colors whitespace-nowrap"
            >
              Issuer Console
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
