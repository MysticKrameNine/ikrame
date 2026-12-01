"use client";

import { useEffect, useRef } from "react";

/**
 * Hover the photo and a luminous dragon made of 0s and 1s follows the mouse inside the picture.
 * Its body weaves through Ikrame: some coils pass behind her (hidden by her silhouette), others in front,
 * anime style, with a glowing head and floating whiskers.
 *
 * Layers, bottom to top: the photo · the "behind" canvas · a cut-out of her (same framing) · the "in front" canvas.
 */
const SEG = 70; // glyphs in the body

export default function PhotoSerpent({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const cutRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current, back = backRef.current, front = frontRef.current, cut = cutRef.current;
    if (!wrap || !back || !front || !cut) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bctx = back.getContext("2d"), fctx = front.getContext("2d");
    if (!bctx || !fctx) return;

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      const img = wrap.querySelector<HTMLImageElement>("img:not(.serpent-cutout)");
      const r = (img ?? wrap).getBoundingClientRect();
      const wr = wrap.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const c of [back, front]) {
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
        c.style.width = W + "px"; c.style.height = H + "px";
        c.style.left = r.left - wr.left + "px"; c.style.top = r.top - wr.top + "px";
      }
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    // the dragon chases the mouse; its body is a chain of glyphs, each one a fixed distance behind the
    // one before (no springs, so it never wobbles), and it weaves in front of / behind her along its length
    const bits = Array.from({ length: SEG }, () => (Math.random() < 0.5 ? "0" : "1"));
    const chain = Array.from({ length: SEG }, () => ({ x: 0, y: 0 }));
    let mx = 0, my = 0, hx = 0, hy = 0, alpha = 0, target = 0, t = 0, raf = 0, last = 0, running = false;
    const placeAt = (x: number, y: number) => {
      hx = x; hy = y;
      chain.forEach((c, i) => { c.x = x - i * 0.5; c.y = y + i * 3; });
    };

    const glyph = (g: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number, k: number, d01: number, a: number) => {
      const hue = 185 + (1 - k) * 120; // cyan at the head → violet → pink at the tail
      g.globalAlpha = a;
      g.font = `600 ${size.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
      g.shadowColor = `hsla(${hue}, 95%, 65%, ${0.5 + 0.5 * d01})`;
      g.shadowBlur = 4 + 10 * k * d01;
      g.fillStyle = `hsl(${hue}, 95%, ${62 + 25 * d01}%)`;
      g.fillText(ch, x, y);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now; t += dt;
      alpha += (target - alpha) * Math.min(1, dt * 4);
      const unit = W / 360; // scale with the photo size
      const gap = unit * 5.2;

      // head glides toward the pointer, circling it lazily when the mouse rests
      const tx = mx + Math.cos(t * 2.4) * unit * 14, ty = my + Math.sin(t * 3.1) * unit * 10;
      hx += (tx - hx) * Math.min(1, dt * 6);
      hy += (ty - hy) * Math.min(1, dt * 6);
      chain[0].x = hx; chain[0].y = hy;
      for (let i = 1; i < SEG; i++) {
        const a0 = chain[i - 1], c = chain[i];
        const dx = c.x - a0.x, dy = c.y - a0.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > gap) { c.x = a0.x + (dx / d) * gap; c.y = a0.y + (dy / d) * gap; }
      }

      bctx.clearRect(0, 0, W, H);
      fctx.clearRect(0, 0, W, H);
      for (const g of [bctx, fctx]) { g.textAlign = "center"; g.textBaseline = "middle"; }
      for (let k = 0; k < 3; k++) { const i = (Math.random() * SEG) | 0; bits[i] = bits[i] === "0" ? "1" : "0"; }

      // depth along the body: it threads through her, part in front, part behind
      const depthAt = (i: number) => Math.sin(i * 0.16 - t * 2.2);
      for (let i = SEG - 1; i >= 0; i--) {
        const c = chain[i];
        const k = 1 - i / SEG;
        const dep = depthAt(i);
        const d01 = (dep + 1) / 2;
        const size = unit * (8 + 10 * Math.pow(k, 0.7)) * (0.75 + 0.45 * d01);
        const a = alpha * Math.min(1, 0.2 + k * 1.2) * (0.55 + 0.45 * d01);
        glyph(dep > 0 ? fctx : bctx, bits[i], c.x, c.y, size, k, d01, a);
      }

      // the head: a glowing diamond with small horns and two anime whiskers
      {
        const p = chain[0], q = chain[2];
        const dep = depthAt(0);
        const g = dep > 0 ? fctx : bctx;
        const d01 = (dep + 1) / 2;
        const s = unit * (1.05 + 0.45 * d01);
        const ang = Math.atan2(p.y - q.y, p.x - q.x);
        g.save();
        g.globalAlpha = alpha * (0.6 + 0.4 * d01);
        g.translate(p.x, p.y); g.rotate(ang); g.scale(s, s);
        g.shadowColor = "rgba(165,243,252,1)"; g.shadowBlur = 18;
        g.fillStyle = "#ecfeff";
        g.beginPath(); g.moveTo(12, 0); g.lineTo(0, -6.5); g.lineTo(-7, 0); g.lineTo(0, 6.5); g.closePath(); g.fill();
        g.shadowBlur = 8;
        g.strokeStyle = "rgba(165,243,252,0.9)";
        g.lineWidth = 1.2;
        for (const side of [-1, 1]) {
          g.beginPath(); g.moveTo(-2, side * 5); g.quadraticCurveTo(-6, side * 11, -12, side * 12); g.stroke();
          g.beginPath();
          g.moveTo(5, side * 3.5);
          g.quadraticCurveTo(-12, side * (14 + Math.sin(t * 6 + side) * 4), -32, side * (7 + Math.sin(t * 4 + side) * 5));
          g.stroke();
        }
        g.shadowBlur = 0;
        g.fillStyle = "#0b1020";
        g.beginPath(); g.arc(3, -1.8, 1.4, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      bctx.globalAlpha = fctx.globalAlpha = 1;
      bctx.shadowBlur = fctx.shadowBlur = 0;

      if (target === 0 && alpha < 0.01) {
        running = false;
        bctx.clearRect(0, 0, W, H); fctx.clearRect(0, 0, W, H);
        wrap.classList.remove("is-coiling");
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const local = (e: PointerEvent) => {
      const r = back.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top;
    };
    const start = (e: PointerEvent) => {
      target = 1;
      wrap.classList.add("is-coiling");
      if (!running) {
        running = true;
        resize();
        local(e);
        if (alpha < 0.05) placeAt(mx, my + H * 0.15);
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const stop = () => { target = 0; };
    const onEnter = (e: PointerEvent) => { if (e.pointerType === "mouse") start(e); };
    const onMove = (e: PointerEvent) => { local(e); };
    const onLeave = (e: PointerEvent) => { if (e.pointerType === "mouse") stop(); };
    // touch: it follows your finger while you touch the photo, then fades
    const onDown = (e: PointerEvent) => { if (e.pointerType !== "mouse") { start(e); local(e); } };
    const onUp = (e: PointerEvent) => { if (e.pointerType !== "mouse") window.setTimeout(stop, 1200); };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    wrap.addEventListener("pointerenter", onEnter);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointerup", onUp);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      wrap.removeEventListener("pointerenter", onEnter);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div className="serpent-wrap" ref={wrapRef}>
      {children}
      <canvas ref={backRef} className="serpent-canvas" aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={cutRef} className="serpent-cutout" src="/me/paris-night-cutout.webp" alt="" aria-hidden="true" loading="lazy" />
      <canvas ref={frontRef} className="serpent-canvas serpent-front" aria-hidden="true" />
    </div>
  );
}
