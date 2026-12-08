'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface AudioPlayerProps {
  duration?: string;
  src?: string | null;
  variant?: 'default' | 'dark';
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
  duration = '0:30',
  src,
  variant = 'default',
  className = '',
}: AudioPlayerProps) {
  const hasRealAudio = Boolean(
    src && (src.startsWith('/') || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('blob:'))
  );

  const initialTotal = parseDurationString(duration);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialTotal);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const barHeights = [
    30, 50, 75, 40, 85, 100, 65, 90, 45, 70, 95, 60, 80, 50, 70, 90, 60, 40, 75,
    95, 55, 85, 45, 65, 80, 40, 60, 30,
  ];

  // Reset state whenever src or duration changes (e.g. switching conversations)
  useEffect(() => {
    setIsPlaying(false);
    setHasError(false);
    setElapsedSeconds(0);
    setTotalSeconds(parseDurationString(duration));
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [src, duration]);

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
      if (hasError) {
        setHasError(false);
        audioRef.current.load();
      }
      if (audioRef.current.paused) {
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            setHasError(true);
          });
      } else {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleSeek = (barIndex: number) => {
    const ratio = (barIndex + 0.5) / barHeights.length;
    const targetSec = Math.max(0, Math.min(totalSeconds, ratio * totalSeconds));
    if (hasRealAudio && audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      audioRef.current.currentTime = ratio * audioRef.current.duration;
      setElapsedSeconds(Math.floor(audioRef.current.currentTime));
    } else {
      setElapsedSeconds(Math.floor(targetSec));
    }
  };

  const progressRatio = totalSeconds > 0 ? Math.min(1, elapsedSeconds / totalSeconds) : 0;
  const remaining = Math.max(0, totalSeconds - elapsedSeconds);
  const isDark = variant === 'dark';

  return (
    <div
      className={`px-3.5 py-2.5 rounded-2xl border flex items-center gap-3.5 max-w-sm select-none shadow-2xs ${
        isDark
          ? 'bg-white/10 border-white/15 text-white'
          : 'bg-[#EAF7EE] border-[#CEEFD8] text-stone-800'
      } ${className}`}
    >
      {hasRealAudio && src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setTotalSeconds(Math.max(1, Math.round(d)));
            }
            setHasError(false);
          }}
          onTimeUpdate={(e) => {
            setElapsedSeconds(Math.floor(e.currentTarget.currentTime));
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            setIsPlaying(false);
            setHasError(true);
          }}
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
        aria-label={
          hasError
            ? 'Réessayer la lecture'
            : isPlaying
            ? 'Mettre en pause la note vocale'
            : 'Écouter la note vocale'
        }
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors shadow-xs cursor-pointer ${
          isDark
            ? 'bg-[#E75A24] text-white hover:bg-[#D04D1B]'
            : 'bg-[#0F3833] text-white hover:bg-[#184540]'
        }`}
      >
        {hasError ? (
          <RotateCcw className="w-4 h-4" />
        ) : isPlaying ? (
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
            <button
              key={i}
              type="button"
              onClick={() => handleSeek(i)}
              aria-label={`Aller à ${Math.round(((i + 1) / barHeights.length) * 100)}%`}
              style={{ height: `${h}%` }}
              className={`w-[2.5px] rounded-full transition-all duration-150 cursor-pointer ${
                isPlayed
                  ? 'bg-[#E75A24]'
                  : isDark
                  ? isPlaying
                    ? 'bg-white/80 animate-pulse'
                    : 'bg-white/45 hover:bg-white/80'
                  : isPlaying
                  ? 'bg-[#236B48] animate-pulse'
                  : 'bg-[#236B48]/70 hover:bg-[#236B48]'
              }`}
            />
          );
        })}
      </div>

      {/* Duration / Timer */}
      <span
        className={`text-xs font-semibold shrink-0 tabular-nums ${
          isDark ? 'text-white/80' : 'text-stone-600'
        }`}
      >
        {hasError ? 'Erreur' : isPlaying ? formatTime(remaining) : formatTime(totalSeconds)}
      </span>
    </div>
  );
}

export default AudioPlayer;
