import React, { useEffect, useRef } from "react";

/**
 * Dot-free cursor-reactive ambient optical light field.
 * Renders two velvety large-radius radial gradients over deep graphite (#0E1014)
 * with spring-damped pointer tracking. Zero floating particle dots, zero lines, zero inline styles.
 */
export function XenonFieldCanvas({ active }: { active?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(Boolean(active));
  activeRef.current = Boolean(active);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let raf = 0;

    const target = { x: width * 0.68, y: height * 0.22 };
    const current = { x: width * 0.68, y: height * 0.22 };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      if (animate) {
        current.x += (target.x - current.x) * 0.045;
        current.y += (target.y - current.y) * 0.045;
      }

      const intensity = activeRef.current ? 0.095 : 0.06;

      // Primary optical spotlight tracking pointer smoothly
      const primary = ctx.createRadialGradient(
        current.x,
        current.y,
        0,
        current.x,
        current.y,
        460,
      );
      primary.addColorStop(0, `rgba(90, 194, 255, ${intensity})`);
      primary.addColorStop(0.55, `rgba(90, 194, 255, ${(intensity * 0.28).toFixed(4)})`);
      primary.addColorStop(1, "rgba(14, 16, 20, 0)");
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, width, height);

      // Subtle warm-alabaster counter-light for spatial depth
      const secondary = ctx.createRadialGradient(
        width * 0.16,
        height * 0.18,
        0,
        width * 0.16,
        height * 0.18,
        420,
      );
      secondary.addColorStop(0, "rgba(244, 246, 250, 0.032)");
      secondary.addColorStop(1, "rgba(14, 16, 20, 0)");
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, width, height);

      if (animate && !document.hidden) {
        raf = window.requestAnimationFrame(() => draw(true));
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
    };

    const onVisibility = () => {
      window.cancelAnimationFrame(raf);
      if (!document.hidden && !reduceQuery.matches) {
        raf = window.requestAnimationFrame(() => draw(true));
      }
    };

    resize();
    if (reduceQuery.matches) {
      draw(false);
    } else {
      raf = window.requestAnimationFrame(() => draw(true));
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="xe-bg-canvas" aria-hidden="true" />;
}
