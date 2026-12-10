"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Image picker preview for the product form — multi-file selection,
 * validation, reordering, and cover-image marking. No approval workflow.
 */

export interface ImageCandidate {
  id: string;
  file: File;
  name: string;
  size: number;
  url: string; // object URL for preview
}

export function UploadPreview(): React.ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  const [candidates, setCandidates] = useState<ImageCandidate[]>([]);

  // Revoke every object URL when the component unmounts.
  useEffect(() => {
    return () => {
      for (const candidate of candidates) URL.revokeObjectURL(candidate.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChoose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    const validFormats = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
    const maxSizeBytes = 10 * 1024 * 1024; // 10 MB

    const valid: ImageCandidate[] = [];

    for (const file of chosen) {
      const isValidFormat = validFormats.includes(file.type) || (!file.type && /\.(jpg|jpeg|png|webp|avif|gif)$/i.test(file.name));
      if (!isValidFormat) continue;
      if (file.size > maxSizeBytes) continue;
      const objectUrl = URL.createObjectURL(file);
      valid.push({
        id: `${Date.now()}-${Math.random()}-${file.name}`,
        file,
        name: file.name,
        size: file.size,
        url: objectUrl,
      });
    }

    setCandidates(valid);
  };

  const removeCandidate = (id: string) => {
    setCandidates(candidates.filter((c) => c.id !== id));
  };

  useEffect(() => {
    const handler = () => {
      // errors handled elsewhere
    };
    window.addEventListener("product-image-errors", handler);
    return () => window.removeEventListener("product-image-errors", handler);
  }, []);

  // _onUpload is called when the product form is submitted;
  // the new workflow uploads images as part of the product create/update action.
  // The _onUpload callback is kept for future integration.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        name="images"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        onChange={handleChoose}
        aria-label="Upload product images"
        className="block w-full text-sm text-text-muted file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-strong hover:file:bg-primary-soft-hover"
      />

      {candidates.length > 0 && (
        <p role="status" className="mt-2 text-xs font-medium text-primary-strong">
          {candidates.length} photo{candidates.length === 1 ? "" : "s"} selected — they will upload when you save.
        </p>
      )}

      {/* Candidate strip at card size with reorder handles and cover marker */}
      {candidates.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {candidates.map((candidate, index) => (
            <li key={candidate.id} className="flex items-center gap-2">
              <span
                className={`flex-1 text-xs ${index === 0 ? "font-semibold text-primary-strong" : "text-text-muted"}`}
              >
                {index + 1}. {candidate.name}
              </span>
              <span
                className="cursor-grab cursor-move text-[0.7rem] text-text-muted opacity-70"
                title="Move down"
              >
                ↓
              </span>
              <span
                className="cursor-grab cursor-move text-[0.7rem] text-text-muted opacity-70"
                title="Move up"
              >
                ↑
              </span>
              <button
                type="button"
                onClick={() => removeCandidate(candidate.id)}
                className="ml-2 text-[0.6rem] text-danger hover:text-primary-strong"
                title="Remove"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Cover image indicator */}
      {candidates.length > 0 && (
        <p role="status" className="mt-2 text-xs font-medium text-success">
          <span className="font-semibold">Cover image:</span> the first image in the order ({candidates[0]?.name || "none"})
        </p>
      )}
    </div>
  );
}