'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Send,
  Mic,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import AudioRecorder from '@/components/media/AudioRecorder';
import AudioPlayer from '@/components/media/AudioPlayer';
import { getMatiereTagClasses, normalizeMatiereTag } from '@/lib/utils/formatters';

interface MatiereRef {
  id: string;
  nom: string;
}

interface ChapitreRef {
  id: string;
  matiere_id: string;
  numero: string;
  titre: string;
}

export default function NouveauMessageForumPage() {
  const router = useRouter();
  const [matieres, setMatieres] = useState<MatiereRef[]>([]);
  const [chapitres, setChapitres] = useState<ChapitreRef[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('Général');
  const [title, setTitle] = useState('');
  const [chapitreId, setChapitreId] = useState('');
  const [content, setContent] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/forum', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})) as Promise<{ matieres?: MatiereRef[]; chapitres?: ChapitreRef[] }>,
      fetch('/api/matieres', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})) as Promise<{ matieres?: Array<{ id: string; nom: string }> }>,
    ]).then(([forumJson, matJson]) => {
      if (!active) return;
      const dynamicMatieres: MatiereRef[] =
        Array.isArray(matJson.matieres) && matJson.matieres.length > 0
          ? matJson.matieres.map((m) => ({ id: m.id, nom: m.nom }))
          : forumJson.matieres ?? [];
      setMatieres(dynamicMatieres);
      if (dynamicMatieres.length > 0) {
        setSelectedTag((prev) =>
          prev === 'Général' ? normalizeMatiereTag(dynamicMatieres[0].nom) : prev
        );
      }
      setChapitres(forumJson.chapitres ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const matiereOptions = useMemo(() => {
    const tags: string[] = [];
    for (const m of matieres) {
      const t = normalizeMatiereTag(m.nom);
      if (t && t !== 'Général' && !tags.includes(t)) {
        tags.push(t);
      }
    }
    return [
      ...tags.map((tag) => ({
        id: tag,
        label: tag,
        activeClass: getMatiereTagClasses(tag),
      })),
      {
        id: 'Général',
        label: 'Autre / Général',
        activeClass: 'bg-stone-200 text-stone-800 border-stone-300',
      },
    ];
  }, [matieres]);

  const matchedMatiere = useMemo(() => {
    if (selectedTag === 'Général') return null;
    return matieres.find((m) => normalizeMatiereTag(m.nom) === selectedTag) ?? null;
  }, [matieres, selectedTag]);

  const availableChapitres = useMemo(() => {
    if (!matchedMatiere) return [];
    return chapitres.filter((c) => c.matiere_id === matchedMatiere.id);
  }, [chapitres, matchedMatiere]);

  useEffect(() => {
    setChapitreId('');
  }, [selectedTag]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (title.trim().length < 5) {
      setErrorMsg('Le titre doit comporter au moins 5 caractères.');
      return;
    }

    if (!content.trim() && !recordedAudio) {
      setErrorMsg(
        'Veuillez décrire votre question par texte ou enregistrer une note vocale.'
      );
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          matiere_id: matchedMatiere?.id ?? null,
          chapitre_id: chapitreId || null,
          titre: title.trim(),
          contenu: content.trim() || null,
          audio_url: recordedAudio?.url ?? null,
          audio_duration: recordedAudio?.durationSeconds ?? null,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(json.error ?? 'Impossible de publier votre question.');
        return;
      }

      setSubmitted(true);
      setTimeout(() => {
        if (json.id) {
          router.push(`/forum/${json.id}`);
        } else {
          router.push('/forum');
        }
      }, 900);
    } catch {
      setErrorMsg('Erreur réseau lors de la publication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto w-full pb-14">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <Link
          href="/forum"
          className="p-2.5 rounded-2xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-colors"
          title="Retour au forum"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Poser une question
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Partage ta question par écrit ou à l&apos;oral avec les professeurs et les élèves
          </p>
        </div>
      </div>

      {submitted ? (
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs text-center flex flex-col items-center justify-center gap-3">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-stone-900">Question publiée !</h2>
          <p className="text-sm text-stone-500">
            Redirection vers ta discussion en cours...
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-5"
        >
          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs sm:text-sm text-red-800 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Matière */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
              Matière concernée <span className="text-[#E75A24]">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {matiereOptions.map((mat) => {
                const isSelected = selectedTag === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => setSelectedTag(mat.id)}
                    className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all text-center cursor-pointer ${
                      isSelected
                        ? `${mat.activeClass} shadow-xs ring-2 ring-current/20`
                        : 'bg-stone-50 border-stone-200/80 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {mat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Titre */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="title"
              className="text-xs font-bold uppercase tracking-wider text-stone-700"
            >
              Titre de ta question <span className="text-[#E75A24]">*</span>
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex : Comment structurer l'antithèse dans un plan dialectique ?"
              className="w-full px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 placeholder-stone-400 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:ring-2 focus:ring-[#E75A24]/10 focus:outline-none transition-all"
            />
          </div>

          {/* Chapitre */}
          {availableChapitres.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="chapter"
                className="text-xs font-bold uppercase tracking-wider text-stone-700"
              >
                Chapitre concerné{' '}
                <span className="text-stone-400 font-normal lowercase">
                  (optionnel)
                </span>
              </label>
              <select
                id="chapter"
                value={chapitreId}
                onChange={(e) => setChapitreId(e.target.value)}
                className="w-full px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:ring-2 focus:ring-[#E75A24]/10 focus:outline-none transition-all"
              >
                <option value="">-- Aucun chapitre spécifique --</option>
                {availableChapitres.map((chap) => (
                  <option key={chap.id} value={chap.id}>
                    {chap.numero} — {chap.titre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Contenu */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="content"
              className="text-xs font-bold uppercase tracking-wider text-stone-700"
            >
              Détaille ta question{' '}
              {!recordedAudio && <span className="text-[#E75A24]">*</span>}
              {recordedAudio && (
                <span className="text-stone-400 font-normal lowercase">
                  (optionnel avec note vocale)
                </span>
              )}
            </label>
            <textarea
              id="content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Explique précisément ce que tu n'as pas compris, la phrase du texte qui te bloque ou la méthode sur laquelle tu as un doute..."
              className="w-full p-4 bg-[#F8F5EE] focus:bg-white text-stone-900 placeholder-stone-400 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:ring-2 focus:ring-[#E75A24]/10 focus:outline-none resize-none transition-all leading-relaxed"
            />
          </div>

          {/* Vocal */}
          <div className="flex flex-col gap-2 pt-2 border-t border-stone-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
                <Mic className="w-3.5 h-3.5 text-[#E75A24]" />
                <span>
                  Message vocal{' '}
                  <span className="text-stone-400 font-normal lowercase">
                    (optionnel)
                  </span>
                </span>
              </div>
              <span className="text-[11px] text-stone-500">
                Wolof ou Français · max 5 min
              </span>
            </div>

            {isRecording ? (
              <AudioRecorder
                prefix="forum"
                onSendAudio={(dur, audioUrl, durationSeconds) => {
                  if (audioUrl) {
                    setRecordedAudio({
                      url: audioUrl,
                      formattedDuration: dur,
                      durationSeconds:
                        durationSeconds && durationSeconds > 0
                          ? durationSeconds
                          : 1,
                    });
                    setErrorMsg(null);
                  }
                  setIsRecording(false);
                }}
                onCancel={() => setIsRecording(false)}
              />
            ) : recordedAudio ? (
              <div className="p-3 bg-[#EAF7EE] border border-[#CEEFD8] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <AudioPlayer
                    src={recordedAudio.url}
                    duration={recordedAudio.formattedDuration}
                    className="flex-1"
                  />
                  <span className="text-xs text-emerald-800 font-medium hidden sm:inline shrink-0">
                    Note vocale enregistrée ({recordedAudio.formattedDuration})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRecordedAudio(null)}
                  className="p-2 text-stone-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors self-end sm:self-auto"
                  title="Supprimer la note vocale"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsRecording(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] rounded-2xl border border-dashed border-stone-300 hover:border-[#F4DACB] text-xs sm:text-sm font-semibold transition-all group cursor-pointer"
              >
                <div className="w-7 h-7 rounded-xl bg-white shadow-2xs flex items-center justify-center text-[#E75A24] group-hover:scale-110 transition-transform">
                  <Mic className="w-4 h-4" />
                </div>
                <span>Enregistrer une note vocale pour expliquer à l&apos;oral</span>
              </button>
            )}
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
            <Link
              href="/forum"
              className="px-5 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:text-stone-900 hover:bg-stone-50 font-semibold text-sm transition-colors"
            >
              Annuler
            </Link>

            <button
              type="submit"
              disabled={isSubmitting || isRecording}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#E75A24] hover:bg-[#D04D1B] disabled:opacity-50 text-white rounded-xl font-bold text-sm shadow-xs hover:shadow-md transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{isSubmitting ? 'Publication...' : 'Publier ma question'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
