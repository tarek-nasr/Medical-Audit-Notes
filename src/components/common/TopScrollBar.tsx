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
export function TopScrollBar({ targetRef }: TopScrollBarProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const wrap = targetRef.current;
    const top = topRef.current;
    if (!wrap || !top) return;

    function measure() {
      const table = wrap!.firstElementChild as HTMLElement | null;
      const tableWidth = table?.scrollWidth ?? wrap!.scrollWidth;
      setContentWidth(tableWidth);
      setVisible(tableWidth > wrap!.clientWidth);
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
      else if (source === 'wrap') top!.scrollLeft = wrap!.scrollLeft;
      source = null;
    }
    function onTopScroll() {
      source = 'top';
      if (!rafId) rafId = requestAnimationFrame(flush);
    }
    function onWrapScroll() {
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

  return (
    <div className="oa-top-scroll" ref={topRef} style={visible ? undefined : { display: 'none' }}>
      <div style={{ width: contentWidth, height: 1 }} />
    </div>
  );
}
