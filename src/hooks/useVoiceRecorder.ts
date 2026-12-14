"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { decodeVoiceNote, RECORDING_SECONDS } from "@/lib/utils/voiceNote";

type Recording =
  | { phase: "requesting" | "processing" }
  | { phase: "recording"; seconds: number }
  | { phase: "preview"; file: File; url: string };

export function useVoiceRecorder(setError: (message: string) => void) {
  const [recording, setRecording] = useState<Recording | null>(null);
  const session = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const discard = useCallback(() => {
    session.current?.abort();
    session.current = null;
    recorder.current = null;
    setRecording(null);
  }, []);

  useEffect(() => {
    window.addEventListener("pagehide", discard);
    return () => {
      window.removeEventListener("pagehide", discard);
      session.current?.abort();
    };
  }, [discard]);

  const stop = () => {
    const active = recorder.current;
    if (active?.state !== "recording") return;
    setRecording({ phase: "processing" });
    active.stop();
    active.stream.getTracks().forEach(track => track.stop());
  };

  const start = async () => {
    if (session.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" ||
        typeof OfflineAudioContext === "undefined") {
      setError("Recording requires HTTPS or localhost and a browser with microphone support.");
      return;
    }
    setError("");
    const controller = new AbortController();
    const { signal } = controller;
    session.current = controller;
    setRecording({ phase: "requesting" });
    const fail = (message: string) => {
      if (signal.aborted) return;
      discard();
      setError(message);
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach(track => track.stop());
      if (signal.aborted) return release();
      signal.addEventListener("abort", release, { once: true });
      const active = new MediaRecorder(stream);
      recorder.current = active;
      const chunks: Blob[] = [];
      active.ondataavailable = event => {
        if (!signal.aborted && event.data.size) chunks.push(event.data);
      };
      active.onerror = () => fail("Recording failed. Check your microphone and try again.");
      active.onstop = async () => {
        clearInterval(timer);
        release();
        if (signal.aborted) return;
        setRecording({ phase: "processing" });
        try {
          const file = await decodeVoiceNote(new Blob(chunks, { type: active.mimeType }));
          if (signal.aborted) return;
          const url = URL.createObjectURL(file);
          signal.addEventListener("abort", () => URL.revokeObjectURL(url), { once: true });
          setRecording({ phase: "preview", file, url });
        } catch {
          fail("Could not prepare the voice note. Try recording again for up to two minutes.");
        }
      };
      active.start();
      const began = performance.now();
      setRecording({ phase: "recording", seconds: 0 });
      const timer = window.setInterval(() => {
        if (active.state !== "recording") return;
        const seconds = Math.floor((performance.now() - began) / 1000);
        if (seconds >= RECORDING_SECONDS) stop();
        else setRecording({ phase: "recording", seconds });
      }, 1000);
      signal.addEventListener("abort", () => {
        clearInterval(timer);
        if (active.state !== "inactive") active.stop();
      }, { once: true });
    } catch (error) {
      fail(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone access was denied. Allow microphone access for this site to record."
        : "Could not start recording. Check that a microphone is connected and available.");
    }
  };

  return { recording, start, stop, discard };
}
