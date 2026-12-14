"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { API_ROUTES, MAX_MESSAGE_LENGTH } from "@/lib/core/apiContracts";
import { useVoiceRecorder } from "./useVoiceRecorder";
import {
  fileValidationError, IngestResultSchema, type IngestResult,
} from "@/lib/core/mediaContracts";

export function composeMessage(text: string, attachment?: IngestResult) {
  if (!attachment) return { rawText: text, mediaMetadata: undefined };
  const prefix = text.trim() ? text + "\n\n" : "";
  return {
    rawText: prefix + attachment.rawText,
    mediaMetadata: {
      ...attachment.mediaMetadata,
      anchors: attachment.mediaAnchors.map(a => ({
        ...a, start: a.start + prefix.length, end: a.end + prefix.length,
      })),
    },
  };
}

export function useAttachment(text: string, disabled = false) {
  const [attachment, setAttachment] = useState<IngestResult>();
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<XMLHttpRequest | null>(null);
  const voice = useVoiceRecorder(setError);
  const { discard } = voice;

  const reset = useCallback((next?: IngestResult) => {
    discard();
    current.current?.abort();
    current.current = null;
    setAttachment(next);
    setProgress(null);
    setError("");
    setDragging(false);
  }, [discard]);

  useEffect(() => () => current.current?.abort(), []);

  const select = (files: FileList | null) => {
    if (disabled || current.current || voice.recording || !files?.length) return;
    if (files.length !== 1) return setError("Attach one file per message.");
    if (attachment) return setError("Remove the current attachment to choose another.");
    const file = files[0];
    if (file.type.startsWith("audio/")) return setError("Use Record voice note to add audio.");
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return setError("Choose a PNG, JPEG, WebP or PDF.");
    }
    send(file);
  };

  const send = (file: File) => {
    if (disabled || current.current || attachment) return;
    const invalid = fileValidationError(file);
    if (invalid) return setError(invalid);

    const form = new FormData();
    form.set("file", file);
    const xhr = new XMLHttpRequest();
    current.current = xhr;
    setError("");
    setProgress(0);
    xhr.open("POST", API_ROUTES.INGEST);
    xhr.responseType = "json";
    xhr.timeout = 120_000;
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) setProgress(Math.floor(e.loaded / e.total * 100));
    };
    xhr.upload.onload = () => setProgress(100);
    xhr.onload = () => {
      const result = IngestResultSchema.safeParse(xhr.response);
      if (xhr.status === 200 && result.success) {
        discard();
        setAttachment(result.data);
      }
      else setError(typeof xhr.response?.error === "string" ? xhr.response.error : "Could not read this attachment.");
    };
    xhr.onerror = xhr.ontimeout = () => setError("Upload failed. Please try again.");
    xhr.onloadend = () => {
      current.current = null;
      setProgress(null);
    };
    xhr.send(form);
  };

  const message = composeMessage(text, attachment);
  const busy = progress !== null || Boolean(voice.recording);
  const isOverLimit = message.rawText.length > MAX_MESSAGE_LENGTH;
  const canSubmit = !disabled && !busy && !isOverLimit && Boolean(message.rawText.trim());
  const dropProps = {
    onDragOver(e: DragEvent) {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      if (!disabled && !busy) setDragging(true);
    },
    onDragLeave(e: DragEvent) {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop(e: DragEvent) {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDragging(false);
      select(e.dataTransfer.files);
    },
  };

  const useRecording = () => {
    if (voice.recording?.phase === "preview") send(voice.recording.file);
  };

  return { attachment, reset, select, message, disabled, canSubmit, isOverLimit, voice, useRecording,
    progress, busy, error, dragging, dropProps };
}
