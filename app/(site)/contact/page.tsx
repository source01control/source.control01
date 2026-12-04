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

      <section className="p-5 sm:p-8 lg:p-10">
        <div className="relative max-w-2xl">
          <p className="section-label mb-10">MESSAGE</p>
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
