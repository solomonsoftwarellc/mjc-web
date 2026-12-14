"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pageImageUrl } from "~/lib/megillah-public";

function viewFor(anchor: number, count: number, single: boolean) {
  const page = Math.min(count, Math.max(1, anchor));
  if (count < 1) return [];
  if (single || page <= 1) return [page];
  const left = page % 2 === 0 ? page : page - 1;
  return left + 1 <= count ? [left, left + 1] : [left];
}

export default function BookViewer({
  issue,
  pageCount,
  initialPage,
  imagesReady,
}: {
  issue: number;
  pageCount: number;
  initialPage: number;
  imagesReady: boolean;
}) {
  const [page, setPage] = useState(() => Math.min(Math.max(initialPage > 0 ? initialPage : 1, 1), Math.max(pageCount, 1)));
  const [single, setSingle] = useState(true);
  const [full, setFull] = useState(false);
  const [jump, setJump] = useState(String(initialPage > 0 ? initialPage : 1));
  const [leaf, setLeaf] = useState<null | { dir: "next" | "prev"; page: number }>(null);
  const [coarse, setCoarse] = useState(false);
  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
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
    const onFull = () => setFull(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onFull);
    return () => document.removeEventListener("fullscreenchange", onFull);
  }, []);

  useEffect(() => {
    if (!full) setZoom(1);
  }, [full]);

  const shown = viewFor(page, pageCount, single);
  const desktopFull = full && !single;

  const go = useCallback(
    (next: number, dir: "next" | "prev") => {
      if (pageCount < 1) return;
      const target = Math.min(pageCount, Math.max(1, next));
      if (target === page || leaf) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const current = viewFor(page, pageCount, single);
      const turning = dir === "next" ? current[current.length - 1] : current[0];
      if (!reduce && turning) setLeaf({ dir, page: turning });
      setPage(target);
      window.setTimeout(() => setLeaf(null), reduce ? 0 : 560);
    },
    [leaf, page, pageCount, single],
  );

  const next = useCallback(() => {
    const current = viewFor(page, pageCount, single);
    const last = current[current.length - 1] ?? page;
    go(last + 1, "next");
  }, [go, page, pageCount, single]);

  const prev = useCallback(() => {
    const current = viewFor(page, pageCount, single);
    const first = current[0] ?? page;
    go(single ? first - 1 : first <= 2 ? 1 : first - 2, "prev");
  }, [go, page, pageCount, single]);

  useEffect(() => {
    function onGoto(event: Event) {
      const nextPage = Number((event as CustomEvent<number>).detail);
      if (!Number.isFinite(nextPage)) return;
      go(nextPage, nextPage > page ? "next" : "prev");
    }
    window.addEventListener("megillah-goto", onGoto);
    return () => window.removeEventListener("megillah-goto", onGoto);
  }, [go, page]);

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
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, next, prev, pageCount]);

  function toggleFull() {
    const node = stageRef.current;
    if (!node) return;
    if (document.fullscreenElement === node) void document.exitFullscreen();
    else void node.requestFullscreen().catch(() => undefined);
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
      className={full ? "flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-[#0b1b33] text-white" : "mt-8"}
    >
      <div
        className={`megillah-stage relative mx-auto w-full items-center justify-center ${full ? "grid h-full min-h-0 flex-1 place-items-center bg-[#f4efe4]" : "flex"} ${desktopFull ? "overflow-auto" : ""}`}
        onTouchStart={(event) => {
          const t = event.changedTouches[0];
          if (t) touch.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          const t = event.changedTouches[0];
          touch.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          if (Math.abs(dx) < 40 || Math.abs(t.clientY - start.y) > 80) return;
          if (dx < 0) next();
          else prev();
        }}
      >
        {shown.length === 1 && (
          <PageFrame
            issue={issue}
            page={shown[0] ?? 1}
            full={full}
            desktop={desktopFull}
            zoom={desktopFull ? zoom : 1}
            className={full ? "flex h-full w-full items-center justify-center" : "max-w-xl"}
          />
        )}
        {shown.length === 2 && (
          <div
            className={`flex w-full items-center justify-center ${desktopFull ? "h-full max-h-full" : "max-w-5xl"}`}
            style={desktopFull ? { transform: `scale(${zoom})` } : undefined}
          >
            <PageFrame issue={issue} page={shown[0] ?? 1} full={full} desktop={desktopFull} spread className={desktopFull ? "h-full w-1/2" : "w-1/2"} />
            <PageFrame issue={issue} page={shown[1] ?? 2} full={full} desktop={desktopFull} spread className={desktopFull ? "h-full w-1/2" : "w-1/2"} spine />
          </div>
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
      <div className={`mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 font-sans text-sm ${full ? "mt-2 px-2 pb-2 text-white" : "mt-4"}`}>
        <button type="button" className="h-11 rounded-md border border-current/20 px-4" onClick={prev} disabled={page <= 1}>
          Previous
        </button>
        <p className="eyebrow min-w-[10rem] text-center" aria-live="polite">
          {label}
        </p>
        <button type="button" className="h-11 rounded-md border border-current/20 px-4" onClick={next} disabled={(shown[shown.length - 1] ?? page) >= pageCount}>
          Next
        </button>
        <form
          className="flex items-center gap-2"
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
        <button type="button" className="h-11 rounded-md border border-current/20 px-4" onClick={toggleFull}>
          {full ? "Exit full screen" : "Full screen"}
        </button>
        {desktopFull && (
          <>
            <button type="button" className="h-11 rounded-md border border-current/20 px-3" onClick={() => setZoom((value) => Math.max(0.75, Math.round((value - 0.25) * 100) / 100))} aria-label="Zoom out">
              −
            </button>
            <button type="button" className="h-11 rounded-md border border-current/20 px-3" onClick={() => setZoom(1)} aria-label="Reset zoom">
              {Math.round(zoom * 100)}%
            </button>
            <button type="button" className="h-11 rounded-md border border-current/20 px-3" onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.25) * 100) / 100))} aria-label="Zoom in">
              +
            </button>
          </>
        )}
      </div>
      <p className={`mt-2 text-center font-sans text-xs ${full ? "text-white/70" : "text-muted-foreground"}`}>
        {coarse ? "Swipe to turn the page." : "Arrow keys turn the page. Press F for full screen."}
      </p>
    </div>
  );
}

function PageFrame({
  issue,
  page,
  className = "",
  spine = false,
  full = false,
  desktop = false,
  spread = false,
  zoom = 1,
}: {
  issue: number;
  page: number;
  className?: string;
  spine?: boolean;
  full?: boolean;
  desktop?: boolean;
  spread?: boolean;
  zoom?: number;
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
            style={desktop && !spread ? { transform: `scale(${zoom})` } : undefined}
            className={`relative mx-auto block object-contain ${
              desktop
                ? "h-full max-h-full w-auto max-w-full"
                : full
                  ? "max-h-full max-w-full"
                  : "h-auto max-h-[72vh] w-auto max-w-full"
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
