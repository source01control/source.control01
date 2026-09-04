"use client";

import { useState, type FormEvent } from "react";

const SUBJECTS = [
  "GENERAL ENQUIRIES",
  "BOOKINGS",
  "DEMO SUBMISSION",
  "PRESS",
  "DISTRIBUTION",
  "OTHER",
] as const;

type Status = "idle" | "submitting" | "success" | "error";

const fieldClassName =
  "w-full bg-[#0a0a0a] border border-white/20 px-4 py-3 font-[family-name:var(--font-mono)] text-[10px] tracking-[0.08em] text-white outline-none focus:border-white/50 transition-colors placeholder:text-white/65";

const labelClassName =
  "block font-[family-name:var(--font-mono)] text-[9px] tracking-[0.3em] text-white/85 mb-2";

export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;

    const form = event.currentTarget;
    const data = new FormData(form);

    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      subject: String(data.get("subject") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
      website: String(data.get("website") ?? "").trim(),
    };

    if (
      !payload.name ||
      !payload.email ||
      !payload.subject ||
      !payload.message
    ) {
      setStatus("error");
      return;
    }

    setStatus("submitting");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setStatus("error");
        return;
      }

      form.reset();
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <form className="space-y-5" onSubmit={handleSubmit} noValidate={false}>
        <div>
          <label htmlFor="name" className={labelClassName}>
            NAME
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name"
            disabled={status === "submitting"}
            className={fieldClassName}
            placeholder="YOUR NAME"
          />
        </div>

        <div>
          <label htmlFor="email" className={labelClassName}>
            EMAIL
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            disabled={status === "submitting"}
            className={fieldClassName}
            placeholder="you@domain.com"
          />
        </div>

        <div>
          <label htmlFor="subject" className={labelClassName}>
            SUBJECT
          </label>
          <select
            id="subject"
            name="subject"
            required
            defaultValue=""
            disabled={status === "submitting"}
            className={`${fieldClassName} focus:border-white/50`}
          >
            <option value="" disabled>
              SELECT SUBJECT
            </option>
            {SUBJECTS.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="message" className={labelClassName}>
            MESSAGE
          </label>
          <textarea
            id="message"
            name="message"
            rows={5}
            required
            disabled={status === "submitting"}
            className={`${fieldClassName} resize-y min-h-[120px]`}
            placeholder="YOUR MESSAGE..."
          />
        </div>

        {/* Honeypot — visually hidden, not displayed to users */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
        >
          <label htmlFor="website">Website</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <button
          type="submit"
          className="corner-bracket mt-2 disabled:opacity-50"
          disabled={status === "submitting"}
        >
          {status === "submitting" ? "TRANSMITTING" : "TRANSMIT"}
          <span aria-hidden>→</span>
        </button>
      </form>

      {status === "success" ? (
        <div
          className="mt-8 space-y-2"
          role="status"
          aria-live="polite"
        >
          <p className="font-[family-name:var(--font-mono)] text-[10px] tracking-[0.12em] text-white">
            TRANSMISSION RECEIVED →
          </p>
          <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.1em] text-white/85">
            Your message has been received.
          </p>
        </div>
      ) : null}

      {status === "error" ? (
        <div
          className="mt-8 space-y-2"
          role="alert"
          aria-live="assertive"
        >
          <p className="font-[family-name:var(--font-mono)] text-[10px] tracking-[0.12em] text-white">
            TRANSMISSION FAILED →
          </p>
          <p className="font-[family-name:var(--font-mono)] text-[9px] tracking-[0.1em] text-white/85">
            Please try again.
          </p>
        </div>
      ) : null}
    </>
  );
}
