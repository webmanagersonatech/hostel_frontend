import { useEffect } from "react";

/** Distance from the top/bottom of the window where scrolling starts (px). */
const EDGE = 140;
/** Fastest scroll, in px per frame, reached right at the edge. */
const MAX_SPEED = 24;

/** While `active`, scrolls the page when a dragged item is near the top or bottom of the window. */
export function useDragAutoScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;

    let speed = 0;
    let frame = 0;
    let lastMove = 0;

    const onDragOver = (e: DragEvent) => {
      const fromTop = e.clientY;
      const fromBottom = window.innerHeight - e.clientY;
      // The closer to the edge, the faster.
      const ramp = (distance: number) => Math.ceil(MAX_SPEED * Math.min(1, (EDGE - distance) / EDGE));
      speed = fromTop < EDGE ? -ramp(fromTop) : fromBottom < EDGE ? ramp(fromBottom) : 0;
      lastMove = performance.now();
    };

    const tick = () => {
      // dragover keeps firing while the pointer is held still; silence means it left the window.
      if (speed && performance.now() - lastMove < 200) window.scrollBy(0, speed);
      frame = requestAnimationFrame(tick);
    };

    document.addEventListener("dragover", onDragOver);
    frame = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener("dragover", onDragOver);
      cancelAnimationFrame(frame);
    };
  }, [active]);
}
