import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Header } from "@/components/Header";

export const Route = createFileRoute("/cookies")({
  component: Cookies,
});

function Cookies() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-16 relative z-10 text-foreground">
        <h1 className="text-4xl font-bold mb-8">Cookie &amp; Tracking Policy</h1>
        <p className="text-muted-foreground mb-12">
          Last updated: {new Date().toLocaleDateString()}
        </p>

        <div className="space-y-8">
          <div>
            <h2 className="text-2xl font-semibold mb-3">1. What Are Cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              Cookies are small text files stored on your device when you visit a website. They help the site remember your preferences,
              keep you signed in, and understand how you use the service.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">2. Categories We Use</h2>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left p-2 font-semibold">Category</th>
                  <th className="text-left p-2 font-semibold">Purpose</th>
                  <th className="text-left p-2 font-semibold">Examples</th>
                  <th className="text-left p-2 font-semibold">Consent</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5">
                  <td className="p-2 font-mono text-[#FF3D7F]">Essential</td>
                  <td className="p-2">Keep you signed in, CSRF protection, load balancing, fraud prevention.</td>
                  <td className="p-2"><code>session_id</code>, <code>csrf_token</code>, <code>auth_token</code></td>
                  <td className="p-2 text-zinc-400">No (strictly necessary)</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="p-2 font-mono text-[#FF3D7F]">Preferences</td>
                  <td className="p-2">Remember editor theme, language, layout, consent choices.</td>
                  <td className="p-2"><code>editor_theme</code>, <code>preferred_lang</code>, <code>cookie_consent</code></td>
                  <td className="p-2">Yes (opt-in)</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="p-2 font-mono text-[#FF3D7F]">Analytics</td>
                  <td className="p-2">Aggregate usage stats (pages viewed, verify runs, errors) to improve the product.</td>
                  <td className="p-2">Plausible / self-hosted <code>_pk_*</code></td>
                  <td className="p-2">Yes (opt-in)</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="p-2 font-mono text-[#FF3D7F]">Marketing</td>
                  <td className="p-2">Campaign attribution, referral tracking (only if you opt in to emails).</td>
                  <td className="p-2"><code>utm_*</code>, <code>ref_code</code></td>
                  <td className="p-2">Yes (opt-in)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">3. Third-Party Cookies</h2>
            <ul className="text-muted-foreground leading-relaxed space-y-2">
              <li><strong>GitHub OAuth:</strong> Sets cookies during sign-in flow (session, CSRF). We do not control these.</li>
              <li><strong>Google OAuth:</strong> Sets cookies during sign-in flow. We do not control these.</li>
              <li><strong>Cloudflare:</strong> Sets <code>__cf_bm</code> (bot management) and <code>cf_clearance</code> (challenge bypass). Essential for security.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">4. Local Storage &amp; Session Storage</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use <code>localStorage</code> and <code>sessionStorage</code> for:
            </p>
            <ul className="text-muted-foreground leading-relaxed space-y-1 ml-4">
              <li>Admin panel preferences (theme, filters, pagination) — <strong>never leaves your browser</strong>.</li>
              <li>Authentication tokens (short-lived, HttpOnly-equivalent via secure cookies where possible).</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed">
              You can clear this data anytime via your browser's developer tools or "Clear site data".
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">5. Your Choices</h2>
            <ul className="text-muted-foreground leading-relaxed space-y-2">
              <li><strong>Essential cookies</strong> cannot be disabled; the Service will not work without them.</li>
              <li><strong>Optional categories</strong> (Preferences, Analytics, Marketing) can be toggled via the cookie banner on first visit.</li>
              <li>You can also block/delete cookies via browser settings — but this may break sign-in and preferences.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">6. Retention</h2>
            <ul className="text-muted-foreground leading-relaxed space-y-1 ml-4">
              <li>Session cookies: deleted when you close the browser.</li>
              <li>Persistent cookies: up to 13 months (analytics) or until you withdraw consent.</li>
              <li>Auth tokens: 30 days (refresh) / 15 min (access), rotated on use.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">7. Do Not Track (DNT)</h2>
            <p className="text-muted-foreground leading-relaxed">
              We respect the <code>DNT: 1</code> header: if enabled, we disable analytics cookies automatically (treated as opt-out).
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">8. Legal Basis (India &amp; US)</h2>
            <ul className="text-muted-foreground leading-relaxed space-y-2">
              <li><strong>India (DPDP Act 2023):</strong> Essential cookies = legitimate interest / contract; optional = explicit consent.</li>
              <li><strong>US (CCPA/CPRA, ePrivacy-like state laws):</strong> "Sale/share" opt-out honored via cookie banner; no cross-context behavioral advertising.</li>
              <li><strong>EU/UK (ePrivacy Directive + GDPR):</strong> Prior consent for non-essential cookies; granular controls.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">9. Changes</h2>
            <p className="text-muted-foreground leading-relaxed">
              We will update this policy when we add/remove cookies or change purposes. The "Last updated" date reflects the latest change.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-semibold mb-3">10. Contact</h2>
            <p className="text-muted-foreground leading-relaxed">
              Questions? Email <a href="mailto:jagrit@zuup.dev" className="text-primary hover:underline">jagrit@zuup.dev</a>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}