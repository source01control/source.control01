import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact SOURCE CONTROL — bookings, demos, and press enquiries.",
};

export default function ContactPage() {
  return (
    <div className="home-shell w-full">
      <PageHeader
        title="CONTACT"
        subtitle="Open channel for bookings, demo submissions, press, and distribution."
      />

      <section className="grid grid-cols-1 lg:grid-cols-2 border-b border-white/20">
        <div className="p-5 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-white/20">
          <p className="section-label mb-10">CHANNELS</p>

          <div className="space-y-12">
            <div>
              <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.3em] text-white/30">
                GENERAL / BOOKINGS
              </p>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] tracking-[0.08em] text-white/55">
                Use the contact form →
              </p>
            </div>

            <div>
              <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.3em] text-white/30">
                DEMO SUBMISSIONS
              </p>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] tracking-[0.08em] text-white/55">
                Use the contact form →
              </p>
            </div>

            <div>
              <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.3em] text-white/30">
                PRESS / DISTRIBUTION
              </p>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] tracking-[0.08em] text-white/55">
                Use the contact form →
              </p>
            </div>

            <div>
              <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.3em] text-white/30">
                LOCATION
              </p>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] tracking-[0.12em] text-white/45">
                LONDON // MANCHESTER // BERLIN
              </p>
            </div>
          </div>
        </div>

        <div className="relative p-5 sm:p-8 lg:p-10">
          <p className="section-label mb-10">MESSAGE</p>
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
