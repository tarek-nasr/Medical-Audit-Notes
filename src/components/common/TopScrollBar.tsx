import { useEffect, useRef, useState, type RefObject } from 'react';

interface TopScrollBarProps {
  /** The scrollable table wrapper (e.g. the element with the `oa-table-wrap` class) to mirror. */
  targetRef: RefObject<HTMLDivElement | null>;
}

/**
 * Renders a thin horizontal scrollbar above a wide table, kept in sync with the table wrapper's
 * own scroll position — so panning the table doesn't require first scrolling down to its bottom
 * edge. Hidden (but still mounted, so its scroll listener stays attached) whenever the table
 * isn't actually wider than its wrapper.
 *
 * The bar itself is always rendered — never conditionally unmounted — because the sync effect
 * below attaches its scroll listener exactly once, on mount; if the bar were only rendered after
 * the first measurement flipped `visible` to true, that effect would already have run against a
 * still-null ref, and dragging the bar would silently do nothing.
 *
 * The mirrored `scrollLeft` write is deferred to the next animation frame (rather than applied
 * synchronously inside the `scroll` handler) so a fast drag or trackpad fling doesn't pile up
 * more DOM writes than the browser can paint — that pile-up is what reads as stutter compared to
 * the native scrollbar's own smooth motion.
 */
/** Copies the table's scrollLeft to the top bar and records the (possibly clamped) result as an echo. */
function syncTop(top: HTMLDivElement, wrap: HTMLDivElement, echoLeftRef: RefObject<number | null>) {
  top.scrollLeft = wrap.scrollLeft;
  echoLeftRef.current = top.scrollLeft;
}

export function TopScrollBar({ targetRef }: TopScrollBarProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  // scrollLeft the code last wrote to the top bar. A scroll event on the top bar that lands there
  // is the echo of that write, not the user, and must not be copied back to the table: the write
  // may have been clamped by a not-yet-widened bar, which would drag the table off its position.
  const echoLeftRef = useRef<number | null>(null);

  useEffect(() => {
    const wrap = targetRef.current;
    const top = topRef.current;
    if (!wrap || !top) return;

    // Tables open scrolled to their right end (both the native bar and this one). While the view
    // is still at the right edge it stays pinned there as rows load or columns resize; once the
    // user scrolls away from the edge, their position is kept.
    let pinnedRight = true;
    const atRightEdge = () => wrap!.scrollLeft + wrap!.clientWidth >= wrap!.scrollWidth - 2;

    function measure() {
      const table = wrap!.firstElementChild as HTMLElement | null;
      const tableWidth = table?.scrollWidth ?? wrap!.scrollWidth;
      setContentWidth(tableWidth);
      setVisible(tableWidth > wrap!.clientWidth);
      if (pinnedRight) wrap!.scrollLeft = wrap!.scrollWidth;
    }
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    if (wrap.firstElementChild) ro.observe(wrap.firstElementChild);
    window.addEventListener('resize', measure);

    let rafId = 0;
    let source: 'top' | 'wrap' | null = null;

    function flush() {
      rafId = 0;
      if (source === 'top') wrap!.scrollLeft = top!.scrollLeft;
      else if (source === 'wrap') syncTop(top!, wrap!, echoLeftRef);
      source = null;
    }
    function onTopScroll() {
      if (echoLeftRef.current !== null && Math.abs(top!.scrollLeft - echoLeftRef.current) < 1) return;
      echoLeftRef.current = null;
      source = 'top';
      if (!rafId) rafId = requestAnimationFrame(flush);
    }
    function onWrapScroll() {
      pinnedRight = atRightEdge();
      source = 'wrap';
      if (!rafId) rafId = requestAnimationFrame(flush);
    }
    top.addEventListener('scroll', onTopScroll, { passive: true });
    wrap.addEventListener('scroll', onWrapScroll, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      if (rafId) cancelAnimationFrame(rafId);
      top.removeEventListener('scroll', onTopScroll);
      wrap.removeEventListener('scroll', onWrapScroll);
    };
  }, [targetRef]);

  // The top bar's inner width only grows after React renders the new contentWidth, so a
  // scrollLeft copied to it before then is clamped; re-sync it once the width (or visibility) lands.
  useEffect(() => {
    const wrap = targetRef.current;
    const top = topRef.current;
    if (wrap && top) syncTop(top, wrap, echoLeftRef);
  }, [contentWidth, visible, targetRef]);

  return (
    <div className="oa-top-scroll" ref={topRef} style={visible ? undefined : { display: 'none' }}>
      <div style={{ width: contentWidth, height: 1 }} />
    </div>
  );
}
