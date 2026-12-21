'use client';

import React, { useEffect } from 'react';
import { Mic, Send, X, Loader2, AlertCircle, RotateCcw } from 'lucide-react';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';

interface AudioRecorderProps {
  onSendAudio: (duration: string, audioUrl?: string, durationSeconds?: number) => void;
  onCancel: () => void;
  prefix?: string;
  confirmLabel?: string;
  className?: string;
}

export function AudioRecorder({
  onSendAudio,
  onCancel,
  prefix = 'vocaux',
  confirmLabel = 'Envoyer le vocal',
  className = '',
}: AudioRecorderProps) {
  const {
    isRecording,
    isUploading,
    formattedDuration,
    error,
    startRecording,
    stopAndUpload,
    cancelRecording,
  } = useAudioRecorder({ prefix });

  useEffect(() => {
    void startRecording();
    return () => {
      cancelRecording();
    };
  }, [startRecording, cancelRecording]);

  const handleFinish = async () => {
    const result = await stopAndUpload();
    if (result) {
      onSendAudio(result.formattedDuration, result.url, result.durationSeconds);
    }
  };

  const handleCancel = () => {
    cancelRecording();
    onCancel();
  };

  if (error) {
    return (
      <div
        className={`p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{error}</span>
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réessayer</span>
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1.5 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`p-3.5 bg-red-50/70 border border-red-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center">
          {isRecording && (
            <span className="w-3.5 h-3.5 rounded-full bg-red-500 animate-ping absolute" />
          )}
          <span
            className={`w-3.5 h-3.5 rounded-full relative ${
              isUploading ? 'bg-amber-500' : 'bg-red-600'
            }`}
          />
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-red-700">
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
              <span className="text-stone-700">Envoi de la note vocale...</span>
            </>
          ) : (
            <>
              <Mic className="w-4 h-4 text-red-600" />
              <span>Enregistrement en cours...</span>
              <span className="font-mono bg-red-100 px-2 py-0.5 rounded-md text-red-900 font-bold">
                {formattedDuration}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        <button
          type="button"
          disabled={isUploading || !isRecording}
          onClick={handleFinish}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-60"
        >
          {isUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>{confirmLabel}</span>
        </button>

        <button
          type="button"
          disabled={isUploading}
          onClick={handleCancel}
          className="p-1.5 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 transition-colors disabled:opacity-40"
          aria-label="Annuler l'enregistrement"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default AudioRecorder;
