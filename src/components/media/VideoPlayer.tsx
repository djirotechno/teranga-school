'use client';

import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Loader2,
  AlertCircle,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import DynamicWatermark from './DynamicWatermark';

export interface VideoPlayerHandle {
  seekTo: (seconds: number, autoPlay?: boolean) => void;
  getCurrentTime: () => number;
  pause: () => void;
  scrollIntoView: () => void;
}

interface VideoPlayerProps {
  title: string;
  duration?: string;
  durationSeconds?: number;
  mediaUrl?: string | null;
  thumbnailUrl?: string;
  initialProgressPercent?: number;
  initialPositionSeconds?: number;
  onProgressUpdate?: (percent: number, positionSeconds?: number) => void;
  onTimeChange?: (currentSeconds: number) => void;
  onPlayStart?: () => void;
  onEnded?: () => void;
  className?: string;
}

function formatClock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(function VideoPlayer({
  title,
  duration = '18:24',
  durationSeconds = 0,
  mediaUrl,
  thumbnailUrl,
  initialProgressPercent = 0,
  initialPositionSeconds = 0,
  onProgressUpdate,
  onTimeChange,
  onPlayStart,
  onEnded,
  className = '',
}, ref) {
  const hasRealVideo = Boolean(
    mediaUrl && (mediaUrl.startsWith('/') || mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://'))
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(initialProgressPercent);
  const [currentSeconds, setCurrentSeconds] = useState(initialPositionSeconds);
  const [totalSeconds, setTotalSeconds] = useState(durationSeconds);
  const [isMuted, setIsMuted] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isScreenShieldActive, setIsScreenShieldActive] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideControlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAutoRefreshAtRef = useRef<number>(0);
  const resumeTimeRef = useRef<number | null>(null);
  const hasTriggeredPlayRef = useRef<boolean>(false);
  const onTimeChangeRef = useRef(onTimeChange);
  onTimeChangeRef.current = onTimeChange;
  const onPlayStartRef = useRef(onPlayStart);
  onPlayStartRef.current = onPlayStart;

  const triggerPlayStartOnce = () => {
    if (!hasTriggeredPlayRef.current) {
      hasTriggeredPlayRef.current = true;
      onPlayStartRef.current?.();
    }
  };

  const clearHideControlsTimer = () => {
    if (hideControlsTimerRef.current) {
      clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
  };

  const revealControlsTemporarily = () => {
    setShowControls(true);
    clearHideControlsTimer();
    hideControlsTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 2500);
  };

  useEffect(() => {
    return () => clearHideControlsTimer();
  }, []);

  useEffect(() => {
    if (isPlaying) {
      clearHideControlsTimer();
      setShowControls(false);
    } else {
      clearHideControlsTimer();
      setShowControls(true);
    }
  }, [isPlaying]);

  useEffect(() => {
    setProgress(initialProgressPercent);
    setCurrentSeconds(initialPositionSeconds);
    setTotalSeconds(durationSeconds);
    setIsPlaying(false);
    setIsBuffering(false);
    setLoadError(null);
    setShowControls(true);
    lastAutoRefreshAtRef.current = 0;
    resumeTimeRef.current = null;
    hasTriggeredPlayRef.current = false;
    onTimeChangeRef.current?.(initialPositionSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrl]);

  useEffect(() => {
    if (durationSeconds > 0) {
      setTotalSeconds((prev) => (prev > 0 ? prev : durationSeconds));
    }
  }, [durationSeconds]);

  useImperativeHandle(
    ref,
    () => ({
      seekTo: (seconds: number, autoPlay = true) => {
        setIsScreenShieldActive(false);
        const safeSeconds = Math.max(0, Math.floor(seconds));

        if (hasRealVideo && videoRef.current) {
          const vid = videoRef.current;
          if (Number.isFinite(vid.duration) && vid.duration > 0) {
            const target = Math.min(vid.duration, safeSeconds);
            vid.currentTime = target;
            const rounded = Math.round(target);
            const pct = Math.min(100, Math.round((target / vid.duration) * 100));
            setProgress(pct);
            setCurrentSeconds(rounded);
            onTimeChange?.(rounded);
            onProgressUpdate?.(pct, rounded);
            if (autoPlay) {
              vid
                .play()
                .then(() => setIsPlaying(true))
                .catch(() => setIsPlaying(false));
            }
          } else {
            resumeTimeRef.current = safeSeconds;
            setCurrentSeconds(safeSeconds);
            onTimeChange?.(safeSeconds);
            if (totalSeconds > 0) {
              const pct = Math.min(100, Math.round((safeSeconds / totalSeconds) * 100));
              setProgress(pct);
            }
            if (autoPlay) {
              vid.play().catch(() => {});
            }
          }
          return;
        }

        const effectiveDuration = totalSeconds > 0 ? totalSeconds : 1104;
        const target = Math.min(effectiveDuration, safeSeconds);
        const pct = Math.min(100, Math.round((target / effectiveDuration) * 100));
        setProgress(pct);
        setCurrentSeconds(target);
        onTimeChange?.(target);
        onProgressUpdate?.(pct, target);
        if (autoPlay) {
          setIsPlaying(true);
        }
      },
      getCurrentTime: () => {
        if (hasRealVideo && videoRef.current && Number.isFinite(videoRef.current.currentTime)) {
          return Math.floor(videoRef.current.currentTime);
        }
        return Math.floor(currentSeconds);
      },
      pause: () => {
        if (hasRealVideo && videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
        }
        setIsPlaying(false);
      },
      scrollIntoView: () => {
        playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    }),
    [hasRealVideo, totalSeconds, currentSeconds, onProgressUpdate, onTimeChange]
  );

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Protection Niveau 1 : voile noir à la perte de focus et blocage des raccourcis de capture/téléchargement
  useEffect(() => {
    const activateShield = () => {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
      setIsScreenShieldActive(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        activateShield();
      }
    };

    const handleWindowBlur = () => {
      activateShield();
    };

    const handleWindowFocus = () => {
      setIsScreenShieldActive(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isSaveOrPrint = (e.ctrlKey || e.metaKey) && (key === 's' || key === 'p' || key === 'u');
      const isPrintScreen = e.key === 'PrintScreen';
      const isMacScreenshot = e.metaKey && e.shiftKey && (key === '3' || key === '4' || key === '5');
      if (isSaveOrPrint || isPrintScreen || isMacScreenshot) {
        e.preventDefault();
        activateShield();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Simulate progress when playing without a real video file
  useEffect(() => {
    if (hasRealVideo) return;
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      triggerPlayStartOnce();
      interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            onEnded?.();
            return 100;
          }
          const next = Math.min(100, prev + 0.5);
          const pos = totalSeconds > 0 ? Math.round((next / 100) * totalSeconds) : Math.round((next / 100) * 1104);
          setCurrentSeconds(pos);
          onTimeChange?.(pos);
          onProgressUpdate?.(Math.round(next), pos);
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [hasRealVideo, isPlaying, onEnded, onProgressUpdate, onTimeChange, totalSeconds]);

  const togglePlay = () => {
    if (hasRealVideo && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const posRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newPercent = Math.round(posRatio * 100);
    setProgress(newPercent);

    if (hasRealVideo && videoRef.current && Number.isFinite(videoRef.current.duration)) {
      const targetSec = posRatio * videoRef.current.duration;
      videoRef.current.currentTime = targetSec;
      const rounded = Math.round(targetSec);
      setCurrentSeconds(rounded);
      onTimeChange?.(rounded);
      onProgressUpdate?.(newPercent, rounded);
    } else {
      const targetSec = totalSeconds > 0 ? Math.round(posRatio * totalSeconds) : Math.round(posRatio * 1104);
      setCurrentSeconds(targetSec);
      onTimeChange?.(targetSec);
      onProgressUpdate?.(newPercent, targetSec);
    }
  };

  const skipBy = (deltaSec: number) => {
    if (hasRealVideo && videoRef.current && Number.isFinite(videoRef.current.duration)) {
      const target = Math.max(
        0,
        Math.min(videoRef.current.duration, videoRef.current.currentTime + deltaSec)
      );
      videoRef.current.currentTime = target;
      const pct = videoRef.current.duration > 0 ? Math.round((target / videoRef.current.duration) * 100) : 0;
      const rounded = Math.round(target);
      setProgress(pct);
      setCurrentSeconds(rounded);
      onTimeChange?.(rounded);
      onProgressUpdate?.(pct, rounded);
      return;
    }
    setProgress((p) => {
      const next = Math.max(0, Math.min(100, p + (deltaSec > 0 ? 5 : -5)));
      const pos = totalSeconds > 0 ? Math.round((next / 100) * totalSeconds) : Math.round((next / 100) * 1104);
      setCurrentSeconds(pos);
      onTimeChange?.(pos);
      onProgressUpdate?.(Math.round(next), pos);
      return next;
    });
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
    }
  };

  const changeSpeed = (s: number) => {
    setSpeed(s);
    setShowSpeedMenu(false);
    if (videoRef.current) {
      videoRef.current.playbackRate = s;
    }
  };

  const toggleFullscreen = () => {
    if (!playerRef.current) return;
    if (!document.fullscreenElement) {
      playerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const displayCurrentTime =
    totalSeconds > 0 ? formatClock(currentSeconds) : formatClock(Math.round((progress / 100) * 1104));
  const displayDuration = totalSeconds > 0 ? formatClock(totalSeconds) : duration;
  const controlsVisible = !isPlaying || showControls || showSpeedMenu;

  return (
    <div
      ref={playerRef}
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={() => {
        if (isPlaying) {
          revealControlsTemporarily();
        }
      }}
      onMouseLeave={() => {
        if (isPlaying && !showSpeedMenu) {
          clearHideControlsTimer();
          setShowControls(false);
        }
      }}
      className={`relative w-full aspect-video rounded-3xl overflow-hidden bg-stone-950 shadow-lg group select-none ${className}`}
    >
      {/* Real Video or Clean Stage (sans miniature) */}
      {hasRealVideo && mediaUrl ? (
        <video
          ref={videoRef}
          src={mediaUrl}
          poster={thumbnailUrl || undefined}
          playsInline
          preload="metadata"
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          disableRemotePlayback
          onContextMenu={(e) => e.preventDefault()}
          onClick={togglePlay}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (Number.isFinite(vid.duration) && vid.duration > 0) {
              setTotalSeconds(Math.round(vid.duration));
              const pendingResume = resumeTimeRef.current;
              if (pendingResume !== null && pendingResume >= 0 && pendingResume < vid.duration) {
                resumeTimeRef.current = null;
                vid.currentTime = pendingResume;
                const rounded = Math.round(pendingResume);
                setCurrentSeconds(rounded);
                onTimeChange?.(rounded);
                vid.play().catch(() => {});
              } else if (initialPositionSeconds > 0 && initialPositionSeconds < vid.duration - 2) {
                vid.currentTime = initialPositionSeconds;
              }
            }
          }}
          onTimeUpdate={(e) => {
            const vid = e.currentTarget;
            if (!vid.paused) {
              setIsPlaying((prev) => (prev ? prev : true));
            }
            if (!Number.isFinite(vid.duration) || vid.duration <= 0) return;
            const pct = Math.min(100, Math.round((vid.currentTime / vid.duration) * 100));
            const rounded = Math.round(vid.currentTime);
            setProgress(pct);
            setCurrentSeconds(rounded);
            onTimeChange?.(rounded);
            onProgressUpdate?.(pct, rounded);
          }}
          onPlay={() => {
            setIsPlaying(true);
            setLoadError(null);
            triggerPlayStartOnce();
          }}
          onPlaying={() => {
            setIsPlaying(true);
            setIsBuffering(false);
            setLoadError(null);
            triggerPlayStartOnce();
          }}
          onPause={() => {
            setIsPlaying(false);
            setIsBuffering(false);
          }}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onError={() => {
            const vid = videoRef.current;
            const resumeAt = vid && vid.currentTime > 0 ? vid.currentTime : currentSeconds;
            const now = Date.now();
            // Renouvellement silencieux si l'URL présignée S3 (3 min) a expiré pendant une pause
            if (
              vid &&
              mediaUrl?.startsWith('/api/uploads/') &&
              resumeAt > 0 &&
              now - lastAutoRefreshAtRef.current > 15_000
            ) {
              lastAutoRefreshAtRef.current = now;
              resumeTimeRef.current = resumeAt;
              setIsBuffering(true);
              setLoadError(null);
              vid.load();
              return;
            }
            setIsPlaying(false);
            setIsBuffering(false);
            setLoadError('Impossible de charger la vidéo. Vérifiez votre connexion ou réessayez.');
          }}
          onEnded={() => {
            setIsPlaying(false);
            setIsBuffering(false);
            setProgress(100);
            onProgressUpdate?.(100, totalSeconds);
            onEnded?.();
          }}
          className="absolute inset-0 w-full h-full object-contain bg-black cursor-pointer"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F3833] via-[#0B2B27] to-stone-950 flex items-center justify-center p-6">
          <div className="text-center max-w-md space-y-1.5 opacity-80">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-200/80">
              Cours vidéo
            </p>
            <p className="text-sm sm:text-base font-bold text-white line-clamp-2">
              {title}
            </p>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
        </div>
      )}

      {/* Filigrane dynamique nominatif (dissuasion capture/partage) */}
      <DynamicWatermark theme="dark" />

      {/* Voile de protection anti-capture lors de la perte de focus / PrintScreen */}
      {isScreenShieldActive && (
        <div
          onClick={() => setIsScreenShieldActive(false)}
          className="absolute inset-0 z-30 bg-stone-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-white gap-3 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-[#E75A24]">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold">Lecture protégée en pause</p>
          <p className="text-xs text-stone-300 max-w-sm">
            Pour protéger les cours Téranga S&apos;cool, la vidéo est masquée lorsque la fenêtre perd le focus. Cliquez ici pour reprendre.
          </p>
        </div>
      )}

      {/* Buffering indicator */}
      {isBuffering && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
          <div className="w-14 h-14 rounded-full bg-black/70 text-white flex items-center justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#E75A24]" />
          </div>
        </div>
      )}

      {/* Error overlay */}
      {loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-stone-950/90 p-6 text-center text-white">
          <AlertCircle className="w-9 h-9 text-[#E75A24]" />
          <p className="text-sm font-semibold max-w-md">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              if (videoRef.current) {
                videoRef.current.load();
                videoRef.current.play().catch(() => {});
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Réessayer</span>
          </button>
        </div>
      )}

      {/* Large Center Play Trigger (uniquement en pause) */}
      {!isPlaying && !loadError && !isBuffering && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Lire la vidéo"
          className="absolute inset-0 m-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/90 text-stone-900 flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 hover:bg-white cursor-pointer"
        >
          <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />
        </button>
      )}

      {/* Top Bar inside Player */}
      <div
        className={`absolute top-0 inset-x-0 p-4 sm:p-5 flex items-center justify-between text-white/90 transition-opacity duration-300 pointer-events-none ${
          controlsVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <h3 className="font-bold text-sm sm:text-base drop-shadow-md truncate max-w-lg">
          {title}
        </h3>
        <div className="px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[11px] font-bold border border-white/10">
          {hasRealVideo ? 'HD' : 'Aperçu'}
        </div>
      </div>

      {/* Bottom Controls Bar (masquée pendant la lecture) */}
      <div
        className={`absolute bottom-0 inset-x-0 p-3 sm:p-5 flex flex-col gap-2.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Progress Bar Scrubber */}
        <div
          onClick={handleSeek}
          className="relative w-full h-2 rounded-full bg-white/30 hover:h-3 transition-all cursor-pointer overflow-hidden group/bar"
        >
          <div
            className="h-full bg-[#E75A24] rounded-full relative transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Buttons and Time */}
        <div className="flex items-center justify-between text-white text-xs sm:text-sm">
          {/* Left Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBy(-10)}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors text-white/80 hover:text-white"
              title="Reculer de 10s"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors text-white/80 hover:text-white"
              title="Avancer de 10s"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors text-white/80 hover:text-white"
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>

            {/* Time Indicator */}
            <span className="text-[11px] sm:text-xs font-semibold text-white/90">
              {displayCurrentTime} / {displayDuration}
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 relative">
            {/* Speed Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                className="px-2 py-1 rounded-md text-xs font-bold hover:bg-white/20 text-white/90 transition-colors"
              >
                {speed}x
              </button>
              {showSpeedMenu && (
                <div className="absolute bottom-8 right-0 bg-stone-900 border border-white/10 rounded-xl p-1 shadow-xl flex flex-col gap-1 min-w-[70px]">
                  {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => changeSpeed(s)}
                      className={`text-xs px-2 py-1 rounded-lg text-left font-semibold ${
                        speed === s ? 'bg-[#E75A24] text-white' : 'text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors text-white/80 hover:text-white"
              aria-label="Plein écran"
            >
              {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default VideoPlayer;
