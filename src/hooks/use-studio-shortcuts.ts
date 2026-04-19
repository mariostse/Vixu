"use client";

import { useEffect } from "react";

type Handlers = {
  onRegenerate?: () => void;
  onSave?: () => void;
  onExport?: () => void;
};

/**
 * Studio keyboard shortcuts (R / S / E). E triggers ZIP export of all assets.
 * Skips when focus is in an input/textarea.
 */
export function useStudioShortcuts(
  active: boolean,
  { onRegenerate, onSave, onExport }: Handlers,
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
      if (k === "r" && onRegenerate) {
        e.preventDefault();
        onRegenerate();
      }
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
  }, [active, onRegenerate, onSave, onExport]);
}
