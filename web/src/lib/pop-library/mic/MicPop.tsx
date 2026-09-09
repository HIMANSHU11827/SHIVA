import { Mic, Pause, Play, Square } from "lucide-react";
import { useMicRecorder } from "./useMicRecorder";
import { levelToPercent } from "./mic-engine";
import type { PopProps } from "../types";
import "./mic.css";

export function MicPop({ pop, onAction }: PopProps) {
  const { level, recording, playing, audioUrl, error, toggle, play, playbackRef, setPlaying } = useMicRecorder();
  const pct = levelToPercent(level);

  const handleToggle = () => {
    toggle();
    onAction(pop.id, recording ? "stop" : "record");
  };

  const handlePlay = () => {
    play();
    onAction(pop.id, "play");
  };

  return (
    <div className={recording ? "shiva-pop__widget shiva-pop__widget--mic shiva-pop__widget--live" : "shiva-pop__widget shiva-pop__widget--mic"}>
      {audioUrl ? (
        <audio
          ref={playbackRef}
          src={audioUrl}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      ) : (
        <audio
          ref={playbackRef}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
      <div className="shiva-pop__mic-status" aria-live="polite">
        {recording ? "Listening..." : audioUrl ? "Take ready" : "Mic idle"}
      </div>
      <div
        className={recording ? "shiva-pop__mic-ring shiva-pop__mic-ring--live" : "shiva-pop__mic-ring"}
        aria-hidden="true"
      >
        <span className="shiva-pop__mic-dot" />
      </div>
      <div
        className="shiva-pop__mic-meter"
        role="meter"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Microphone level"
      >
        <div className="shiva-pop__mic-meter-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="shiva-pop__mic-controls">
        <button
          type="button"
          className={recording ? "shiva-pop__mic-record shiva-pop__mic-record--on" : "shiva-pop__mic-record"}
          aria-pressed={recording}
          aria-label={recording ? "Stop recording" : "Start recording"}
          onClick={handleToggle}
        >
          {recording ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="shiva-pop__mic-play"
          aria-label={playing ? "Pause take" : "Play take"}
          disabled={!audioUrl}
          onClick={handlePlay}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
      </div>
      {error ? <div className="shiva-pop__mic-error">{error}</div> : null}
    </div>
  );
}
