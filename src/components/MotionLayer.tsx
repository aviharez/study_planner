"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Decorative scroll-linked motion layer shared across landing and onboarding pages. */
export default function MotionLayer() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const words = gsap.utils.toArray<HTMLElement>("[data-reveal-word]");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reducedMotion) {
        gsap.set(words, { opacity: 1, y: 0 });
      } else if (words.length) {
        gsap.fromTo(
          words,
          { opacity: 0.18, y: 16 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: {
              trigger: words[0].closest("main") ?? root.current,
              start: "top 78%",
              end: "bottom 28%",
              scrub: true,
            },
          },
        );
      }
      const pin = root.current?.querySelector<HTMLElement>("[data-pin]");
      if (pin && window.matchMedia("(min-width: 900px)").matches) {
        ScrollTrigger.create({
          trigger: root.current,
          pin,
          start: "top top+=80",
          end: "bottom bottom-=80",
        });
      }
    },
    { scope: root },
  );
  return (
    <div
      ref={root}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        data-pin
        className="absolute right-10 top-36 hidden h-28 w-28 rounded-full border border-moss/30 lg:block"
      >
        <span className="absolute inset-4 rounded-full bg-coral/20" />
      </div>
    </div>
  );
}
