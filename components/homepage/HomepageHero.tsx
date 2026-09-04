"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { featuredRelease } from "@/lib/homepage";
import { journalPosts } from "@/lib/data";
import { events, eventHref } from "@/lib/events";
import {
  getReleaseBackgroundImage,
  getReleaseExcerpt,
} from "@/lib/releases";
import {
  SAMPLE_PACK_ARTWORK,
  samplePackHref,
} from "@/lib/sample-pack";
import { GlitchOverlay } from "@/components/GlitchOverlay";
import { HomeFeedItem } from "./HomeFeedItem";

const heroEase = [0.22, 1, 0.36, 1] as const;

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: heroEase },
  },
};

function getEventExcerpt(about?: string): string {
  if (!about?.trim()) return "Live date from Source Control.";
  const first = about.trim().split(/\n\n/)[0] ?? "";
  const sentence = first.match(/^[\s\S]*?[.!?]/)?.[0] ?? first;
  return sentence.trim();
}

export function HomepageHero() {
  const note =
    journalPosts.find((post) => post.slug === "warehouse-culture") ??
    journalPosts[0];
  const release = featuredRelease;
  const event = events[0];

  return (
    <>
      <section className="home-hero" aria-label="Hero">
        <div className="home-hero__media" aria-hidden="true">
          <motion.div
            className="home-hero__image"
            initial={{ scale: 1.04, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.4, ease: heroEase }}
          >
            <Image
              src="/images/website-fx/hero-tower.webp"
              alt=""
              width={1024}
              height={768}
              priority
              className="home-hero__photo"
              sizes="(max-width: 900px) 100vw, 56rem"
            />
          </motion.div>
          <div className="home-hero__veil" />
          <GlitchOverlay className="glitch-overlay--hero" />
        </div>

        <div className="home-hero__inner">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.14, delayChildren: 0.15 },
              },
            }}
          >
            <motion.h1
              className="home-hero__title"
              variants={{
                hidden: { opacity: 0, y: 28 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.9, ease: heroEase },
                },
              }}
            >
              <span className="block">SOURCE</span>
              <span className="block">CONTROL</span>
            </motion.h1>

            <motion.p className="home-hero__tagline" variants={itemVariants}>
              continuous evolution / Underground Electronic Music / UK
            </motion.p>
          </motion.div>
        </div>
      </section>

      <section className="home-feed" aria-label="Latest">
        <div className="home-feed__list">
          {note ? (
            <HomeFeedItem
              href={`/journal/${note.slug}`}
              image={note.cover?.url ?? "/images/artists/mono code dj.webp"}
              imageAlt={note.cover?.alt ?? note.title}
              tag="FIELD NOTES"
              title={note.title}
              excerpt={note.excerpt}
              priority
            />
          ) : null}

          {release ? (
            <HomeFeedItem
              href={release.href}
              image={getReleaseBackgroundImage(release.catalog, release.image)}
              imageAlt={release.alt}
              tag="RELEASE"
              title={release.title}
              excerpt={getReleaseExcerpt(release)}
            />
          ) : null}

          {event ? (
            <HomeFeedItem
              href={eventHref(event.slug)}
              image={event.artwork}
              imageAlt={event.alt}
              tag="EVENT"
              title={event.title}
              excerpt={getEventExcerpt(event.about)}
            />
          ) : null}

          <HomeFeedItem
            href={samplePackHref}
            image={SAMPLE_PACK_ARTWORK}
            imageAlt="Source Control Sample Pack Vol. 1 artwork"
            tag="FREE"
            title="Unlock the free Source Control sample pack"
            excerpt=""
          />
        </div>
      </section>
    </>
  );
}
