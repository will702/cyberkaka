import { useEffect, useState, type RefObject } from "react";

/**
 * Pure IntersectionObserver + data-* scroll choreography hooks.
 * Zero inline CSS mutations, zero window.addEventListener("scroll") handlers.
 */
export function useOpticalReveals(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!nodes.length) return;

    const reduced =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;
    if (reduced || typeof IntersectionObserver === "undefined") {
      for (const el of nodes) el.setAttribute("data-reveal", "visible");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-reveal", "visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    for (const el of nodes) observer.observe(el);
    return () => observer.disconnect();
  }, [rootRef]);
}

export function useActiveChapter(chapterIds: readonly string[], initial: string) {
  const [active, setActive] = useState(initial);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = chapterIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const ch = entry.target.getAttribute("data-chapter");
            if (ch) setActive(ch);
          }
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: 0.01 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [chapterIds]);

  return active;
}

export function usePipelineStage(
  rootRef: RefObject<HTMLElement | null>,
  onStage: (index: number) => void,
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const steps = Array.from(
      root.querySelectorAll<HTMLElement>("[data-pipeline-step]"),
    );
    if (!steps.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-pipeline-step"));
            if (!Number.isNaN(idx)) onStage(idx);
          }
        }
      },
      { rootMargin: "-32% 0px -48% 0px", threshold: 0.05 },
    );

    for (const el of steps) observer.observe(el);
    return () => observer.disconnect();
  }, [rootRef, onStage]);
}
