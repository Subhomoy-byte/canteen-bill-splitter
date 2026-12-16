/**
 * CanteenSplit Generated-Light Landing Runtime
 * - Intro stage sequencing & per-glyph hero headline reveal (42ms stagger)
 * - WebGL fragment shader painting 3 additive sine ribbons + Canvas-2D fallback
 * - 4 independent per-tile 2D canvas loops
 * - 72-bar spectrum / share-band field gated by IntersectionObserver
 * - Scroll reveal IntersectionObserver with prefers-reduced-motion compliance
 */

const prefersReduced =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function isLightTheme() {
  return document.documentElement.getAttribute("data-theme") === "light";
}

function splitHeadlineIntoGlyphs(el) {
  if (!el) return;
  const text = el.textContent.trim();
  el.textContent = "";
  Array.from(text).forEach((ch, idx) => {
    const span = document.createElement("span");
    span.className = ch === " " ? "glyph glyph-space" : "glyph";
    span.textContent = ch === " " ? "\u00A0" : ch;
    span.style.transitionDelay = `${idx * 42}ms`;
    el.appendChild(span);
  });
}

function initIntroAndHeadline() {
  const introStage = document.getElementById("intro-stage");
  const introWord = document.getElementById("intro-word");
  const headline = document.getElementById("hero-headline");

  splitHeadlineIntoGlyphs(headline);

  if (prefersReduced) {
    if (introStage) introStage.style.display = "none";
    headline?.classList.add("is-revealed");
    return;
  }

  window.setTimeout(() => {
    introWord?.classList.add("is-in");
  }, 220);

  window.setTimeout(() => {
    introWord?.classList.remove("is-in");
    introWord?.classList.add("is-out");
  }, 1500);

  window.setTimeout(() => {
    introStage?.classList.add("is-fading");
    headline?.classList.add("is-revealed");
  }, 2050);

  window.setTimeout(() => {
    introStage?.classList.add("is-hidden");
  }, 2620);
}

function initHeroShader() {
  const canvas = document.getElementById("hero-shader");
  if (!canvas) return;

  const gl =
    canvas.getContext("webgl", { alpha: true, antialias: true }) ||
    canvas.getContext("experimental-webgl", { alpha: true, antialias: true });

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h, dpr };
  };

  if (gl) {
    const vsSource = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform float u_light;

      float ribbon(vec2 uv, float phase, float f1, float f2, float amp, float thickness) {
        float y = 0.46
          + sin(uv.x * f1 + u_time * 0.65 + phase) * amp
          + sin(uv.x * f2 - u_time * 0.42 + phase * 1.7) * (amp * 0.52);
        float d = abs(uv.y - y);
        return smoothstep(thickness, 0.0, d);
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res;
        float r1 = ribbon(uv, 0.0, 4.2, 7.6, 0.095, 0.14);
        float r2 = ribbon(uv, 2.1, 3.6, 6.9, 0.105, 0.13);
        float r3 = ribbon(uv, 4.3, 4.8, 8.4, 0.085, 0.12);

        vec3 indigo = vec3(0.388, 0.400, 0.945) * r1 * 0.92;
        vec3 violet = vec3(0.545, 0.361, 0.965) * r2 * 0.78;
        vec3 cyan   = vec3(0.133, 0.827, 0.933) * r3 * 0.62;

        float distCenter = length((uv - vec2(0.5, 0.46)) * vec2(1.0, 1.5));
        float softGlow = smoothstep(0.75, 0.0, distCenter) * 0.22;

        vec3 darkColor = indigo + violet + cyan + vec3(0.32, 0.34, 0.86) * softGlow;
        vec3 lightColor = mix(
          vec3(0.31, 0.27, 0.90) * r1 + vec3(0.49, 0.23, 0.93) * r2 + vec3(0.05, 0.58, 0.72) * r3,
          vec3(0.38, 0.35, 0.92),
          softGlow * 0.4
        );

        vec3 color = mix(darkColor, lightColor, u_light);
        float alphaSum = clamp(r1 * 0.85 + r2 * 0.75 + r3 * 0.65 + softGlow, 0.0, 1.0);
        float alpha = mix(alphaSum, alphaSum * 0.46, u_light);
        gl_FragColor = vec4(color, alpha);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);

    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const uRes = gl.getUniformLocation(prog, "u_res");
      const uTime = gl.getUniformLocation(prog, "u_time");
      const uLight = gl.getUniformLocation(prog, "u_light");

      const drawGL = (now) => {
        const { w, h } = resizeCanvas();
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, w, h);
        gl.uniform1f(uTime, prefersReduced ? 1.2 : now * 0.001);
        gl.uniform1f(uLight, isLightTheme() ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!prefersReduced) {
          window.requestAnimationFrame(drawGL);
        }
      };

      window.addEventListener("resize", () => resizeCanvas());
      window.addEventListener("canteen:themechange", () => {
        if (prefersReduced) drawGL(1200);
      });
      window.requestAnimationFrame(drawGL);
      return;
    }
  }

  // Canvas-2D Fallback
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const ribbons = [
    { phase: 0.0, f1: 4.2, f2: 7.6, amp: 0.095, color: "rgba(99, 102, 241, 0.72)" },
    { phase: 2.1, f1: 3.6, f2: 6.9, amp: 0.105, color: "rgba(139, 92, 246, 0.62)" },
    { phase: 4.3, f1: 4.8, f2: 8.4, amp: 0.085, color: "rgba(34, 211, 238, 0.52)" },
  ];

  const draw2D = (now) => {
    const { w, h, dpr } = resizeCanvas();
    const t = prefersReduced ? 1.2 : now * 0.001;
    const light = isLightTheme();
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = light ? "source-over" : "lighter";
    ctx.lineCap = "round";

    for (const r of ribbons) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += Math.max(4, Math.floor(w / 90))) {
        const u = x / w;
        const yNorm =
          0.54 -
          (Math.sin(u * r.f1 + t * 0.65 + r.phase) * r.amp +
            Math.sin(u * r.f2 - t * 0.42 + r.phase * 1.7) * (r.amp * 0.52));
        const y = yNorm * h;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = light ? r.color.replace(/[\d.]+\)$/, "0.34)") : r.color;
      ctx.lineWidth = 36 * dpr;
      ctx.stroke();
    }
    ctx.restore();
    if (!prefersReduced) {
      window.requestAnimationFrame(draw2D);
    }
  };

  window.addEventListener("canteen:themechange", () => {
    if (prefersReduced) draw2D(1200);
  });
  window.requestAnimationFrame(draw2D);
}

function setupCanvasLoop(canvas, renderFn) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let running = false;
  let rafId = 0;

  const syncSize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h, dpr };
  };

  const frame = (now) => {
    const { w, h, dpr } = syncSize();
    renderFn(ctx, w, h, dpr, prefersReduced ? 1.4 : now * 0.001);
    if (running && !prefersReduced) {
      rafId = window.requestAnimationFrame(frame);
    }
  };

  if (prefersReduced || typeof IntersectionObserver === "undefined") {
    const drawStatic = () => {
      const { w, h, dpr } = syncSize();
      renderFn(ctx, w, h, dpr, 1.4);
    };
    drawStatic();
    window.addEventListener("canteen:themechange", drawStatic);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!running) {
            running = true;
            rafId = window.requestAnimationFrame(frame);
          }
        } else {
          running = false;
          window.cancelAnimationFrame(rafId);
        }
      }
    },
    { threshold: 0.05 }
  );
  observer.observe(canvas);
}

function inkRgba(alpha) {
  return isLightTheme() ? `rgba(10, 10, 10, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
}

function initEngineTiles() {
  // Tile 1: Travelling waveform modulated along x
  setupCanvasLoop(document.getElementById("tile-canvas-1"), (ctx, w, h, dpr, t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    const midY = h * 0.5;
    for (let x = 0; x <= w; x += Math.max(2, Math.floor(w / 120))) {
      const u = x / w;
      const env = Math.sin(u * Math.PI);
      const y = midY + Math.sin(u * 18 - t * 3.1) * (h * 0.34) * env;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = inkRgba(0.78);
    ctx.lineWidth = 1.35 * dpr;
    ctx.stroke();
  });

  // Tile 2: Two-row block grid with out-of-phase alpha oscillation
  setupCanvasLoop(document.getElementById("tile-canvas-2"), (ctx, w, h, dpr, t) => {
    ctx.clearRect(0, 0, w, h);
    const cols = 8;
    const rows = 2;
    const gap = 5 * dpr;
    const bw = (w - gap * (cols - 1)) / cols;
    const bh = (h * 0.62 - gap) / rows;
    const startY = h * 0.19;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const phase = c * 0.65 + r * 1.9;
        const alpha = 0.14 + 0.68 * (0.5 + 0.5 * Math.sin(t * 2.2 + phase));
        ctx.fillStyle = inkRgba(alpha.toFixed(3));
        ctx.fillRect(c * (bw + gap), startY + r * (bh + gap), bw, bh);
      }
    }
  });

  // Tile 3: Four horizontal lines at increasing opacity waving at distinct frequencies
  setupCanvasLoop(document.getElementById("tile-canvas-3"), (ctx, w, h, dpr, t) => {
    ctx.clearRect(0, 0, w, h);
    const lines = [
      { y: 0.22, freq: 5.5, speed: 1.6, alpha: 0.24 },
      { y: 0.41, freq: 7.2, speed: 2.1, alpha: 0.42 },
      { y: 0.60, freq: 9.1, speed: 2.6, alpha: 0.64 },
      { y: 0.79, freq: 11.4, speed: 3.1, alpha: 0.88 },
    ];
    for (const ln of lines) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += Math.max(2, Math.floor(w / 90))) {
        const u = x / w;
        const y = h * ln.y + Math.sin(u * ln.freq - t * ln.speed) * (3.2 * dpr);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = inkRgba(ln.alpha);
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();
    }
  });

  // Tile 4: Ring with sweeping arc + center dot
  setupCanvasLoop(document.getElementById("tile-canvas-4"), (ctx, w, h, dpr, t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = Math.min(w, h) * 0.34;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = inkRgba(0.16);
    ctx.lineWidth = 1.2 * dpr;
    ctx.stroke();

    const start = t * 1.45;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + Math.PI * 0.78);
    ctx.strokeStyle = inkRgba(0.88);
    ctx.lineWidth = 1.6 * dpr;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 2.5 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = inkRgba(0.9);
    ctx.fill();
  });
}

function initSpectrumField() {
  const canvas = document.getElementById("spectrum-canvas");
  const readoutEl = document.getElementById("spectrum-readout");
  const barCount = 72;
  const selStart = Math.floor(barCount * 0.16);
  const selEnd = Math.floor(barCount * 0.44);

  setupCanvasLoop(canvas, (ctx, w, h, dpr, t) => {
    ctx.clearRect(0, 0, w, h);

    const padX = 4 * dpr;
    const padTop = 14 * dpr;
    const padBottom = 10 * dpr;
    const usableW = Math.max(1, w - padX * 2);
    const usableH = Math.max(1, h - padTop - padBottom);
    const step = usableW / barCount;
    const barW = Math.max(2 * dpr, step * 0.58);

    let peakSelected = 0;
    let markerMinY = h;

    for (let i = 0; i < barCount; i++) {
      const u = i / (barCount - 1);
      const envelope = Math.sin(u * Math.PI);
      const osc =
        0.58 +
        0.24 * Math.sin(u * 10.5 + t * 2.1) +
        0.18 * Math.sin(u * 21.0 - t * 1.35);

      const isSelected = i >= selStart && i <= selEnd;
      // Selected band bars lift clear of the envelope so the marker box is visibly full
      const rawNorm = envelope * osc;
      const norm = isSelected ? Math.min(0.98, rawNorm * 1.28 + 0.24) : rawNorm * 0.72;
      const barH = Math.max(4 * dpr, norm * usableH);
      const x = padX + i * step;
      const y = padTop + usableH - barH;

      if (isSelected) {
        peakSelected = Math.max(peakSelected, norm);
        markerMinY = Math.min(markerMinY, y);
        ctx.fillStyle = isLightTheme() ? "#4F46E5" : "#6366F1";
      } else {
        ctx.fillStyle = inkRgba(0.16);
      }

      ctx.fillRect(x, y, barW, barH);
    }

    // Stroked marker rectangle tightly enclosing the selected contiguous run
    const boxX = padX + selStart * step - 4 * dpr;
    const boxW = (selEnd - selStart) * step + barW + 8 * dpr;
    const boxY = Math.max(12 * dpr, markerMinY - 8 * dpr);
    const boxH = padTop + usableH - boxY + 4 * dpr;

    ctx.strokeStyle = inkRgba(0.54);
    ctx.lineWidth = 1 * dpr;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    if (readoutEl) {
      const hzLow = 160 + Math.round(Math.sin(t * 1.1) * 8);
      const hzHigh = 440 + Math.round(Math.cos(t * 0.9) * 12);
      const shareVal = (120 + peakSelected * 45).toFixed(2);
      readoutEl.textContent = `${hzLow} — ${hzHigh} HZ · ₹${shareVal} / SHARE`;
    }
  });
}

function initScrollReveals() {
  const reveals = document.querySelectorAll(".reveal");
  if (prefersReduced || typeof IntersectionObserver === "undefined") {
    reveals.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
  );

  reveals.forEach((el) => observer.observe(el));
}

initIntroAndHeadline();
initHeroShader();
initEngineTiles();
initSpectrumField();
initScrollReveals();
