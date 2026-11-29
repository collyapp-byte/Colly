"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type ThemeContextValue = {
  isDark: boolean;
  toggleTheme: (triggerRect?: DOMRect | null) => void;
  setTheme: (dark: boolean) => void;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const TRANSITION_DURATION_MS = 520;
const FALLBACK_SWITCH_MS = Math.round(TRANSITION_DURATION_MS * 0.6);
const STORAGE_KEY = "colly-theme";

function readStoredTheme(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) return stored === "dark";
  } catch {
    /* storage can be blocked; light is the safe default */
  }
  return null;
}

function applyTheme(dark: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", dark);
}

function persistTheme(dark: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
  } catch {
    /* ignore */
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Light-first theme provider. `isDark` starts as `false` on both the server and
 * the client so hydration is deterministic; the saved choice is read in an
 * effect (and the root layout's inline script has already painted the class),
 * so there is no mismatch and no flash.
 */
export function ThemeCircleTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isDark, setIsDark] = useState(false);
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Deferred one tick so hydration has completed; the root layout's inline
    // script has already painted the correct class, so this only syncs React
    // state to the DOM (no flash, no mismatch).
    const timer = setTimeout(() => {
      const stored = readStoredTheme();
      if (stored !== null) {
        setIsDark(stored);
        applyTheme(stored);
      } else {
        applyTheme(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const setTheme = useCallback((dark: boolean) => {
    setIsDark(dark);
    persistTheme(dark);
    applyTheme(dark);
  }, []);

  const runTransition = useCallback(
    (targetDark: boolean, triggerRect: DOMRect | null) => {
      if (prefersReducedMotion() || !triggerRect) {
        setTheme(targetDark);
        return;
      }

      const cx = triggerRect.left + triggerRect.width / 2;
      const cy = triggerRect.top + triggerRect.height / 2;
      const maxRadius = Math.hypot(
        Math.max(cx, window.innerWidth - cx),
        Math.max(cy, window.innerHeight - cy),
      );

      const root = document.documentElement;

      if (typeof document.startViewTransition === "function") {
        try {
          const vt = document.startViewTransition(() => setTheme(targetDark));
          vt.ready
            .then(() => {
              root.style.setProperty("--vt-clip", `circle(0px at ${cx}px ${cy}px)`);
              root.style.setProperty(
                "--vt-clip-to",
                `circle(${maxRadius}px at ${cx}px ${cy}px)`,
              );
              root.style.setProperty("--vt-duration", `${TRANSITION_DURATION_MS}ms`);
              root.style.setProperty(
                "--vt-easing",
                "cubic-bezier(0.22, 1, 0.36, 1)",
              );
              root.classList.add("vt-transitioning");
            })
            .catch(() => setTheme(targetDark));
          vt.finished.finally(() => {
            root.classList.remove("vt-transitioning");
            root.style.removeProperty("--vt-clip");
            root.style.removeProperty("--vt-clip-to");
            root.style.removeProperty("--vt-duration");
            root.style.removeProperty("--vt-easing");
          });
          return;
        } catch {
          /* fall through to the overlay */
        }
      }

      const overlay = document.createElement("div");
      overlay.style.position = "fixed";
      overlay.style.inset = "0";
      overlay.style.zIndex = "9999";
      overlay.style.pointerEvents = "none";
      overlay.style.clipPath = `circle(0px at ${cx}px ${cy}px)`;
      overlay.style.transition = `clip-path ${TRANSITION_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      document.documentElement.appendChild(overlay);
      overlay.getBoundingClientRect();
      rafRef.current = requestAnimationFrame(() => {
        overlay.style.clipPath = `circle(${maxRadius}px at ${cx}px ${cy}px)`;
      });
      timeoutRef.current = setTimeout(() => {
        setTheme(targetDark);
        overlay.remove();
      }, FALLBACK_SWITCH_MS + 20);
    },
    [setTheme],
  );

  const toggleTheme = useCallback(
    (triggerRect?: DOMRect | null) => {
      runTransition(!isDark, triggerRect ?? null);
    },
    [isDark, runTransition],
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    };
  }, []);

  const value: ThemeContextValue = { isDark, toggleTheme, setTheme };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    return {
      isDark: false,
      toggleTheme: () => {},
      setTheme: () => {},
    };
  }
  return ctx;
}
