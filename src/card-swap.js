/**
 * CardSwap — Adapted from CardSwapShowcase (GSAP perspective card stack)
 * into zero-build Vanilla ES Modules for CanteenSplit.
 *
 * Uses GSAP 3.12.5 when available with an automatic CSS/WAAPI fallback
 * so the animation runs smoothly online or offline.
 */

const makeSlot = (i, distX, distY, total) => ({
  x: i * distX,
  y: -i * distY,
  z: -i * distX * 1.5,
  zIndex: total - i,
});

export function createCardSwap(rootEl, options = {}) {
  if (!rootEl) return { destroy() {}, replay() {}, next() {} };

  const config = {
    width: options.width ?? 420,
    height: options.height ?? 310,
    cardDistance: options.cardDistance ?? 44,
    verticalDistance: options.verticalDistance ?? 38,
    delay: options.delay ?? 4200,
    pauseOnHover: options.pauseOnHover ?? true,
    skewAmount: options.skewAmount ?? 5,
    easing: options.easing ?? "elastic",
    onCardClick: typeof options.onCardClick === "function" ? options.onCardClick : null,
  };

  const animCfg =
    config.easing === "elastic"
      ? {
          ease: "elastic.out(0.6,0.9)",
          durDrop: 1.8,
          durMove: 1.8,
          durReturn: 1.8,
          promoteOverlap: 0.9,
          returnDelay: 0.05,
        }
      : {
          ease: "power1.inOut",
          durDrop: 0.8,
          durMove: 0.8,
          durReturn: 0.8,
          promoteOverlap: 0.45,
          returnDelay: 0.2,
        };

  const stageEl = rootEl.querySelector(".card-swap-stage");
  const cards = Array.from(rootEl.querySelectorAll(".swap-card"));
  if (!stageEl || cards.length === 0) {
    return { destroy() {}, replay() {}, next() {} };
  }

  let order = cards.map((_, i) => i);
  let intervalId = 0;
  let activeTl = null;
  let gsapLib = null;
  let destroyed = false;
  let isPaused = false;

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const setCardTransformFallback = (el, slot) => {
    el.style.zIndex = String(slot.zIndex);
    el.style.transform = `translate3d(-50%, -50%, 0) translate3d(${slot.x}px, ${slot.y}px, ${slot.z}px) skewY(${config.skewAmount}deg)`;
  };

  const placeAllNow = () => {
    const total = cards.length;
    order.forEach((cardIdx, slotIdx) => {
      const el = cards[cardIdx];
      const slot = makeSlot(slotIdx, config.cardDistance, config.verticalDistance, total);
      if (gsapLib) {
        gsapLib.set(el, {
          x: slot.x,
          y: slot.y,
          z: slot.z,
          xPercent: -50,
          yPercent: -50,
          skewY: config.skewAmount,
          transformOrigin: "center center",
          zIndex: slot.zIndex,
          force3D: true,
        });
      } else {
        setCardTransformFallback(el, slot);
      }
    });
  };

  const swapOnce = () => {
    if (destroyed || order.length < 2) return;
    const [front, ...rest] = order;
    const elFront = cards[front];
    if (!elFront) return;

    if (prefersReduced) {
      order = [...rest, front];
      placeAllNow();
      return;
    }

    if (gsapLib) {
      const tl = gsapLib.timeline();
      activeTl = tl;

      tl.to(elFront, {
        y: "+=420",
        duration: animCfg.durDrop,
        ease: animCfg.ease,
      });

      tl.addLabel("promote", `-=${animCfg.durDrop * animCfg.promoteOverlap}`);
      rest.forEach((idx, i) => {
        const el = cards[idx];
        if (!el) return;
        const slot = makeSlot(i, config.cardDistance, config.verticalDistance, cards.length);
        tl.set(el, { zIndex: slot.zIndex }, "promote");
        tl.to(
          el,
          {
            x: slot.x,
            y: slot.y,
            z: slot.z,
            duration: animCfg.durMove,
            ease: animCfg.ease,
          },
          `promote+=${i * 0.14}`
        );
      });

      const backSlot = makeSlot(
        cards.length - 1,
        config.cardDistance,
        config.verticalDistance,
        cards.length
      );
      tl.addLabel("return", `promote+=${animCfg.durMove * animCfg.returnDelay}`);
      tl.call(
        () => {
          gsapLib.set(elFront, { zIndex: backSlot.zIndex });
        },
        undefined,
        "return"
      );
      tl.to(
        elFront,
        {
          x: backSlot.x,
          y: backSlot.y,
          z: backSlot.z,
          duration: animCfg.durReturn,
          ease: animCfg.ease,
        },
        "return"
      );
      tl.call(() => {
        order = [...rest, front];
      });
    } else {
      // Smooth CSS transition fallback when GSAP CDN is unreachable
      order = [...rest, front];
      placeAllNow();
    }
  };

  const startCycle = () => {
    window.clearInterval(intervalId);
    if (!prefersReduced) {
      intervalId = window.setInterval(() => {
        if (!isPaused) swapOnce();
      }, config.delay);
    }
  };

  const handleMouseEnter = () => {
    isPaused = true;
    activeTl?.pause();
  };

  const handleMouseLeave = () => {
    isPaused = false;
    activeTl?.play();
  };

  const clickHandlers = cards.map((cardEl, idx) => {
    const handler = () => {
      config.onCardClick?.(idx);
      swapOnce();
      startCycle();
    };
    cardEl.addEventListener("click", handler);
    return { cardEl, handler };
  });

  if (config.pauseOnHover) {
    rootEl.addEventListener("mouseenter", handleMouseEnter);
    rootEl.addEventListener("mouseleave", handleMouseLeave);
  }

  // Place immediately so first paint has zero layout jump, then upgrade with GSAP
  placeAllNow();

  import("https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm")
    .then((mod) => {
      if (destroyed) return;
      gsapLib = mod?.default || mod?.gsap || null;
      if (gsapLib) {
        placeAllNow();
      }
      startCycle();
    })
    .catch(() => {
      if (!destroyed) {
        startCycle();
      }
    });

  return {
    next() {
      swapOnce();
      startCycle();
    },
    replay() {
      activeTl?.kill();
      order = cards.map((_, i) => i);
      placeAllNow();
      window.setTimeout(() => {
        swapOnce();
        startCycle();
      }, 180);
    },
    destroy() {
      destroyed = true;
      activeTl?.kill();
      window.clearInterval(intervalId);
      rootEl.removeEventListener("mouseenter", handleMouseEnter);
      rootEl.removeEventListener("mouseleave", handleMouseLeave);
      clickHandlers.forEach(({ cardEl, handler }) => {
        cardEl.removeEventListener("click", handler);
      });
    },
  };
}
