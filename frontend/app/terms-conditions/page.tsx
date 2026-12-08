import React from "react";
import Link from "next/link";
import { ArrowLeft, Scale, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import ScrollReveal from "@/components/ui/scroll-reveal";
import "@/app/skills-landing.css";

export const metadata: Metadata = {
  title: "Terms & Conditions | SkillsCatalyst",
  description: "Official Terms of Service and Code of Conduct for SkillsCatalyst learners and subscribers.",
};

export default function TermsConditionsPage() {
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
          <div className="flex items-center gap-4">
            <Link
              href="/pricing"
              className="text-xs font-bold text-neutral-300 hover:text-white hover:underline"
            >
              Pricing
            </Link>
            <Link
              href="/verify"
              className="text-xs font-bold text-neutral-300 hover:text-white hover:underline"
            >
              Verify
            </Link>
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
          id="reveal-terms-header"
          triggerHook={0.95}
          durationPercent={85}
          className="border-b border-white/15 pb-8 mb-10"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/20 text-white text-xs font-bold uppercase tracking-wider mb-4">
            <Scale className="w-3.5 h-3.5" />
            <span>Learner Agreement &amp; Platform Guidelines</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
            Terms &amp; Conditions
          </h1>
          <p className="mt-3 text-sm sm:text-base text-neutral-300 font-medium">
            Last Updated: October 12, 2026 &bull; Effective for all registered students and platform visitors
          </p>
        </ScrollReveal>

        {/* Content Body with ScrollReveal on Each Section */}
        <article className="prose prose-neutral max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-neutral-800">
          <ScrollReveal
            id="reveal-terms-1"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">1. Acceptance of Terms</h2>
            <p className="text-neutral-700 m-0">
              By registering an account, visiting, or accessing the learning roadmaps, practice sheets, ATS resume review,
              or assessment engines at{" "}
              <Link href="/" className="font-bold text-black underline">
                skillscatalyst.in
              </Link>
              , you agree to be bound by these Terms &amp; Conditions and all applicable laws and regulations.
              If you do not agree with any of these terms, you are prohibited from using or accessing this site.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-2"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">2. Single-Learner License &amp; Permitted Use</h2>
            <p className="text-neutral-700 m-0">
              SkillsCatalyst grants you a personal, non-exclusive, non-transferable, revocable license to access our
              structured curriculum, coding practice sheets, and interview resources solely for your personal,
              non-commercial educational growth.
            </p>
            <p className="font-bold text-black m-0">You agree NOT to:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-neutral-700 m-0">
              <li>Share your account credentials with multiple individuals or third parties.</li>
              <li>Deploy automated bots, spiders, or scrapers to extract curriculum text, roadmaps, or question banks.</li>
              <li>Reverse engineer, decompile, or disassemble our evaluation and scoring infrastructure.</li>
              <li>Attempt to bypass access controls, rate limiters, or certificate verification protocols.</li>
            </ul>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-3"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">3. AI Mentor &amp; Acceptable Use</h2>
            <p className="text-neutral-700 m-0">
              Our practice arena and AI career mentor are provided to help learners develop genuine engineering competency.
              You agree not to submit malicious payloads, automated abuse traffic, prompt-injection attacks,
              or any requests intended to compromise platform security. Violations result in immediate and permanent account termination.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-4"
            className="p-6 sm:p-8 rounded-2xl bg-[#0D0D10] border border-white/15 text-white shadow-[0_18px_45px_rgba(0,0,0,0.28)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-white m-0">4. Paid Pro Passes &amp; No-Refund Policy</h2>
            <p className="text-neutral-300 m-0">
              SkillsCatalyst offers student-accessible pricing tiers (e.g. 1-Month Sprint Pass at ₹149 and 3-Month Pro Pass at ₹400).
            </p>
            <div className="p-4 sm:p-5 rounded-xl bg-white/10 border border-white/15 text-neutral-100 text-sm space-y-2">
              <p className="font-bold text-white m-0">Strict No-Refund Policy After Buying:</p>
              <p className="text-neutral-200 m-0">
                All paid PRO pass purchases are <strong>final and strictly non-refundable once bought</strong> because
                unrestricted digital access (company sets, roadmaps, unlimited learning videos, SkillBits, and AI Mentor Pro)
                is unlocked immediately upon payment confirmation. Please evaluate our Student Free tier before buying.
                If you encounter a duplicate bank debit or technical payment failure, email our support team at{" "}
                <a href="mailto:support@skillscatalyst.in" className="font-bold text-white underline">support@skillscatalyst.in</a>{" "}
                or call{" "}
                <a href="tel:7330602101" className="font-bold text-white underline">+91 7330602101</a> with your registered email and transaction ID for technical billing verification.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-5"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">5. Digital Certificates &amp; Integrity</h2>
            <p className="text-neutral-700 m-0">
              Digital certificates issued by SkillsCatalyst include cryptographic verification IDs verifiable publicly at{" "}
              <Link href="/verify" className="font-bold text-black underline">
                /verify
              </Link>
              . We reserve the right to revoke any certificate if plagiarism, unauthorized code sharing, or fraudulent
              activity is detected during milestone assessments.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-6"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">6. Intellectual Property</h2>
            <p className="text-neutral-700 m-0">
              All curriculum designs, roadmap logic, tree graphs, proprietary assessment algorithms, and the SkillsCatalyst logo
              are the exclusive intellectual property of SkillsCatalyst. You may not copy, reproduce, or republish our materials
              without prior express written permission from our founder.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-7"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">7. Governing Law &amp; Jurisdiction</h2>
            <p className="text-neutral-700 m-0">
              These Terms &amp; Conditions are governed by and construed in accordance with the laws of the Republic of India.
              Any disputes arising under these terms shall be subject to the exclusive jurisdiction of the competent courts in
              Hyderabad, Telangana, India.
            </p>
          </ScrollReveal>

          <ScrollReveal
            id="reveal-terms-8"
            className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-black/15 shadow-[0_18px_45px_rgba(0,0,0,0.16)] space-y-3"
          >
            <h2 className="text-xl sm:text-2xl font-black text-black m-0">8. Contact Information</h2>
            <div className="p-5 rounded-2xl bg-neutral-100 border border-neutral-200 space-y-2 text-sm font-semibold">
              <div className="font-bold text-black text-base">SkillsCatalyst Administration</div>
              <div className="text-neutral-600 font-medium">Founder: Palamoor Adithya Goud</div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                <a
                  href="mailto:support@skillscatalyst.in"
                  className="inline-flex items-center gap-1.5 text-black hover:underline font-bold"
                >
                  <Mail className="w-4 h-4" />
                  <span>support@skillscatalyst.in</span>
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
            <Link href="/" className="hover:text-black transition-colors">
              Home
            </Link>
            <Link href="/pricing" className="hover:text-black transition-colors text-black font-extrabold">
              Pricing
            </Link>
            <Link href="/verify" className="hover:text-black transition-colors font-extrabold">
              Verify
            </Link>
            <Link href="/privacy-policy" className="hover:text-black transition-colors">
              Privacy Policy
            </Link>
            <Link href="/cookie-policy" className="hover:text-black transition-colors">
              Cookie Policy
            </Link>
          </div>
          <div>&copy; 2026 SkillsCatalyst. All Rights Reserved.</div>
        </div>
      </main>
    </div>
  );
}
