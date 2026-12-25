"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./portal.module.css";

/**
 * A small "⋯" (or labelled) menu for secondary actions, so rows and headers
 * show one main action instead of a wall of links. Closes when an item is
 * picked, on a click outside, or on Esc.
 */
export function MoreMenu({
  label,
  children,
  buttonText = "⋯",
  variant = "row",
}: {
  label: string;
  children: ReactNode;
  buttonText?: string;
  variant?: "row" | "button";
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  // Fixed to the window so a scrolling table can't clip it.
  const [position, setPosition] = useState<CSSProperties>({});

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      const menu = ref.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    }
    function onKey(event: KeyboardEvent) {
      const menu = ref.current;
      if (menu?.open && event.key === "Escape") {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }
    function onScroll(event: Event) {
      const menu = ref.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={styles.moreMenu}
      onToggle={() => {
        const summary = ref.current?.querySelector("summary");
        if (!ref.current?.open || !summary) return;
        const rect = summary.getBoundingClientRect();
        const right = Math.max(8, window.innerWidth - rect.right);
        // Open upwards when there isn't room below.
        setPosition(
          window.innerHeight - rect.bottom < 220
            ? { right, bottom: window.innerHeight - rect.top + 4 }
            : { right, top: rect.bottom + 4 },
        );
      }}
    >
      <summary
        className={variant === "button" ? `${styles.secondaryButton} ${styles.moreMenuSummaryButton}` : styles.moreMenuSummary}
        aria-label={label}
        title={label}
      >
        {buttonText}
      </summary>
      <div
        className={styles.moreMenuList}
        style={position}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a") && ref.current) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
