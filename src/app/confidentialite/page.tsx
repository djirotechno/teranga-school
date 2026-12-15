import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import Logo from '@/components/ui/Logo';

export const metadata: Metadata = {
  title: "Politique de confidentialité · Téranga S'cool",
  description:
    "Politique de confidentialité et gestion des données personnelles de la plateforme éducative Téranga S'cool.",
};

export default function ConfidentialitePage() {
  return (
    <div className="min-h-screen bg-[#F8F5EE] text-stone-800 py-8 sm:py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Logo size="sm" textVariant="dark" href="/" />
          <Link
            href="/connexion"
            className="px-4 py-2 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            Connexion
          </Link>
        </div>

        <article className="bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-10 shadow-xs space-y-6">
          <header className="pb-5 border-b border-stone-100">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
              Politique de confidentialité
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-1.5">
              Dernière mise à jour : 2026 · Plateforme éducative Téranga S&apos;cool
            </p>
          </header>

          <section className="space-y-2.5 text-sm leading-relaxed text-stone-700">
            <h2 className="text-base sm:text-lg font-bold text-[#111827]">
              1. Données collectées
            </h2>
            <p>
              Dans le cadre de l&apos;utilisation de <strong>Téranga S&apos;cool</strong>, nous collectons
              uniquement les données nécessaires au fonctionnement pédagogique et à la gestion de votre compte :
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Identité et contact : nom complet, numéro de téléphone (+221), adresse e-mail (optionnelle).</li>
              <li>Informations scolaires : niveau, série, ville et établissement (facultatifs).</li>
              <li>Activité pédagogique : progression dans les cours, exercices rendus, notes, messages sur le forum et messagerie directe avec les enseignants (texte, notes vocales, pièces jointes).</li>
              <li>Abonnement : formule choisie, statut d&apos;accès et référence de transaction (Wave / Orange Money via PayDunya). Aucune donnée bancaire ou code secret mobile money n&apos;est stocké sur nos serveurs.</li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-stone-700">
            <h2 className="text-base sm:text-lg font-bold text-[#111827]">
              2. Finalité et utilisation
            </h2>
            <p>
              Vos données sont utilisées exclusivement pour : fournir l&apos;accès aux cours vidéo et
              fascicules PDF, assurer le suivi personnalisé par les enseignants, gérer votre abonnement,
              modérer les échanges communautaires et vous envoyer des notifications pédagogiques.
            </p>
            <p>
              <strong>Téranga S&apos;cool ne vend et ne loue jamais vos données personnelles à des tiers.</strong>
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-stone-700">
            <h2 className="text-base sm:text-lg font-bold text-[#111827]">
              3. Permissions de l&apos;application (microphone, fichiers, notifications)
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Microphone</strong> : utilisé uniquement lorsque vous choisissez d&apos;enregistrer une note vocale sur le forum, dans un commentaire de cours ou dans la messagerie.</li>
              <li><strong>Fichiers / Photos</strong> : utilisé uniquement lorsque vous déposez une copie d&apos;exercice, une pièce jointe ou une photo de profil.</li>
              <li><strong>Notifications</strong> : facultatives, utilisées pour vous alerter d&apos;une réponse d&apos;enseignant, d&apos;un exercice corrigé ou d&apos;une mise à jour d&apos;abonnement.</li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-stone-700">
            <h2 className="text-base sm:text-lg font-bold text-[#111827]">
              4. Sécurité et conservation
            </h2>
            <p>
              Les communications sont chiffrées en HTTPS, les mots de passe sont hachés de manière
              sécurisée et l&apos;accès aux données est strictement cloisonné par rôle (élève, enseignant,
              administrateur). Les données sont conservées tant que votre compte reste actif.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-stone-700">
            <h2 className="text-base sm:text-lg font-bold text-[#111827]">
              5. Vos droits et suppression de compte
            </h2>
            <p>
              Conformément aux réglementations en vigueur sur la protection des données personnelles,
              vous pouvez à tout moment consulter ou rectifier vos informations depuis votre espace
              <strong> Mon compte</strong>.
            </p>
            <p>
              Pour demander la <strong>suppression définitive de votre compte et de vos données</strong>,
              contactez notre équipe support à{' '}
              <a
                href="mailto:support@terangascool.com"
                className="font-semibold text-[#E75A24] hover:underline"
              >
                support@terangascool.com
              </a>{' '}
              en précisant votre numéro de téléphone ou l&apos;identifiant de votre compte. La suppression
              est traitée sous 7 jours ouvrés.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
