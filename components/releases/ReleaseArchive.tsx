import {
  catalogueReleases,
  getReleaseBackgroundImage,
  getReleaseExcerpt,
} from "@/lib/releases";
import { HomeFeedItem } from "@/components/homepage/HomeFeedItem";

export function ReleaseArchive() {
  return (
    <div className="releases-page w-full min-h-screen">
      <header className="releases-page__hero">
        <div className="releases-page__hero-inner">
          <h1 className="releases-page__title">Releases</h1>
        </div>
      </header>

      <div className="releases-page__content">
        <section className="home-feed__list" aria-label="Catalogue">
          {catalogueReleases.map((release, index) => (
            <HomeFeedItem
              key={release.id}
              href={release.href}
              image={getReleaseBackgroundImage(release.catalog, release.image)}
              imageAlt={release.alt}
              title={release.title}
              excerpt={getReleaseExcerpt(release)}
              priority={index === 0}
            />
          ))}
        </section>
      </div>
    </div>
  );
}
