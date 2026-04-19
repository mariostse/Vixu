"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackPhotoroom } from "@/lib/photoroom/analytics";

function isValidImageUrl(raw: string): boolean {
  const t = raw.trim();
  if (!t.startsWith("http://") && !t.startsWith("https://")) return false;
  try {
    // eslint-disable-next-line no-new
    new URL(t);
    return true;
  } catch {
    return false;
  }
}

type Props = {
  projectId: string;
  onConfirm: (url: string) => void;
  onDismiss: () => void;
};

export function PasteBackInput({ projectId, onConfirm, onDismiss }: Props) {
  const [value, setValue] = useState("");
  const valid = useMemo(() => isValidImageUrl(value), [value]);

  return (
    <div className="border-border bg-card space-y-3 rounded-lg border p-4">
      <div className="space-y-1">
        <Label className="text-sm font-medium">
          Paste your enhanced image URL below
        </Label>
        <p className="text-muted-foreground text-xs leading-relaxed">
          After saving your image in Photoroom, copy the image URL and paste it
          here.
        </p>
      </div>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="https://..."
        inputMode="url"
        autoComplete="url"
        aria-invalid={value.length > 0 && !valid}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          disabled={!valid}
          onClick={() => {
            const url = value.trim();
            if (!valid) return;
            trackPhotoroom("photoroom_paste_back_used", { project_id: projectId });
            onConfirm(url);
          }}
        >
          Use this image
        </Button>
        <Button type="button" variant="ghost" onClick={onDismiss}>
          Skip — use original image
        </Button>
      </div>
    </div>
  );
}
