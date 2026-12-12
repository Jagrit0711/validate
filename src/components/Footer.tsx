import { Link } from "@tanstack/react-router";
import { Github, Youtube, Instagram, Mail, MessageCircle } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative bg-[#050505] pt-20 pb-10 border-t border-white/10 overflow-hidden mt-auto">
      <div
        className="absolute inset-0 z-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between gap-12 mb-16">
        <div className="md:w-1/2 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <img src="/zuupw.png" alt="Zuup" className="h-7 w-7 object-contain" />
            <span className="font-bold tracking-tight text-white text-xl">
              Zuup <span className="font-hand text-2xl text-[#FF3D7F] font-semibold">Validate</span>
            </span>
          </div>

          <h3 className="font-hand text-3xl sm:text-4xl text-white mb-2">
            Because trust needs proof.
          </h3>
          <p className="font-mono text-zinc-400 text-xs tracking-widest mb-6">
            validate.zuup.dev · Cryptographic Ledger
          </p>

          <div className="flex gap-3">
            <SocialIcon
              href="https://github.com/jagrit0711"
              icon={<Github size={16} />}
              label="GitHub"
            />
            <SocialIcon
              href="https://www.youtube.com/@joinzuup"
              icon={<Youtube size={16} />}
              label="YouTube"
            />
            <SocialIcon
              href="https://www.instagram.com/joinzuup"
              icon={<Instagram size={16} />}
              label="Instagram"
            />
            <SocialIcon
              href="https://joinzuup.substack.com/"
              icon={<Mail size={16} />}
              label="Newsletter"
            />
            <SocialIcon
              href="https://join.zuup.dev"
              icon={<MessageCircle size={16} />}
              label="Join Zuup"
            />
          </div>
        </div>

        <div className="md:w-1/2 grid grid-cols-3 gap-10 md:pl-16">
          <FooterCol
            title="Validate"
            links={[
              { href: "/#verify", label: "Verify Code" },
              { href: "/#studio", label: "Mailmerge Studio" },
              { href: "/#features", label: "Architecture" },
              { to: "/admin", label: "Issuer Console" },
            ]}
          />
          <FooterCol
            title="Ecosystem"
            links={[
              { href: "https://zuup.dev", label: "zuup.dev" },
              { href: "https://auth.zuup.dev", label: "auth.zuup.dev" },
              { href: "https://dash.zuup.dev", label: "dash.zuup.dev" },
            ]}
          />
          <FooterCol
            title="Legal"
            links={[
              { to: "/privacy", label: "Privacy Policy" },
              { to: "/terms", label: "Terms of Service" },
              { to: "/cookies", label: "Cookie Policy" },
                { to: "/legal", label: "Legal Hub" },
            ]}
          />
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 border-t border-white/10 pt-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-mono text-zinc-500 tracking-wider">
        <span>© {new Date().getFullYear()} Zuup.</span>
        <span>
          Made with <span className="text-[#FF3D7F]">♥</span> by teens
        </span>
      </div>
    </footer>
  );
}

function SocialIcon({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className="zuup-btn w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF3D7F]/60 hover:bg-[#FF3D7F]/10"
    >
      {icon}
    </a>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: Array<{ href?: string; to?: string; label: string }>;
}) {
  return (
    <div>
      <p className="font-semibold tracking-tight text-sm uppercase text-zinc-400 mb-4">{title}</p>
      <ul className="space-y-3">
        {links.map((l) => (
          <li key={l.label}>
            {l.to ? (
              <Link
                to={l.to}
                className="text-sm text-zinc-300 hover:text-[#FF3D7F] transition-colors"
              >
                {l.label}
              </Link>
            ) : (
              <a
                href={l.href}
                target={l.href?.startsWith("http") ? "_blank" : undefined}
                rel={l.href?.startsWith("http") ? "noreferrer" : undefined}
                className="text-sm text-zinc-300 hover:text-[#FF3D7F] transition-colors block"
              >
                {l.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
