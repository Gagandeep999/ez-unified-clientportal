"use client";

import { useEffect, useState } from "react";
import styles from "./ThemeToggle.module.css";

type ThemeChoice = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "ezpath-theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
  try {
    if (choice === "system") {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, choice);
    }
  } catch {
    // Storage can be unavailable (private mode); the choice still applies now.
  }
}

/** System / Light / Dark switch. The saved choice is applied before paint by
 * the inline script in the root layout. */
export function ThemeToggle({ className }: { className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    void Promise.resolve().then(() => {
      const current = document.documentElement.dataset.theme;
      setChoice(current === "light" || current === "dark" ? current : "system");
    });
  }, []);

  return (
    <div className={`${styles.toggle} ${className ?? ""}`} role="radiogroup" aria-label="Colour theme">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={choice === option.value}
          className={choice === option.value ? styles.selected : undefined}
          onClick={() => {
            setChoice(option.value);
            applyTheme(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
