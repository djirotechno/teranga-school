'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { isReligionMatiere } from '@/lib/constants/religion';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Play,
  Video,
} from 'lucide-react';
import type { MatiereDetailApiResponse } from '@/types/pedagogie';

function formatTotalDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return 'Durée à venir';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins.toString().padStart(2, '0')} min` : `${hours}h`;
  }
  return `${totalMinutes} min`;
}

export default function MatiereDetailPage() {
  const params = useParams();
  const rawSlug = decodeURIComponent((params?.matiere as string) || '').trim();
  const slug = rawSlug.toLowerCase();

  const [data, setData] = useState<MatiereDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setNotFound(false);

    (async () => {
      try {
        const res = await fetch(`/api/matieres/${encodeURIComponent(slug)}`, {
          credentials: 'include',
        });
        if (!active) return;
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json: MatiereDetailApiResponse = await res.json();
        if (active) setData(json);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [slug]);

  const handleToggleNotify = async () => {
    if (!data || notifying) return;
    setNotifying(true);
    try {
      const res = await fetch(`/api/matieres/${data.matiere.id}/notify`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return;
      const json = await res.json();
      const isNotified = Boolean(json.isNotified);
      setData((prev) =>
        prev
          ? { ...prev, matiere: { ...prev.matiere, isNotified } }
          : prev
      );
      setToast(
        isNotified
          ? `Vous serez averti(e) dès l’ouverture de ${data.matiere.nom}.`
          : `Alerte désactivée pour ${data.matiere.nom}.`
      );
      setTimeout(() => setToast(null), 3500);
    } finally {
      setNotifying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-12">
        <div className="flex items-center gap-3">
          <Link
            href="/matieres"
            className="p-2.5 rounded-xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-all inline-flex items-center gap-2 text-xs sm:text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Toutes les matières</span>
          </Link>
        </div>
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement du programme de la matière...</span>
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-12">
        <div className="flex items-center gap-3">
          <Link
            href="/matieres"
            className="p-2.5 rounded-xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-all inline-flex items-center gap-2 text-xs sm:text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Toutes les matières</span>
          </Link>
        </div>
        <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900">
            Matière introuvable
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Cette matière n’existe pas encore dans le catalogue Téranga S’cool.
          </p>
          <Link
            href="/matieres"
            className="py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all"
          >
            Retour au catalogue des matières
          </Link>
        </div>
      </div>
    );
  }

  const { matiere, chapitres } = data;
  const isAvailable = matiere.statut === 'disponible';
  const isReligion = isReligionMatiere(matiere);

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-12">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toast}</p>
        </div>
      )}

      {/* Top Navigation */}
      <div className="flex items-center gap-3">
        <Link
          href={isReligion ? '/religion' : '/matieres'}
          className="p-2.5 rounded-xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-all hover:-translate-x-0.5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isReligion ? 'Retour à Religion' : 'Toutes les matières'}</span>
        </Link>
      </div>

      {/* Subject Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex-1">
          <div className="flex items-center flex-wrap gap-2.5">
            <span
              className="text-xs font-semibold px-3 py-1 rounded-full"
              style={{
                backgroundColor: matiere.couleur_bg || '#FBECE2',
                color: matiere.couleur_text || '#C85A2B',
              }}
            >
              {matiere.niveau_cible}
            </span>
            {isAvailable ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Disponible
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300/80">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                Bientôt disponible
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight mt-3">
            {matiere.nom}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-2 max-w-2xl leading-relaxed">
            {matiere.description}
          </p>
        </div>
      </div>

      {/* If available: display chapters list */}
      {isAvailable ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
              Chapitres du programme
            </h2>
            <span className="text-xs text-stone-500 font-medium">
              {chapitres.length} chapitre{chapitres.length > 1 ? 's' : ''}
            </span>
          </div>

          {chapitres.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-stone-200/80 shadow-xs text-stone-500 text-sm">
              Les chapitres de {matiere.nom} sont en cours de publication par nos enseignants.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {chapitres.map((chap, idx) => (
                <Link
                  key={chap.id}
                  href={`/matieres/${matiere.slug}/${chap.slug}`}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 hover:border-[#E75A24]/40 shadow-xs hover:shadow-md transition-all duration-200 flex items-center justify-between gap-4 group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 font-bold flex items-center justify-center shrink-0 group-hover:bg-[#E75A24] group-hover:text-white transition-colors">
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                          {chap.numero}
                        </span>
                        {chap.averageProgress > 0 && (
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            {chap.averageProgress} %
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm sm:text-base text-stone-900 truncate group-hover:text-[#E75A24] transition-colors">
                        {chap.titre}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Video className="w-3.5 h-3.5" />
                          {chap.videosCount} vidéo{chap.videosCount > 1 ? 's' : ''}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTotalDuration(chap.totalDurationSeconds)}
                        </span>
                        {chap.documentsCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5" />
                              {chap.documentsCount} fiche{chap.documentsCount > 1 ? 's' : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-8 h-8 rounded-full bg-stone-100 group-hover:bg-[#E75A24] group-hover:text-white flex items-center justify-center transition-all text-stone-600">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Coming soon subject display */
        <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-stone-200/80 shadow-xs flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
          <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/70 shadow-xs">
            <Clock className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900">
              {matiere.nom} sera bientôt disponible !
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-md">
              Nos équipes pédagogiques et professeurs partenaires finalisent les cours vidéo, fiches résumées et exercices d&apos;entraînement pour ce programme.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3 w-full justify-center">
            <button
              type="button"
              disabled={notifying}
              onClick={handleToggleNotify}
              className={`py-3 px-5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 border transition-all ${
                matiere.isNotified
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-[#0F3833] text-white border-[#0F3833] hover:bg-[#184540]'
              }`}
            >
              {matiere.isNotified ? (
                <>
                  <BellRing className="w-4 h-4" />
                  <span>Alerte activée</span>
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4" />
                  <span>M&apos;avertir à la sortie</span>
                </>
              )}
            </button>
            <Link
              href="/matieres"
              className="py-3 px-6 rounded-xl font-bold text-xs sm:text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all text-center"
            >
              Découvrir les cours disponibles
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
