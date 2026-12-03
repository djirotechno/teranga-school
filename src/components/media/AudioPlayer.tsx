'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause } from 'lucide-react';

interface AudioPlayerProps {
  duration?: string;
  src?: string | null;
  className?: string;
}

function parseDurationString(str: string): number {
  const parts = str.split(':').map((n) => Number.parseInt(n, 10));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return Math.max(1, parts[0] * 60 + parts[1]);
  }
  return 30;
}

function formatTime(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function AudioPlayer({
  duration = '0:38',
  src,
  className = '',
}: AudioPlayerProps) {
  const hasRealAudio = Boolean(
    src && (src.startsWith('/') || src.startsWith('http://') || src.startsWith('https://'))
  );

  const initialTotal = parseDurationString(duration);
  const [isPlaying, setIsPlaying] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialTotal);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const barHeights = [
    30, 50, 75, 40, 85, 100, 65, 90, 45, 70, 95, 60, 80, 50, 70, 90, 60, 40, 75,
    95, 55, 85, 45, 65, 80, 40, 60, 30,
  ];

  // Fallback simulation when no real audio src is present
  useEffect(() => {
    if (hasRealAudio) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isPlaying) {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => {
          if (prev + 1 >= totalSeconds) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [hasRealAudio, isPlaying, totalSeconds]);

  const togglePlay = () => {
    if (hasRealAudio && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
        setIsPlaying(true);
      } else {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const progressRatio = totalSeconds > 0 ? Math.min(1, elapsedSeconds / totalSeconds) : 0;
  const remaining = Math.max(0, totalSeconds - elapsedSeconds);

  return (
    <div
      className={`bg-[#EAF7EE] px-3.5 py-2.5 rounded-2xl border border-[#CEEFD8] flex items-center gap-3.5 max-w-sm select-none shadow-2xs ${className}`}
    >
      {hasRealAudio && src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setTotalSeconds(Math.round(d));
            }
          }}
          onTimeUpdate={(e) => {
            setElapsedSeconds(Math.floor(e.currentTarget.currentTime));
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setElapsedSeconds(0);
          }}
        />
      )}

      {/* Play/Pause Circle Button */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause la note vocale' : 'Écouter la note vocale'}
        className="w-9 h-9 rounded-full bg-[#0F3833] text-white flex items-center justify-center shrink-0 hover:bg-[#184540] transition-colors shadow-xs"
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>

      {/* Waveform Visualizer Bars */}
      <div className="flex items-center gap-[2.5px] flex-1 h-7">
        {barHeights.map((h, i) => {
          const isPlayed = i < Math.floor(progressRatio * barHeights.length);
          return (
            <span
              key={i}
              style={{ height: `${h}%` }}
              className={`w-[2.5px] rounded-full transition-all duration-150 ${
                isPlayed
                  ? 'bg-[#E75A24]'
                  : isPlaying
                  ? 'bg-[#236B48] animate-pulse'
                  : 'bg-[#236B48]/70 hover:bg-[#236B48]'
              }`}
            />
          );
        })}
      </div>

      {/* Duration / Timer */}
      <span className="text-xs font-semibold text-stone-600 shrink-0 tabular-nums">
        {isPlaying ? formatTime(remaining) : formatTime(totalSeconds)}
      </span>
    </div>
  );
}

export default AudioPlayer;
