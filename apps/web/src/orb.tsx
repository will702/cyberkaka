import { useEffect, useRef } from "react";

/**
 * Interactive 3D-perspective Optical Plasma Lens & Orbital Fresnel Ring Canvas.
 * Renders volumetric cobalt-cyan Fresnel reflections behind the cryptographic Seal
 * in the Hero stage. Zero inline styles (CSP default-src 'self'), honors reduced motion.
 */
export function XenonHeroOrb() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : { matches: false };
    let raf = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    const start = performance.now();

    const resize = () => {
      const size = Math.max(180, canvas.clientWidth || 320);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number, animate: boolean) => {
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.42;

      if (animate) {
        smoothX += (pointerX - smoothX) * 0.06;
        smoothY += (pointerY - smoothY) * 0.06;
      }

      const t = animate ? (now - start) * 0.001 : 0.8;
      ctx.clearRect(0, 0, w, h);

      // Outer volumetric sapphire-cyan plasma aura
      const aura = ctx.createRadialGradient(
        cx + smoothX * 14,
        cy + smoothY * 14,
        r * 0.15,
        cx,
        cy,
        r * 1.18,
      );
      aura.addColorStop(0, "rgba(56, 189, 248, 0.32)");
      aura.addColorStop(0.42, "rgba(37, 99, 235, 0.18)");
      aura.addColorStop(0.75, "rgba(14, 20, 36, 0.06)");
      aura.addColorStop(1, "rgba(7, 9, 16, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // Core optical glass lens sphere with top-left Fresnel specular catch
      const core = ctx.createRadialGradient(
        cx - r * 0.34 + smoothX * 10,
        cy - r * 0.34 + smoothY * 10,
        r * 0.04,
        cx,
        cy,
        r * 0.92,
      );
      core.addColorStop(0, "rgba(186, 230, 253, 0.24)");
      core.addColorStop(0.32, "rgba(56, 189, 248, 0.14)");
      core.addColorStop(0.72, "rgba(11, 20, 40, 0.55)");
      core.addColorStop(1, "rgba(56, 189, 248, 0.28)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
      ctx.fill();

      // Three tilted orbital Fresnel refraction rings in 3D projection
      const rings = [
        { tilt: 0.34, rot: t * 0.26, rx: r * 1.06, ry: r * 0.38, alpha: 0.42, color: "#38bdf8" },
        { tilt: -0.52, rot: -t * 0.19 + 1.1, rx: r * 0.98, ry: r * 0.32, alpha: 0.28, color: "#bae6fd" },
        { tilt: 0.88, rot: t * 0.14 + 2.2, rx: r * 0.88, ry: r * 0.26, alpha: 0.24, color: "#2563eb" },
      ];

      for (const ring of rings) {
        ctx.save();
        ctx.translate(cx + smoothX * 6, cy + smoothY * 6);
        ctx.rotate(ring.tilt + Math.sin(ring.rot) * 0.08);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = ring.alpha;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (animate && !document.hidden) {
        raf = window.requestAnimationFrame((ts) => draw(ts, true));
      }
    };

    const onPointer = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    };

    const onVis = () => {
      window.cancelAnimationFrame(raf);
      if (!document.hidden && !reduceQuery.matches) {
        raf = window.requestAnimationFrame((ts) => draw(ts, true));
      }
    };

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resize();
            if (reduceQuery.matches) draw(performance.now(), false);
          })
        : undefined;
    ro?.observe(canvas);
    resize();

    if (reduceQuery.matches) {
      draw(performance.now(), false);
    } else {
      raf = window.requestAnimationFrame((ts) => draw(ts, true));
    }

    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} className="xe-orb-canvas" aria-hidden="true" />;
}
