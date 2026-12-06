import { useEffect, useState } from 'react';

function readViewport() {
  if (typeof window === 'undefined') {
    return {
      width: 390,
      height: 844,
      offsetTop: 0,
      keyboardHeight: 0,
      isKeyboardOpen: false,
    };
  }
  const vv = window.visualViewport;
  const layoutHeight = window.innerHeight || document.documentElement.clientHeight || 844;
  const width = vv ? Math.round(vv.width) : window.innerWidth;
  const height = vv ? Math.round(vv.height) : layoutHeight;
  const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
  const keyboardHeight = Math.max(0, Math.round(layoutHeight - height - offsetTop));
  const activeEl = document.activeElement;
  const isTextInputFocused =
    Boolean(activeEl) &&
    (activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.isContentEditable);
  const isKeyboardOpen = keyboardHeight > 110 || (isTextInputFocused && height < layoutHeight - 80);

  return {
    width,
    height,
    offsetTop,
    keyboardHeight,
    isKeyboardOpen,
  };
}

/**
 * Tracks mobile virtual keyboard height and visualViewport geometry (iOS Safari, Android Chrome, WebViews).
 * Ensures fixed bottom sheets, chat drawers, and sticky navs never get covered by the mobile keyboard.
 */
export function useVisualViewport() {
  const [vp, setVp] = useState(readViewport);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let rafId = null;
    const sync = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setVp((prev) => {
          const next = readViewport();
          if (
            prev.width === next.width &&
            prev.height === next.height &&
            prev.offsetTop === next.offsetTop &&
            prev.keyboardHeight === next.keyboardHeight &&
            prev.isKeyboardOpen === next.isKeyboardOpen
          ) {
            return prev;
          }
          return next;
        });
      });
    };

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', sync);
      vv.addEventListener('scroll', sync);
    }
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('focusin', sync);
    document.addEventListener('focusout', sync);

    sync();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (vv) {
        vv.removeEventListener('resize', sync);
        vv.removeEventListener('scroll', sync);
      }
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('focusin', sync);
      document.removeEventListener('focusout', sync);
    };
  }, []);

  return vp;
}

export default useVisualViewport;
