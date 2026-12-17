"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { pageImageUrl } from "~/lib/megillah-public";

const ZOOM_MIN = 30;
const ZOOM_MAX = 200;
const ZOOM_STEP = 5;
/** Full screen opens at 95% of the fitted page. The normal reader uses CSS size, not this percent. */
const ZOOM_DEFAULT = 95;

function clampZoom(percent: number) {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, percent));
}

function stickyHeaderOffset() {
  let offset = 0;
  for (const node of document.querySelectorAll("header, nav")) {
    const style = window.getComputedStyle(node);
    if (style.position !== "sticky" && style.position !== "fixed") continue;
    const rect = node.getBoundingClientRect();
    if (rect.top <= 1 && rect.bottom > offset) offset = rect.bottom;
  }
  return offset;
}

function waitForImages(root: HTMLElement) {
  const images = [...root.querySelectorAll("img")];
  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }),
    ),
  );
}

/** Put the page image in the vertical middle, or flush under the header when it is taller than the screen. */
async function centerStage(stage: HTMLElement, token: { current: number }, id: number) {
  await waitForImages(stage);
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  if (token.current !== id || document.fullscreenElement) return;
  let rect = stage.getBoundingClientRect();
  if (rect.height < 40) {
    await new Promise((resolve) => window.setTimeout(resolve, 60));
    if (token.current !== id || document.fullscreenElement) return;
    rect = stage.getBoundingClientRect();
  }
  const header = stickyHeaderOffset();
  const available = window.innerHeight - header;
  const top =
    rect.height + 8 >= available
      ? window.scrollY + rect.top - header
      : window.scrollY + rect.top - header - (available - rect.height) / 2;
  window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
}

function viewFor(anchor: number, count: number, single: boolean, spreadScan = false) {
  const page = Math.min(count, Math.max(1, anchor));
  if (count < 1) return [];
  // Phones and narrow windows stay on one page, including page 1 of a desktop spread.
  // Spread-scanned issues (85 and below): each PDF page is already a two-page spread, so show one PDF page.
  if (single || spreadScan || page <= 1) return [page];
  const left = page % 2 === 0 ? page : page - 1;
  return left + 1 <= count ? [left, left + 1] : [left];
}

export default function BookViewer({
  issue,
  pageCount,
  initialPage,
  imagesReady,
  spreadScan = false,
}: {
  issue: number;
  pageCount: number;
  initialPage: number;
  imagesReady: boolean;
  /** True when each PDF page is already a two-page spread: show one PDF page at a time. */
  spreadScan?: boolean;
}) {
  const [page, setPage] = useState(() => Math.min(Math.max(initialPage > 0 ? initialPage : 1, 1), Math.max(pageCount, 1)));
  const [single, setSingle] = useState(true);
  const [nativeFull, setNativeFull] = useState(false);
  const [fallbackFull, setFallbackFull] = useState(false);
  const full = nativeFull || fallbackFull;
  const [jump, setJump] = useState(String(initialPage > 0 ? initialPage : 1));
  const [leaf, setLeaf] = useState<null | { dir: "next" | "prev"; page: number }>(null);
  const [coarse, setCoarse] = useState(false);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [bar, setBar] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pinched = useRef(false);
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const hideBar = useRef<number | null>(null);
  const centerToken = useRef(0);
  const shouldCenter = useRef(false);
  const [landscapePages, setLandscapePages] = useState<Set<number>>(new Set());

  useEffect(() => {
    // A two-page spread only on a wide screen. Phones in landscape stay single-page.
    const media = window.matchMedia("(max-width: 959px)");
    const apply = () => setSingle(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (page <= 1) url.searchParams.delete("page");
    else url.searchParams.set("page", String(page));
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    setJump(String(page));
  }, [page]);

  useEffect(() => {
    const target = Math.min(Math.max(initialPage > 0 ? initialPage : 1, 1), Math.max(pageCount, 1));
    if (new URLSearchParams(window.location.search).has("page")) shouldCenter.current = true;
    setPage((current) => (current === target ? current : target));
  }, [initialPage, issue, pageCount]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("page")) shouldCenter.current = true;
  }, [single]);

  useEffect(() => {
    if (!shouldCenter.current) return;
    shouldCenter.current = false;
    const stage = scrollerRef.current;
    if (!stage) return;
    const id = ++centerToken.current;
    void centerStage(stage, centerToken, id);
  }, [page, single]);

  useEffect(() => {
    const onFull = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const next = active === stageRef.current;
      setNativeFull(next);
      if (next) setFallbackFull(false);
      if (!next) setBar(false);
    };
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("webkitfullscreenchange", onFull as EventListener);
    return () => {
      document.removeEventListener("fullscreenchange", onFull);
      document.removeEventListener("webkitfullscreenchange", onFull as EventListener);
    };
  }, []);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 699px)").matches;
    setZoom(full ? (narrow ? 100 : ZOOM_DEFAULT) : 100);
    if (full) setBar(true);
  }, [full]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const measure = () => setStageSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [full]);

  const shown = viewFor(page, pageCount, single, spreadScan);

  // In a spread-scanned issue the cover and back cover are portrait single pages; the rest are landscape spreads.
  useEffect(() => {
    if (!spreadScan || pageCount < 1) return;
    let cancelled = false;
    const found = new Set<number>();
    let pending = pageCount;
    for (let n = 1; n <= pageCount; n += 1) {
      const img = new Image();
      const done = () => {
        pending -= 1;
        if (pending === 0 && !cancelled) setLandscapePages(new Set(found));
      };
      img.onload = () => {
        if (img.naturalWidth > img.naturalHeight * 1.05) found.add(n);
        done();
      };
      img.onerror = done;
      img.src = pageImageUrl(issue, n);
    }
    return () => {
      cancelled = true;
    };
  }, [spreadScan, issue, pageCount]);

  useEffect(() => {
    if (!fallbackFull) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fallbackFull]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node || !full) return;
    const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const onStart = (event: TouchEvent) => {
      if (event.touches.length < 2) return;
      const first = event.touches[0];
      const second = event.touches[1];
      if (!first || !second) return;
      pinched.current = true;
      pinchStart.current = { dist: distance(first, second), zoom: zoomRef.current };
    };
    const onMove = (event: TouchEvent) => {
      const start = pinchStart.current;
      if (!start || event.touches.length < 2) return;
      const first = event.touches[0];
      const second = event.touches[1];
      if (!first || !second || start.dist <= 0) return;
      event.preventDefault();
      setZoom(clampZoom(Math.round((start.zoom * distance(first, second)) / start.dist)));
    };
    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinchStart.current = null;
      if (event.touches.length === 0) window.setTimeout(() => {
        pinched.current = false;
      }, 0);
    };
    node.addEventListener("touchstart", onStart, { passive: true });
    node.addEventListener("touchmove", onMove, { passive: false });
    node.addEventListener("touchend", onEnd);
    node.addEventListener("touchcancel", onEnd);
    return () => {
      node.removeEventListener("touchstart", onStart);
      node.removeEventListener("touchmove", onMove);
      node.removeEventListener("touchend", onEnd);
      node.removeEventListener("touchcancel", onEnd);
    };
  }, [full]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node || !full || zoom <= 100) return;
    node.scrollLeft = Math.max(0, (node.scrollWidth - node.clientWidth) / 2);
    node.scrollTop = Math.max(0, (node.scrollHeight - node.clientHeight) / 2);
  }, [full, zoom, page, shown.length]);

  const go = useCallback(
    (next: number, dir: "next" | "prev") => {
      if (pageCount < 1) return;
      const target = Math.min(pageCount, Math.max(1, next));
      if (target === page || leaf) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const current = viewFor(page, pageCount, single, spreadScan);
      const turning = dir === "next" ? current[current.length - 1] : current[0];
      if (!reduce && turning) setLeaf({ dir, page: turning });
      setPage(target);
      setBar(true);
      if (hideBar.current) window.clearTimeout(hideBar.current);
      hideBar.current = window.setTimeout(() => setBar(false), 1500);
      window.setTimeout(() => setLeaf(null), reduce ? 0 : 560);
    },
    [leaf, page, pageCount, single, spreadScan],
  );

  const next = useCallback(() => {
    const current = viewFor(page, pageCount, single, spreadScan);
    const last = current[current.length - 1] ?? page;
    go(last + 1, "next");
  }, [go, page, pageCount, single, spreadScan]);

  const prev = useCallback(() => {
    const current = viewFor(page, pageCount, single, spreadScan);
    const first = current[0] ?? page;
    go(single || spreadScan ? first - 1 : first <= 2 ? 1 : first - 2, "prev");
  }, [go, page, pageCount, single, spreadScan]);

  useEffect(() => {
    function onGoto(event: Event) {
      const nextPage = Number((event as CustomEvent<number>).detail);
      if (!Number.isFinite(nextPage)) return;
      const target = Math.min(pageCount, Math.max(1, nextPage));
      if (target === page) {
        const stage = scrollerRef.current;
        if (!stage) return;
        const id = ++centerToken.current;
        void centerStage(stage, centerToken, id);
        return;
      }
      shouldCenter.current = true;
      go(target, target > page ? "next" : "prev");
    }
    window.addEventListener("megillah-goto", onGoto);
    return () => window.removeEventListener("megillah-goto", onGoto);
  }, [go, page, pageCount]);

  const toggleFull = useCallback(() => {
    const node = stageRef.current as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
    if (!node) return;
    const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
    const active = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    if (active === node) {
      const exit = document.exitFullscreen?.bind(document) ?? doc.webkitExitFullscreen?.bind(document);
      void exit?.();
      return;
    }
    if (fallbackFull) {
      setFallbackFull(false);
      return;
    }
    const request = node.requestFullscreen?.bind(node) ?? node.webkitRequestFullscreen?.bind(node);
    if (!request) {
      setFallbackFull(true);
      return;
    }
    void request()?.catch(() => setFallbackFull(true));
  }, [fallbackFull]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        prev();
      } else if (event.key === "Home") {
        go(1, "prev");
      } else if (event.key === "End") {
        go(pageCount, "next");
      } else if (event.key.toLowerCase() === "f") {
        void toggleFull();
      } else if (event.key === "Escape" && fallbackFull) {
        setFallbackFull(false);
      } else if (full && (event.key === "+" || event.key === "=")) {
        event.preventDefault();
        setZoom((value) => clampZoom(value + ZOOM_STEP));
      } else if (full && (event.key === "-" || event.key === "_")) {
        event.preventDefault();
        setZoom((value) => clampZoom(value - ZOOM_STEP));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fallbackFull, full, go, next, prev, pageCount, toggleFull]);

  function showBar() {
    setBar(true);
    if (hideBar.current) window.clearTimeout(hideBar.current);
  }

  function scheduleHideBar() {
    if (hideBar.current) window.clearTimeout(hideBar.current);
    hideBar.current = window.setTimeout(() => setBar(false), 1500);
  }

  const label = shown.length === 2 ? `Pages ${shown[0]}–${shown[1]} of ${pageCount}` : `Page ${shown[0] ?? 1} of ${pageCount}`;

  if (!imagesReady || pageCount < 1) {
    return (
      <div id="reader" className="mt-10 border border-dashed border-border px-6 py-16 text-center text-muted-foreground">
        Page images for this issue are not ready yet. They are created by the ingest script when the PDF is processed.
      </div>
    );
  }

  return (
    <div
      id="reader"
      ref={stageRef}
      className={
        full
          ? `reader-full fixed z-50 overflow-hidden bg-[#141414] text-white ${fallbackFull ? "is-fallback" : "inset-0 h-[100dvh] w-screen"}`
          : "mt-8 md:relative md:left-1/2 md:w-screen md:max-w-[100vw] md:-translate-x-1/2"
      }
      onMouseMove={(event) => {
        if (!full || coarse) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (rect.bottom - event.clientY <= 120) showBar();
      }}
    >
      <div
        ref={scrollerRef}
        data-stage
        className={`megillah-stage mx-auto w-full ${full ? "absolute inset-0 overflow-auto bg-[#141414]" : "relative flex items-center justify-center"}`}
        style={full && zoom > 100 ? { touchAction: "pan-x pan-y" } : undefined}
        onTouchStart={(event) => {
          const t = event.changedTouches[0];
          if (t) touch.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          const t = event.changedTouches[0];
          touch.current = null;
          if (pinched.current || event.touches.length > 0) return;
          if (!start || !t) return;
          const target = event.target as HTMLElement | null;
          if (target?.closest("button, input, form, a")) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (full && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            setBar((open) => !open);
            return;
          }
          // Past fit, the finger is panning the page. At fit or below, a sideways swipe turns it.
          if (zoom > 100) return;
          if (Math.abs(dx) < 40 || Math.abs(dy) > 80) return;
          if (dx < 0) next();
          else prev();
        }}
      >
        {shown.length === 1 && (
          full ? (
            <FitStage zoom={zoom} viewport={stageSize} pages={1} aspect={spreadScan && landscapePages.has(shown[0] ?? 1) ? 1.52 : undefined}>
              <PageFrame issue={issue} page={shown[0] ?? 1} full className="flex h-full w-full items-center justify-center" />
            </FitStage>
          ) : (
            <PageFrame
              issue={issue}
              page={shown[0] ?? 1}
              className={
                spreadScan && landscapePages.has(shown[0] ?? 1)
                  ? "w-full max-w-4xl md:max-w-[min(73rem,calc(100vw-3rem))]"
                  : "max-w-xl md:max-w-[46rem]"
              }
            />
          )
        )}
        {shown.length === 2 && (
          full ? (
            <FitStage zoom={zoom} viewport={stageSize} pages={2}>
              <div className="flex h-full w-full items-center justify-center">
                <PageFrame issue={issue} page={shown[0] ?? 1} full spread className="h-full w-1/2" />
                <PageFrame issue={issue} page={shown[1] ?? 2} full spread spine className="h-full w-1/2" />
              </div>
            </FitStage>
          ) : (
            <div className="flex w-full max-w-5xl items-center justify-center md:max-w-[min(79.5rem,calc(100vw-3rem))]">
              <PageFrame issue={issue} page={shown[0] ?? 1} spread className="w-1/2" />
              <PageFrame issue={issue} page={shown[1] ?? 2} spread spine className="w-1/2" />
            </div>
          )
        )}
        {leaf && (
          <div
            className={`megillah-leaf ${leaf.dir} pointer-events-none absolute top-0 h-full ${
              leaf.dir === "next" ? "next right-0" : "prev left-0"
            } ${shown.length === 2 ? "w-1/2" : "w-full"}`}
            aria-hidden="true"
          >
            <div className="face front">
              {/* Already a sized JPEG in Storage; the optimizer would re-fetch every page turn. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pageImageUrl(issue, leaf.page)} alt="" className="h-full w-full object-contain" />
            </div>
            <div className="face back" />
          </div>
        )}
      </div>
      {full && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 h-[120px]" onMouseEnter={showBar} onMouseLeave={scheduleHideBar}>
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 h-full" />
        </div>
      )}
      <div
        className={
          full
            ? `pointer-events-none fixed inset-x-0 bottom-0 z-50 flex max-h-[40%] flex-wrap items-center justify-center gap-1 overflow-y-auto bg-black/70 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] font-sans text-xs text-white backdrop-blur transition-opacity duration-200 sm:text-sm ${
                bar ? "pointer-events-auto opacity-100" : "opacity-0"
              }`
            : "mx-auto mt-4 flex max-w-3xl flex-wrap items-center justify-center gap-2 font-sans text-sm"
        }
        onMouseEnter={() => {
          if (full) showBar();
        }}
        onMouseLeave={() => {
          if (full) scheduleHideBar();
        }}
      >
        <button type="button" className="h-10 shrink-0 rounded-md border border-current/20 px-2 sm:h-11 sm:px-4" onClick={prev} disabled={page <= 1}>
          <span className="sm:hidden">Prev</span>
          <span className="hidden sm:inline">Previous</span>
        </button>
        <p className="eyebrow min-w-0 px-1 text-center sm:min-w-[10rem]" aria-live="polite">
          {label}
        </p>
        <button type="button" className="h-10 shrink-0 rounded-md border border-current/20 px-2 sm:h-11 sm:px-4" onClick={next} disabled={(shown[shown.length - 1] ?? page) >= pageCount}>
          Next
        </button>
        <form
          className={`${full ? "hidden sm:flex" : "flex"} items-center gap-2`}
          onSubmit={(event) => {
            event.preventDefault();
            const target = Number(jump);
            if (Number.isFinite(target)) go(target, target > page ? "next" : "prev");
          }}
        >
          <label className="sr-only" htmlFor={`jump-${issue}`}>
            Jump to page
          </label>
          <input
            id={`jump-${issue}`}
            inputMode="numeric"
            value={jump}
            onChange={(event) => setJump(event.target.value.replace(/[^\d]/g, ""))}
            className="h-11 w-16 rounded-md border border-current/20 bg-transparent px-2 text-center"
          />
          <button type="submit" className="h-11 rounded-md border border-current/20 px-3">
            Go
          </button>
        </form>
        <button type="button" className="h-10 shrink-0 rounded-md border border-current/20 px-2 sm:h-11 sm:px-4" onClick={toggleFull}>
          {full ? (
            <>
              <span className="sm:hidden">Exit</span>
              <span className="hidden sm:inline">Exit full screen</span>
            </>
          ) : (
            "Full screen"
          )}
        </button>
        {full && (
          <>
            <button type="button" className="h-10 shrink-0 rounded-md border border-current/20 px-3 sm:h-11" onClick={() => setZoom((value) => clampZoom(value - ZOOM_STEP))} aria-label="Zoom out">
              −
            </button>
            <button
              type="button"
              className="h-10 min-w-[3.5rem] shrink-0 rounded-md border border-current/20 px-2 sm:h-11 sm:min-w-[4.5rem] sm:px-3"
              onClick={() => setZoom(window.matchMedia("(max-width: 699px)").matches ? 100 : ZOOM_DEFAULT)}
              aria-label="Reset zoom"
            >
              {zoom}%
            </button>
            <button type="button" className="h-10 shrink-0 rounded-md border border-current/20 px-3 sm:h-11" onClick={() => setZoom((value) => clampZoom(value + ZOOM_STEP))} aria-label="Zoom in">
              +
            </button>
          </>
        )}
      </div>
      {!full && (
        <p className="mt-2 text-center font-sans text-xs text-muted-foreground">
          {coarse ? "Swipe to turn the page." : "Arrow keys turn the page. Press F for full screen."}
        </p>
      )}
    </div>
  );
}

function FitStage({
  zoom,
  viewport,
  pages,
  aspect: aspectProp,
  children,
}: {
  zoom: number;
  viewport: { w: number; h: number };
  pages: number;
  /** Width / height of the fitted area. Defaults to a portrait page (0.78) or two of them side by side. */
  aspect?: number;
  children: ReactNode;
}) {
  const narrow = viewport.w > 0 && viewport.w < 700;
  const margin = narrow ? 8 : 28;
  const barReserve = narrow ? 76 : 0;
  const availW = Math.max(1, viewport.w - margin * 2);
  const availH = Math.max(1, viewport.h - margin * 2 - barReserve);
  const aspect = aspectProp ?? 0.78 * pages;
  let fitH = availH;
  let fitW = fitH * aspect;
  if (fitW > availW) {
    fitW = availW;
    fitH = fitW / aspect;
  }
  const width = Math.max(1, Math.round((fitW * zoom) / 100));
  const height = Math.max(1, Math.round((fitH * zoom) / 100));
  return (
    <div
      className="flex min-h-full min-w-full items-center justify-center"
      style={narrow ? { paddingBottom: barReserve } : undefined}
    >
      <div className="flex shrink-0 items-center justify-center" style={{ width, height }}>
        {children}
      </div>
    </div>
  );
}

function PageFrame({
  issue,
  page,
  className = "",
  spine = false,
  full = false,
  spread = false,
}: {
  issue: number;
  page: number;
  className?: string;
  spine?: boolean;
  full?: boolean;
  spread?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [issue, page]);
  return (
    <div className={`relative ${spine ? "border-l border-[#0d224f]/10" : ""} ${className}`}>
      {failed ? (
        <div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Page {page} isn’t available yet.
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="absolute inset-0 min-h-[40vh] animate-pulse bg-[#efe8d8]" aria-hidden="true" />
          )}
          {/* Already a sized JPEG in Storage; skip the image optimizer on page turns. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pageImageUrl(issue, page)}
            alt={`Issue ${issue}, page ${page}`}
            className={`relative mx-auto block object-contain ${
              full
                ? "h-full w-full"
                : spread
                  ? "h-auto max-h-[78vh] w-full md:max-h-[102vh]"
                  : "h-auto max-h-[78vh] max-w-full md:max-h-[102vh]"
            }`}
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </>
      )}
    </div>
  );
}
