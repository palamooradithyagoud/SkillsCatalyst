import React from "react";
import Link from "next/link";
import { ArrowLeft, Cookie, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import ScrollReveal from "@/components/ui/scroll-reveal";
import "@/app/skills-landing.css";

export const metadata: Metadata = {
  title: "Cookie Policy | SkillsCatalyst",
  description: "Official Cookie Policy explaining essential session and preference cookies used on SkillsCatalyst.",
};

export default function CookiePolicyPage() {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#09090B_0%,#17171C_26%,#52525B_54%,#E4E4E7_82%,#FFFFFF_100%)] text-[#111114] selection:bg-black selection:text-white">
      {/* Top Header Bar */}
      <header className="border-b border-white/15 bg-[#09090B]/90 backdrop-blur-md sticky top-0 z-30 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-neutral-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to SkillsCatalyst</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs font-semibold text-neutral-400">Official Legal Policy</span>
            <Link
              href="/privacy-policy"
              className="text-xs font-bold text-white hover:underline"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </header>

      {/* Main Document Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {/* Document Header Reveal */}
        <ScrollReveal
          id="reveal-cookie-header"
          triggerHook={0.95}
          durationPercent={85}
          className="border-b border-white/15 pb-8 mb-10"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/20 text-white text-xs font-bold uppercase tracking-wider mb-4">
            <Cookie className="w-3.5 h-3.5" />
            <span>Transparent Data &amp; Session Management</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
            Cookie Policy
          </h1>
          <p className="mt-3 text-sm sm:text-base text-neutral-300 font-medium">
            Last Updated: October 12, 2026 &bull; Technical breakdown of cookies used on SkillsCatalyst
          </p>
        </ScrollReveal>

        {/* Content Body with ScrollReveal on Each Section */}
        <article className="prose prose-neutral max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-neutral-800">
          <ScrollReveal
            id="reveal-cookie-1"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">1. What Are Cookies?</h2>
            <p className="text-neutral-700 m-0">
              Cookies are small text files stored on your browser or device when you visit websites.
              They allow web applications to remember your login session, editor settings, and active learning progress
              across page reloads without requiring you to re-authenticate on every action.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-cookie-2"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-4"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">2. Cookies We Use on SkillsCatalyst</h2>
            <p className="text-neutral-700 m-0">
              SkillsCatalyst strictly avoids invasive tracking cookies and third-party advertising cookies.
              We only deploy cookies essential to your student experience:
            </p>

            <div className="space-y-4">
              {/* Category 1 */}
              <div className="p-5 rounded-2xl bg-neutral-100/80 border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-black text-base m-0">A. Essential Authentication &amp; Security Cookies</h3>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-black text-white shrink-0">
                    Strictly Required
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-neutral-700 m-0">
                  These cookies store encrypted session identifiers and CSRF prevention tokens. They allow you to stay
                  securely logged into your student dashboard, view your roadmaps, and submit solutions without interruption.
                </p>
                <div className="text-xs text-neutral-500 font-mono pt-1">
                  Examples: sb-auth-token, sc_session_id, csrf_guard
                </div>
              </div>

              {/* Category 2 */}
              <div className="p-5 rounded-2xl bg-neutral-100/80 border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-black text-base m-0">B. Workspace &amp; UI Preference Cookies</h3>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-neutral-800 text-white shrink-0">
                    Functional
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-neutral-700 m-0">
                  These remember your preferred track filters, interface theme,
                  and layout preferences so your study workspace is instantly ready each time you practice.
                </p>
                <div className="text-xs text-neutral-500 font-mono pt-1">
                  Examples: sc_editor_lang, sc_theme_mode, sc_panel_layout
                </div>
              </div>

              {/* Category 3 */}
              <div className="p-5 rounded-2xl bg-neutral-100/80 border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-black text-base m-0">C. Anonymous System Performance Cookies</h3>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-neutral-200 text-black shrink-0">
                    Performance
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-neutral-700 m-0">
                  Aggregated telemetry to measure API responsiveness and page load latency.
                  This telemetry contains zero personally identifiable information (PII) and is never shared with external ad platforms.
                </p>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-cookie-3"
            className="p-6 sm:p-8 rounded-2xl bg-[#0D0D10] border border-white/15 text-white shadow-[0_18px_45px_rgba(0,0,0,0.28)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-white m-0">3. Zero Third-Party Advertising Cookies</h2>
            <div className="p-4 rounded-xl bg-white/10 border border-white/15 text-neutral-100 text-sm font-medium">
              SkillsCatalyst does not host third-party advertisement networks, tracking pixels, or cross-site tracking cookies.
              We are an education and career platform, not an advertising broker.
            </div>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-cookie-4"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">4. Managing &amp; Disabling Cookies</h2>
            <p className="text-neutral-700 m-0">
              You can control or delete cookies directly through your browser settings.
              Please note that disabling strictly necessary authentication cookies will prevent you from signing in
              or saving learning progress.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-neutral-700 text-sm m-0">
              <li><strong>Google Chrome:</strong> Settings &rarr; Privacy &amp; Security &rarr; Cookies and other site data</li>
              <li><strong>Mozilla Firefox:</strong> Settings &rarr; Privacy &amp; Security &rarr; Cookies and Site Data</li>
              <li><strong>Apple Safari:</strong> Preferences &rarr; Privacy &rarr; Manage Website Data</li>
              <li><strong>Microsoft Edge:</strong> Settings &rarr; Cookies and site permissions &rarr; Manage cookies</li>
            </ul>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-cookie-5"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">5. Questions &amp; Contact</h2>
            <p className="text-neutral-700 m-0">For any inquiries regarding our cookie practices, reach out to our team:</p>
            <div className="p-5 rounded-2xl bg-neutral-100 border border-neutral-200 space-y-2 text-sm font-semibold">
              <div className="font-bold text-black text-base">SkillsCatalyst Privacy &amp; Data Team</div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                <a
                  href="mailto:skillscatalyst5@gmail.com"
                  className="inline-flex items-center gap-1.5 text-black hover:underline font-bold"
                >
                  <Mail className="w-4 h-4" />
                  <span>skillscatalyst5@gmail.com</span>
                </a>
                <span className="hidden sm:inline text-neutral-300">&bull;</span>
                <a
                  href="tel:7330602101"
                  className="inline-flex items-center gap-1.5 text-black hover:underline font-bold"
                >
                  <Phone className="w-4 h-4" />
                  <span>+91 7330602101</span>
                </a>
              </div>
            </div>
          </ScrollReveal>
        </article>

        {/* Bottom Navigation */}
        <div className="mt-14 pt-8 border-t border-neutral-300 flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-neutral-700">
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="hover:text-black transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-conditions" className="hover:text-black transition-colors">
              Terms &amp; Conditions
            </Link>
          </div>
          <div>&copy; 2026 SkillsCatalyst. All Rights Reserved.</div>
        </div>
      </main>
    </div>
  );
}
