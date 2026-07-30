(() => {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------
     Image fallback: swap broken section/trophy photos for the
     branded placeholder until the real files are dropped in.
     --------------------------------------------------------- */
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img.tagName === "IMG" && img.dataset.fallback && img.src.indexOf(img.dataset.fallback) === -1) {
        img.src = img.dataset.fallback;
        img.classList.add("is-placeholder");
      }
    },
    true
  );

  /* ---------------------------------------------------------
     Header scroll state
     --------------------------------------------------------- */
  const header = document.querySelector("[data-header]");
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 40);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------------------------------------------------------
     Mobile menu
     --------------------------------------------------------- */
  const menuToggle = document.querySelector("[data-menu-toggle]");
  const mobileMenu = document.querySelector("[data-mobile-menu]");

  function closeMenu() {
    if (!mobileMenu) return;
    mobileMenu.classList.remove("is-open");
    mobileMenu.setAttribute("aria-hidden", "true");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Abrir menu");
    document.body.style.overflow = "";
  }

  function openMenu() {
    if (!mobileMenu) return;
    mobileMenu.classList.add("is-open");
    mobileMenu.setAttribute("aria-hidden", "false");
    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Fechar menu");
    document.body.style.overflow = "hidden";
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mobileMenu.classList.contains("is-open");
      isOpen ? closeMenu() : openMenu();
    });

    mobileMenu.querySelectorAll("[data-menu-link]").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* ---------------------------------------------------------
     Hero video: nudge playback on mobile, pause when hidden
     --------------------------------------------------------- */
  const heroVideo = document.querySelector("[data-hero-video]");
  if (heroVideo) {
    const tryPlay = () => heroVideo.play().catch(() => {});
    tryPlay();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) heroVideo.pause();
      else tryPlay();
    });
  }

  /* ---------------------------------------------------------
     Card videos: real lazy-load (no download until near
     viewport) + auto play/pause so off-screen cards never
     burn battery or bandwidth.
     --------------------------------------------------------- */
  const lazyVideos = document.querySelectorAll("[data-lazy-video]");
  if (lazyVideos.length && "IntersectionObserver" in window) {
    const videoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;
          if (entry.isIntersecting) {
            if (!video.src && video.dataset.src) {
              video.src = video.dataset.src;
              video.load();
            }
            if (!prefersReduced) video.play().catch(() => {});
          } else if (!video.paused) {
            video.pause();
          }
        });
      },
      { rootMargin: "200px 0px", threshold: 0.15 }
    );

    lazyVideos.forEach((video) => videoObserver.observe(video));
  }

  /* ---------------------------------------------------------
     Smooth scroll (Lenis) + GSAP ScrollTrigger reveals
     --------------------------------------------------------- */
  let lenis = null;

  if (!prefersReduced && window.Lenis) {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  // Internal anchor links use Lenis (if active) for a consistent scroll feel.
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { offset: -60 });
      } else {
        target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
      }
    });
  });

  if (typeof gsap === "undefined") return;

  gsap.registerPlugin(ScrollTrigger);
  if (lenis) lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);

  if (prefersReduced) return;

  /* Hero: staggered load-in (label -> heading -> body -> cue) */
  const heroEls = gsap.utils.toArray(".hero [data-reveal]");
  if (heroEls.length) {
    gsap.set(heroEls, { opacity: 0, y: 34 });
    gsap.to(heroEls, {
      opacity: 1,
      y: 0,
      duration: 1.1,
      ease: "power3.out",
      stagger: 0.14,
      delay: 0.35,
    });
  }

  /* Everything else: scroll-triggered reveals, varied by data-reveal-type.
     slide-left/right push elements sideways *the instant the page loads*,
     even for items still below the fold — on narrow viewports that extra
     width makes the whole page horizontally pannable (and can drag a
     fixed element, like the WhatsApp button, along with it). Keep the
     slide distance small enough to always fit inside the viewport gutter. */
  const slideDistance = Math.min(70, Math.max(16, window.innerWidth * 0.06));
  const REVEAL_FROM = {
    "fade-up": { y: 50, opacity: 0 },
    "slide-left": { x: -slideDistance, opacity: 0 },
    "slide-right": { x: slideDistance, opacity: 0 },
    "scale-up": { scale: 0.9, opacity: 0 },
  };

  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    if (el.closest(".hero")) return; // hero handled by the load-in timeline above

    const type = el.dataset.revealType || "fade-up";
    const from = REVEAL_FROM[type] || REVEAL_FROM["fade-up"];

    gsap.fromTo(
      el,
      from,
      {
        y: 0,
        x: 0,
        scale: 1,
        opacity: 1,
        duration: type === "scale-up" ? 1.0 : 0.9,
        ease: type === "scale-up" ? "power2.out" : "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          toggleActions: "play none none none",
        },
      }
    );
  });

  /* "Camera pulling back" reveal: image/video starts zoomed in and
     settles to its full, uncropped frame. Used where a static cover
     crop would otherwise cut off text (e.g. the macro calculator
     banner). clearProps hands transform back to CSS afterwards so
     the normal hover zoom keeps working. */
  gsap.utils.toArray("[data-zoom-reveal]").forEach((media) => {
    gsap.fromTo(
      media,
      { scale: 1.45 },
      {
        scale: 1,
        duration: 1.8,
        ease: "power3.out",
        onComplete: () => gsap.set(media, { clearProps: "transform" }),
        scrollTrigger: {
          trigger: media.closest(".card") || media,
          start: "top 88%",
          toggleActions: "play none none none",
        },
      }
    );
  });
})();
