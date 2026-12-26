import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  ExternalLink,
  GraduationCap,
  PlayCircle,
  Users,
} from 'lucide-react';
import HomeNavbar from '@/components/layout/HomeNavbar';

export const metadata: Metadata = {
  title: "Nos enseignants — Téranga S'cool",
  description:
    "Découvrez en vidéo l'équipe pédagogique passionnée de Téranga S'cool qui accompagne les élèves vers la réussite.",
};

interface TeacherVideoItem {
  id: string;
  youtubeId: string;
  title: string;
  subtitle: string;
}

const TEACHER_VIDEOS: TeacherVideoItem[] = [
  {
    id: 'video-1',
    youtubeId: '3j-BmkzoPDQ',
    title: 'Présentation enseignant 1',
    subtitle: "Découvrez la méthode et l'accompagnement sur Téranga S'cool.",
  },
  {
    id: 'video-2',
    youtubeId: 'bxPlwZBsnmc',
    title: 'Présentation enseignant 2',
    subtitle: "Des explications claires et structurées pour réussir au Bac.",
  },
  {
    id: 'video-3',
    youtubeId: 'CiEuapCmv5Q',
    title: 'Présentation enseignant 3',
    subtitle: "Un suivi proche des élèves pour progresser sereinement.",
  },
];

export default function NosEnseignantsPage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#FCFBF8] text-[#0B1E47] flex flex-col">
      {/* Rubans courbes décoratifs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 600 320"
          fill="none"
          preserveAspectRatio="none"
          className="absolute top-12 -left-12 w-[360px] sm:w-[540px] h-[220px] sm:h-[300px]"
        >
          <path d="M -20,160 C 80,60 220,18 460,8 L -20,8 Z" fill="#007A3D" />
          <path
            d="M -20,188 C 88,78 232,26 485,12"
            stroke="#FDB813"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>

        <svg
          viewBox="0 0 600 340"
          fill="none"
          preserveAspectRatio="none"
          className="absolute -bottom-6 -right-10 w-[340px] sm:w-[560px] h-[220px] sm:h-[310px]"
        >
          <path
            d="M 140,340 C 350,310 510,210 610,60 L 610,340 Z"
            fill="#FFD21E"
          />
          <path
            d="M 240,340 C 415,318 540,248 615,155 L 615,340 Z"
            fill="#007A3D"
          />
        </svg>
      </div>

      <HomeNavbar />

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
        {/* En-tête */}
        <section className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FEF0C3] text-[#0B1E47] text-xs font-bold shadow-2xs">
            <Users className="w-3.5 h-3.5" />
            <span>Équipe pédagogique</span>
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0B1E47]">
            Nos enseignants en vidéo
          </h1>
          <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
            Rencontrez les professeurs passionnés qui conçoivent nos cours, corrigent vos
            exercices et vous accompagnent au quotidien sur Téranga S&apos;cool.
          </p>
        </section>

        {/* Grille des vidéos YouTube */}
        <section
          aria-label="Vidéos de présentation de nos enseignants"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {TEACHER_VIDEOS.map((video) => (
            <article
              key={video.id}
              className="bg-white/95 backdrop-blur-xs rounded-3xl p-3 sm:p-4 border border-stone-200/80 shadow-[0_12px_36px_-18px_rgba(11,30,71,0.18)] flex flex-col gap-3.5"
            >
              <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-stone-950 shadow-inner">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
                  title={video.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>

              <div className="px-1.5 pb-1 flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24]">
                    <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Vidéo YouTube</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E47] leading-snug">
                    {video.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                    {video.subtitle}
                  </p>
                </div>

                <a
                  href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Regarder sur YouTube"
                  className="p-2 rounded-xl bg-stone-100 hover:bg-[#FEF0C3] text-stone-600 hover:text-[#0B1E47] transition-colors shrink-0 mt-1"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </article>
          ))}
        </section>

        {/* CTA rejoindre la plateforme */}
        <section className="rounded-3xl bg-[#0F3833] text-white p-6 sm:p-8 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FDB813] text-xs font-bold">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>1re vidéo de chaque chapitre offerte</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Prêt à apprendre avec nos enseignants ?
            </h2>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl">
              Crée ton compte gratuitement et accède aux cours vidéo, exercices corrigés et
              échanges directs avec nos professeurs.
            </p>
          </div>

          <Link
            href="/connexion?next=/accueil"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#FDB813] hover:bg-[#EEA907] text-[#0B1E47] text-sm font-extrabold shadow-md transition-colors shrink-0"
          >
            <span>Commencer maintenant</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </main>
    </div>
  );
}
