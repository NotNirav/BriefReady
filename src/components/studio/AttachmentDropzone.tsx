"use client";

import { Mic, Paperclip, Square, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { useAttachment } from "@/hooks/useAttachment";
import { MEDIA_ACCEPT, mediaLabel } from "@/lib/core/mediaContracts";
import { MediaNotes } from "./MediaSourceViewer";

export function AttachmentDropzone({ upload }: { upload: ReturnType<typeof useAttachment> }) {
  const picker = useRef<HTMLInputElement>(null);
  const { attachment, progress, disabled, dragging, error } = upload;
  const media = attachment?.mediaMetadata;
  const { recording, start, stop, discard } = upload.voice;
  useEffect(() => () => discard(), [discard]);
  const pill = "inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--border-strong)] px-3 py-1.5 font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] disabled:opacity-50";
  return (
    <div className={`min-w-0 space-y-1 rounded-xl text-xs text-[var(--ink-secondary)] [overflow-wrap:anywhere] ${dragging ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent-primary)]" : ""}`}>
      <input
        ref={picker} type="file" accept={MEDIA_ACCEPT} hidden
        onChange={event => {
          upload.select(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        {media ? (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[var(--accent-soft)] py-1 pl-3 pr-1 font-semibold text-[var(--accent-primary)]">
            <Paperclip size={14} aria-hidden="true" />
            <span className="truncate" title={media.fileName}>{mediaLabel(media)} · {media.fileName}</span>
            <button type="button" aria-label="Remove attachment" disabled={disabled} className="rounded-full p-1 hover:bg-white" onClick={() => upload.reset()}>
              <X size={14} aria-hidden="true" />
            </button>
          </span>
        ) : progress !== null ? (
          <>
            <progress aria-label="File upload" className="w-20" value={progress === 100 ? undefined : progress} max={100} />
            <span role="status">{progress === 100 ? "Extracting text…" : `Uploading ${progress}%`}</span>
            <button type="button" className="font-semibold underline" onClick={() => upload.reset()}>Cancel</button>
          </>
        ) : recording ? (
          <>
            {recording.phase === "recording" ? (
              <>
                <button type="button" onClick={stop} className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 font-semibold text-red-800">
                  <Square size={12} fill="currentColor" aria-hidden="true" /> Stop
                </button>
                <span role="timer" className="tabular-nums">
                  Recording {Math.floor(recording.seconds / 60)}:{String(recording.seconds % 60).padStart(2, "0")} / 2:00
                </span>
              </>
            ) : recording.phase === "preview" ? (
              <>
                <audio aria-label="Voice note preview" controls src={recording.url} className="h-10 w-full max-w-xs" />
                <button type="button" disabled={disabled} className={pill} onClick={upload.useRecording}>
                  Use recording
                </button>
              </>
            ) : (
              <span role="status">{recording.phase === "requesting" ? "Waiting for microphone access…" : "Preparing voice note…"}</span>
            )}
            <button type="button" className="font-semibold underline" onClick={() => upload.reset()}>
              {recording.phase === "requesting" ? "Cancel" : "Discard"}
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={disabled} onClick={() => picker.current?.click()} className={pill}>
              <Paperclip size={14} aria-hidden="true" /> Attach file
            </button>
            <button type="button" disabled={disabled} onClick={start} className={pill}>
              <Mic size={14} aria-hidden="true" /> Record voice note
            </button>
            <span>Drop a screenshot or PDF · 4 MB max</span>
          </>
        )}
      </div>
      {attachment && (
        <div role="status">
          <MediaNotes media={attachment.mediaMetadata} />
          <details className="mt-1">
            <summary className="cursor-pointer font-medium">Preview extracted text ({attachment.rawText.length.toLocaleString()} characters)</summary>
            <p className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--bg-canvas)] p-2 text-sm">{attachment.rawText}</p>
          </details>
        </div>
      )}
      {error && <p role="alert" className="text-[var(--status-missing-text)]">{error}</p>}
      {upload.isOverLimit && <p role="alert" className="text-[var(--status-missing-text)]">Shorten the message or split the attachment to stay within 20,000 characters.</p>}
    </div>
  );
}
