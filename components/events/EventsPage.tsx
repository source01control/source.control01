import Image from "next/image";
import Link from "next/link";
import { eventHref, events } from "@/lib/events";

function getEventExcerpt(event: (typeof events)[number]): string {
  if (event.about?.trim()) {
    const first = event.about.trim().split(/\n\n/)[0] ?? "";
    const sentence = first.match(/^[\s\S]*?[.!?]/)?.[0] ?? first;
    return sentence.trim();
  }
  return "Live date from Source Control.";
}

export function EventsPage() {
  const [featured, ...rest] = events;

  return (
    <div className="field-notes-page events-page w-full min-h-screen">
      <header className="field-notes-hero">
        <div className="field-notes-hero__inner">
          <h1 className="field-notes-hero__title">Events</h1>
        </div>
      </header>

      <div className="field-notes-content">
        {featured ? (
          <section className="field-notes-section" aria-label="Featured">
            <h2 className="field-notes-section__label">
              <span aria-hidden="true">/</span> Featured
            </h2>

            <Link
              href={eventHref(featured.slug)}
              className="field-notes-featured group"
            >
              <div className="field-notes-featured__media">
                <Image
                  src={featured.artwork}
                  alt={featured.alt}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1023px) 100vw, 55vw"
                  priority
                />
              </div>
              <div className="field-notes-featured__copy">
                <p className="field-notes-meta">{featured.date}</p>
                <h3 className="field-notes-featured__title">{featured.title}</h3>
                <p className="field-notes-featured__excerpt">
                  {getEventExcerpt(featured)}
                </p>
                <p className="field-notes-featured__byline">Source Control</p>
              </div>
            </Link>
          </section>
        ) : null}

        {rest.length > 0 ? (
          <section className="field-notes-section" aria-label="Latest">
            <h2 className="field-notes-section__label">
              <span aria-hidden="true">/</span> Latest
            </h2>
            <ul className="field-notes-list">
              {rest.map((event) => (
                <li key={event.id}>
                  <Link
                    href={eventHref(event.slug)}
                    className="field-notes-list-item group"
                  >
                    <div className="field-notes-list-item__media">
                      <Image
                        src={event.artwork}
                        alt={event.alt}
                        fill
                        className="object-cover"
                        sizes="(max-width: 639px) 40vw, 220px"
                      />
                    </div>
                    <div className="field-notes-list-item__copy">
                      <p className="field-notes-meta">{event.date}</p>
                      <h3 className="field-notes-list-item__title">
                        {event.title}
                      </h3>
                      <p className="field-notes-list-item__excerpt">
                        {getEventExcerpt(event)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
