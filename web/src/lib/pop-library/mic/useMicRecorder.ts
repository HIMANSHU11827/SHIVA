import { useCallback, useEffect, useRef, useState } from "react";
import { computeLevelFromBytes, pickSupportedMimeType } from "./mic-engine";

export function useMicRecorder() {
  const [level, setLevel] = useState(0);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number>(0);
  const playbackRef = useRef<HTMLAudioElement | null>(null);

  const teardownCapture = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    analyserRef.current = null;
    recorderRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
      streamRef.current = null;
    }
    setLevel(0);
    setRecording(false);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Microphone not supported in this browser.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const Ctx: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) {
        setError("Web Audio not supported in this browser.");
        for (const t of stream.getTracks()) t.stop();
        streamRef.current = null;
        return;
      }
      const ctx = new Ctx();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyserRef.current = analyser;

      chunksRef.current = [];
      if (typeof MediaRecorder !== "undefined") {
        const mime = pickSupportedMimeType();
        const recorder = mime !== undefined
          ? new MediaRecorder(stream, { mimeType: mime })
          : new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (e: BlobEvent) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.start(250);
      }
      setRecording(true);

      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        const node = analyserRef.current;
        if (!node) return;
        node.getByteTimeDomainData(data);
        setLevel(computeLevelFromBytes(data));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Microphone access denied.");
      setRecording(false);
      setLevel(0);
    }
  }, []);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => {
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
        chunksRef.current = [];
      };
      recorder.stop();
    }
    teardownCapture();
  }, [teardownCapture]);

  const toggle = useCallback(() => {
    if (recording) {
      stop();
    } else {
      void start();
    }
  }, [recording, start, stop]);

  const play = useCallback(() => {
    const el = playbackRef.current;
    if (!el || !audioUrl) return;
    if (el.paused) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      const el = playbackRef.current;
      if (el) el.pause();
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => undefined);
        ctxRef.current = null;
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
        streamRef.current = null;
      }
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, []);

  return { level, recording, playing, audioUrl, error, toggle, start, stop, play, playbackRef, setPlaying };
}
