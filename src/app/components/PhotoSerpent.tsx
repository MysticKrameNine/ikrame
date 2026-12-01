"use client";

import { useEffect, useRef } from "react";

/**
 * Hover the photo and a luminous dragon made of 0s and 1s uncoils around it:
 * an anime-style serpent with a glowing head and whiskers, its body of flickering bits,
 * shedding a few digits as it glides along the frame. It slips away when the pointer leaves.
 */
const M = 34; // how far around the photo the serpent can roam
const SEG = 64; // body length in glyphs
const GAP = 9; // px between glyphs along the path

export default function PhotoSerpent({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0, H = 0, pw = 0, ph = 0, dpr = 1, per = 0;
    const resize = () => {
      pw = wrap.clientWidth; ph = wrap.clientHeight;
      W = pw + M * 2; H = ph + M * 2;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = 26, ow = pw + 20, oh = ph + 20;
      per = 2 * (ow + oh) - 8 * r + 2 * Math.PI * r;
    };

    // a point on a rounded rectangle just outside the photo, plus its outward normal
    const along = (d: number) => {
      const r = 26, x0 = M - 10, y0 = M - 10, ow = pw + 20, oh = ph + 20;
      const sides = [ow - 2 * r, oh - 2 * r, ow - 2 * r, oh - 2 * r];
      const arc = (Math.PI * r) / 2;
      let s = ((d % per) + per) % per;
      const corners = [
        [x0 + ow - r, y0 + r, -Math.PI / 2], [x0 + ow - r, y0 + oh - r, 0],
        [x0 + r, y0 + oh - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI],
      ];
      const starts = [[x0 + r, y0, 1, 0], [x0 + ow, y0 + r, 0, 1], [x0 + ow - r, y0 + oh, -1, 0], [x0, y0 + oh - r, 0, -1]];
      for (let i = 0; i < 4; i++) {
        if (s <= sides[i]) {
          const [sx, sy, dx, dy] = starts[i];
          return { x: sx + dx * s, y: sy + dy * s, nx: dy, ny: -dx };
        }
        s -= sides[i];
        if (s <= arc) {
          const [cx, cy, a0] = corners[i];
          const a = a0 + s / r;
          return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) };
        }
        s -= arc;
      }
      return { x: x0 + r, y: y0, nx: 0, ny: -1 };
    };

    const bits = Array.from({ length: SEG }, () => (Math.random() < 0.5 ? "0" : "1"));
    const shed: { x: number; y: number; vx: number; vy: number; life: number; ch: string }[] = [];
    let head = Math.random() * 1000, len = 0, target = 0, t = 0, raf = 0, last = 0, running = false;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now; t += dt;
      len += (target - len) * Math.min(1, dt * 3.2);
      head += dt * 120;
      ctx.clearRect(0, 0, W, H);
      const n = Math.round(SEG * len);

      // flicker a few bits each frame
      for (let k = 0; k < 3; k++) { const i = (Math.random() * SEG) | 0; bits[i] = bits[i] === "0" ? "1" : "0"; }

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      // body: tail first so the head ends up on top
      for (let i = n - 1; i >= 0; i--) {
        const d = head - i * GAP;
        const p = along(d);
        const sway = Math.sin(d * 0.045 - t * 5) * (6 + 4 * (i / SEG));
        const x = p.x + p.nx * sway, y = p.y + p.ny * sway;
        const k = 1 - i / SEG; // 1 at the head, 0 at the tail
        const size = 7 + 9 * Math.pow(k, 0.7);
        // cyan → violet → pink along the body
        const hue = 185 + (1 - k) * 140;
        ctx.font = `600 ${size.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.globalAlpha = Math.min(1, 0.15 + k * 1.1) * Math.min(1, len * 1.4);
        ctx.shadowColor = `hsla(${hue}, 95%, 65%, 0.9)`;
        ctx.shadowBlur = 10 * k + 2;
        ctx.fillStyle = `hsl(${hue}, 95%, ${70 + 15 * k}%)`;
        ctx.fillText(bits[i], x, y);
        if (i > 4 && Math.random() < 0.004 * len) shed.push({ x, y, vx: p.nx * 18, vy: p.ny * 18 - 6, life: 1, ch: bits[i] });
      }

      // head: a glowing diamond with two anime whiskers trailing back
      if (n > 2) {
        const p = along(head), q = along(head - 14);
        const sway = Math.sin(head * 0.045 - t * 5) * 6;
        const hx = p.x + p.nx * sway, hy = p.y + p.ny * sway;
        const ang = Math.atan2(p.y - q.y, p.x - q.x);
        ctx.globalAlpha = Math.min(1, len * 1.4);
        ctx.shadowColor = "rgba(165,243,252,1)";
        ctx.shadowBlur = 18;
        ctx.save();
        ctx.translate(hx, hy); ctx.rotate(ang);
        ctx.fillStyle = "#ecfeff";
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(0, -6); ctx.lineTo(-6, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 8;
        ctx.strokeStyle = "rgba(165,243,252,0.85)";
        ctx.lineWidth = 1.1;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(2, side * 4);
          ctx.quadraticCurveTo(-14, side * (12 + Math.sin(t * 6 + side) * 4), -30, side * (6 + Math.sin(t * 4 + side) * 5));
          ctx.stroke();
        }
        // one bright eye
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#0b1020";
        ctx.beginPath(); ctx.arc(2.5, -1.6, 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // shed digits drift outward and fade
      ctx.shadowBlur = 0;
      for (let i = shed.length - 1; i >= 0; i--) {
        const s = shed[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 14 * dt; s.life -= dt * 0.9;
        if (s.life <= 0) { shed.splice(i, 1); continue; }
        ctx.globalAlpha = s.life * 0.8;
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillStyle = "#a5f3fc";
        ctx.fillText(s.ch, s.x, s.y);
      }
      ctx.globalAlpha = 1;

      if (target === 0 && len < 0.01 && shed.length === 0) {
        running = false;
        ctx.clearRect(0, 0, W, H);
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      target = 1;
      if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    const stop = () => { target = 0; };
    const onEnter = (e: PointerEvent) => { if (e.pointerType === "mouse") start(); };
    const onLeave = (e: PointerEvent) => { if (e.pointerType === "mouse") stop(); };
    // on touch screens, a tap wakes it up for a few seconds
    let tapTimer = 0;
    const onTap = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      start();
      window.clearTimeout(tapTimer);
      tapTimer = window.setTimeout(stop, 4500);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    wrap.addEventListener("pointerenter", onEnter);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onTap);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(tapTimer);
      ro.disconnect();
      wrap.removeEventListener("pointerenter", onEnter);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onTap);
    };
  }, []);

  return (
    <div className="serpent-wrap" ref={wrapRef}>
      {children}
      <canvas ref={canvasRef} className="serpent-canvas" aria-hidden="true" />
    </div>
  );
}
