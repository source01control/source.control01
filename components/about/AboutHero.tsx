"use client";

import { motion } from "framer-motion";
import { aboutBody } from "@/lib/about";
import { GlitchOverlay } from "@/components/GlitchOverlay";
import { AboutHeroVisual } from "./AboutHeroVisual";

const heroEase = [0.22, 1, 0.36, 1] as const;

export function AboutHero() {
  return (
    <>
      <section className="home-hero about-hero" aria-label="About">
        <div className="home-hero__media" aria-hidden="true">
          <motion.div
            className="home-hero__image"
            initial={{ scale: 1.04, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.4, ease: heroEase }}
          >
            <AboutHeroVisual />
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

            <motion.p
              className="home-hero__tagline"
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.7, ease: heroEase },
                },
              }}
            >
              continuous evolution / Underground Electronic Music / UK
            </motion.p>
          </motion.div>
        </div>
      </section>

      <div
        className="about-body about-hero__body w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-12 sm:pt-16 lg:pt-20 pb-20 lg:pb-28"
        aria-label="About content"
      >
        <p className="about-body__text">{aboutBody}</p>
      </div>
    </>
  );
}
