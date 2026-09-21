import { useEffect, useRef, useState, type RefObject } from 'react';

interface TopScrollBarProps {
  /** The scrollable table wrapper (e.g. the element with the `oa-table-wrap` class) to mirror. */
  targetRef: RefObject<HTMLDivElement | null>;
}

/**
 * Renders a thin horizontal scrollbar above a wide table, kept in sync with the table wrapper's
 * own scroll position — so panning the table doesn't require first scrolling down to its bottom
 * edge. Hidden whenever the table isn't actually wider than its wrapper.
 */
export function TopScrollBar({ targetRef }: TopScrollBarProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const wrap = targetRef.current;
    if (!wrap) return;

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

    let syncing = false;
    function onTopScroll() {
      if (syncing || !topRef.current) return;
      syncing = true;
      wrap!.scrollLeft = topRef.current.scrollLeft;
      syncing = false;
    }
    function onWrapScroll() {
      if (syncing || !topRef.current) return;
      syncing = true;
      topRef.current.scrollLeft = wrap!.scrollLeft;
      syncing = false;
    }
    const top = topRef.current;
    top?.addEventListener('scroll', onTopScroll);
    wrap.addEventListener('scroll', onWrapScroll);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      top?.removeEventListener('scroll', onTopScroll);
      wrap.removeEventListener('scroll', onWrapScroll);
    };
  }, [targetRef]);

  if (!visible) return null;

  return (
    <div className="oa-top-scroll" ref={topRef}>
      <div style={{ width: contentWidth, height: 1 }} />
    </div>
  );
}
