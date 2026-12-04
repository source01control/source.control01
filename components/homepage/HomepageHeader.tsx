"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { homepageNav } from "@/lib/homepage";
import { useHeaderScroll } from "@/lib/use-header-scroll";
import { SiteLogo } from "@/components/SiteLogo";
import { BasketLink } from "@/components/cart/BasketLink";
import { cn } from "@/lib/utils";

export function HomepageHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const scrolled = useHeaderScroll();

  return (
    <>
      <header
        className={cn(
          "site-header-bar fixed top-0 left-0 right-0 z-[150] transition-all duration-500",
          scrolled && !menuOpen && "site-header-bar--transparent"
        )}
      >
        <div className="flex w-full items-center justify-between px-4 sm:px-6 lg:px-8 xl:px-10 h-20 sm:h-24">
          <SiteLogo />

          <div className="flex items-center gap-4 sm:gap-6">
            <BasketLink />
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="group flex items-center gap-3 sm:gap-4 py-2"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              <span className="font-[family-name:var(--font-mono)] text-[13px] sm:text-[15px] tracking-[0.32em] uppercase text-white/80 transition-colors duration-300 group-hover:text-white">
                MENU
              </span>
              <span className="flex flex-col gap-2 sm:gap-2.5" aria-hidden="true">
                <span
                  className={cn(
                    "block h-px w-10 sm:w-12 bg-white transition-all duration-300 origin-center",
                    menuOpen && "translate-y-[10px] rotate-45"
                  )}
                />
                <span
                  className={cn(
                    "block h-px w-10 sm:w-12 bg-white/50 transition-all duration-300",
                    menuOpen && "opacity-0"
                  )}
                />
                <span
                  className={cn(
                    "block h-px w-10 sm:w-12 bg-white transition-all duration-300 origin-center",
                    menuOpen && "-translate-y-[10px] -rotate-45"
                  )}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-[140] bg-black"
          >
            <nav
              className="box-border flex h-full w-full max-w-full flex-col justify-center gap-5 overflow-x-hidden overflow-y-auto px-6 sm:px-8 pt-28 pb-12 sm:pt-32"
              aria-label="Primary"
            >
              {homepageNav.map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.05, duration: 0.4 }}
                  className="min-w-0"
                >
                  <Link
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="block max-w-full font-[family-name:var(--font-display)] text-[clamp(2.4rem,8vw,3.75rem)] tracking-[0.06em] uppercase text-white/80 hover:text-white transition-colors"
                  >
                    {item.label.toUpperCase()}
                  </Link>
                </motion.div>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
