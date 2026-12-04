import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { journalPosts } from "@/lib/data";

export const metadata: Metadata = {
  title: "Field Notes",
  description:
    "SOURCE CONTROL field notes — reports, artist profiles, and underground culture.",
};

function formatFeatureDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  return date
    .toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

export default function JournalPage() {
  return (
    <div className="field-notes-page w-full min-h-screen">
      <header className="field-notes-hero">
        <div className="field-notes-hero__inner">
          <h1 className="field-notes-hero__title">Field Notes</h1>
        </div>
      </header>

      <div className="field-notes-content">
        <section className="field-notes-section" aria-label="Notes">
          <ul className="field-notes-grid">
            {journalPosts.map((post, index) => (
              <li key={post.id}>
                <Link
                  href={`/journal/${post.slug}`}
                  className="field-notes-card group"
                >
                  <div className="field-notes-card__media">
                    {post.cover ? (
                      <Image
                        src={post.cover.url}
                        alt={post.cover.alt}
                        fill
                        className="object-cover"
                        sizes="(max-width: 719px) 100vw, 50vw"
                        priority={index === 0}
                      />
                    ) : (
                      <div className="field-notes-featured__placeholder" />
                    )}
                  </div>
                  <div className="field-notes-card__copy">
                    <p className="field-notes-meta">
                      {formatFeatureDate(post.publishedAt)}
                    </p>
                    <h2 className="field-notes-card__title">{post.title}</h2>
                    <p className="field-notes-card__excerpt">{post.excerpt}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
