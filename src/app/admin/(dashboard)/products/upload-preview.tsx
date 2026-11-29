"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Candidate-image previewer for the product form (Phase C review workflow).
 * Shows chosen files at card size before saving, with a side-by-side
 * detail-size comparison against the current primary image. Pure browser
 * object URLs — no new dependencies. The visible input keeps name="images"
 * so the server action receives exactly the files the owner kept.
 */

interface Candidate {
  id: string;
  file: File;
  url: string;
}

export function UploadPreview({ currentPrimaryUrl }: { currentPrimaryUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Revoke every object URL when the component unmounts.
  useEffect(() => {
    return () => {
      for (const candidate of candidates) URL.revokeObjectURL(candidate.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncInputFiles = (kept: Candidate[]) => {
    const input = inputRef.current;
    if (!input) return;
    const transfer = new DataTransfer();
    for (const candidate of kept) transfer.items.add(candidate.file);
    input.files = transfer.files;
  };

  const handleChoose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    const next = chosen.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
      url: URL.createObjectURL(file),
    }));
    // Revoke URLs of any candidates being replaced.
    for (const candidate of candidates) URL.revokeObjectURL(candidate.url);
    setCandidates(next);
    setSelectedId(next[0]?.id ?? null);
    syncInputFiles(next);
  };

  const removeCandidate = (id: string) => {
    const kept = candidates.filter((candidate) => candidate.id !== id);
    const removed = candidates.find((candidate) => candidate.id === id);
    if (removed) URL.revokeObjectURL(removed.url);
    setCandidates(kept);
    if (selectedId === id) setSelectedId(kept[0]?.id ?? null);
    syncInputFiles(kept);
  };

  const selected = candidates.find((candidate) => candidate.id === selectedId) ?? null;

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        name="images"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        onChange={handleChoose}
        aria-label="Upload images"
        className="block w-full text-sm text-text-muted file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-strong hover:file:bg-primary-soft-hover"
      />

      {candidates.length > 0 && (
        <p role="status" className="mt-2 text-xs font-medium text-primary-strong">
          {candidates.length} photo{candidates.length === 1 ? "" : "s"} ready — they upload when you save. Each starts
          as <strong>Needs approval</strong>. Click a photo to compare it at card and detail size.
        </p>
      )}

      {/* Candidate strip at card size */}
      {candidates.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {candidates.map((candidate, index) => (
            <li key={candidate.id}>
              <button
                type="button"
                onClick={() => setSelectedId(candidate.id)}
                aria-pressed={selectedId === candidate.id}
                className={`block rounded-xl border-2 bg-surface-muted p-1 transition ${
                  selectedId === candidate.id ? "border-primary" : "border-transparent hover:border-muted"
                }`}
                aria-label={`Preview ${candidate.file.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={candidate.url}
                  alt=""
                  width={96}
                  height={96}
                  className="h-24 w-24 rounded-lg object-contain"
                />
                <span className="mt-1 block max-w-24 truncate text-[0.65rem] text-text-muted">
                  {index + 1}. {candidate.file.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Detail-size comparison: candidate vs current primary */}
      {selected && (
        <div className="mt-4 rounded-xl border border-border bg-surface-muted/50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <figure>
              <figcaption className="mb-2 text-xs font-bold uppercase tracking-wide text-primary-strong">
                New candidate — detail size
              </figcaption>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selected.url}
                alt={`Preview of ${selected.file.name}`}
                className="mx-auto max-h-72 w-full rounded-lg bg-white object-contain"
              />
              <p className="mt-1 text-xs text-text-muted">
                {selected.file.name} · {(selected.file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </figure>
            <figure>
              <figcaption className="mb-2 text-xs font-bold uppercase tracking-wide text-text-muted">
                {currentPrimaryUrl ? "Current primary" : "No image yet"}
              </figcaption>
              {currentPrimaryUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentPrimaryUrl}
                  alt="Current primary image"
                  className="mx-auto max-h-72 w-full rounded-lg bg-white object-contain"
                />
              ) : (
                <div className="flex h-72 w-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted">
                  This product has no approved image yet
                </div>
              )}
            </figure>
          </div>
          <button
            type="button"
            onClick={() => removeCandidate(selected.id)}
            className="mt-3 rounded-lg border border-danger/40 bg-danger-soft px-3 py-1.5 text-xs font-semibold text-danger hover:border-danger"
          >
            Remove this candidate
          </button>
        </div>
      )}
    </div>
  );
}
