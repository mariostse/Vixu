"use client";

import { useEffect } from "react";

type Handlers = {
  onSave?: () => void;
  onExport?: () => void;
};

/**
 * Studio keyboard shortcuts (E exports ZIP). Optional S when onSave is set.
 * Skips when focus is in an input/textarea.
 */
export function useStudioShortcuts(
  active: boolean,
  { onSave, onExport }: Handlers,
) {
  useEffect(() => {
    if (!active) return;

    function onKeyDown(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === "s" && onSave) {
        e.preventDefault();
        onSave();
      }
      if (k === "e" && onExport) {
        e.preventDefault();
        onExport();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, onSave, onExport]);
}
