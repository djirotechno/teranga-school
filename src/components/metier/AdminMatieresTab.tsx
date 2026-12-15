'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  BookMarked,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface AdminSousChapitre {
  id: string;
  chapitre_id: string;
  numero: string;
  titre: string;
  slug: string;
  objectif: string;
  ordre: number;
}

interface AdminChapitre {
  id: string;
  matiere_id: string;
  numero: string;
  titre: string;
  slug: string;
  objectif: string;
  niveau: string;
  serie: string | null;
  ordre: number;
  sous_chapitres: AdminSousChapitre[];
}

interface AdminMatiere {
  id: string;
  nom: string;
  slug: string;
  description: string;
  niveau_cible: string;
  couleur_bg: string;
  couleur_text: string;
  couleur_border: string;
  statut: 'disponible' | 'bientot_disponible';
  ordre: number;
  chapitres: AdminChapitre[];
}

const COLOR_PRESETS = [
  { label: 'Pêche / Terracotta', bg: '#FBECE2', text: '#C85A2B', border: '#F4DACB' },
  { label: 'Vert sauge', bg: '#EBF4EE', text: '#236B48', border: '#D1E7D8' },
  { label: 'Lavande', bg: '#F0EDFA', text: '#6644B8', border: '#DFD8F5' },
  { label: 'Bleu académique', bg: '#E6F0FA', text: '#1D63B8', border: '#CCE0F5' },
  { label: 'Ambre / Sciences', bg: '#FEF3E2', text: '#B86B1D', border: '#FBE3BE' },
  { label: 'Émeraude / SVT', bg: '#E6F7F2', text: '#0F6E56', border: '#C2EBDD' },
];

interface AdminMatieresTabProps {
  onNotify: (text: string, error?: boolean) => void;
}

export function AdminMatieresTab({ onNotify }: AdminMatieresTabProps) {
  const [matieres, setMatieres] = useState<AdminMatiere[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal matière (création ou édition)
  const [isMatiereModalOpen, setIsMatiereModalOpen] = useState(false);
  const [editingMatiere, setEditingMatiere] = useState<AdminMatiere | null>(null);
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [niveauCible, setNiveauCible] = useState('Terminale L & S');
  const [statut, setStatut] = useState<'disponible' | 'bientot_disponible'>('disponible');
  const [ordre, setOrdre] = useState(1);
  const [couleurBg, setCouleurBg] = useState(COLOR_PRESETS[0].bg);
  const [couleurText, setCouleurText] = useState(COLOR_PRESETS[0].text);
  const [couleurBorder, setCouleurBorder] = useState(COLOR_PRESETS[0].border);

  // Modal chapitre (création ou édition)
  const [chapitreMatiere, setChapitreMatiere] = useState<AdminMatiere | null>(null);
  const [editingChapitre, setEditingChapitre] = useState<AdminChapitre | null>(null);
  const [chapNumero, setChapNumero] = useState('Chapitre 01');
  const [chapTitre, setChapTitre] = useState('');
  const [chapObjectif, setChapObjectif] = useState('');
  const [chapNiveau, setChapNiveau] = useState('Terminale');
  const [chapOrdre, setChapOrdre] = useState(1);

  // Modal sous-chapitre (création ou édition)
  const [sousChapParent, setSousChapParent] = useState<{
    matiereId: string;
    chapitre: AdminChapitre;
  } | null>(null);
  const [editingSousChapitre, setEditingSousChapitre] = useState<AdminSousChapitre | null>(null);
  const [scNumero, setScNumero] = useState('1.1');
  const [scTitre, setScTitre] = useState('');
  const [scObjectif, setScObjectif] = useState('');
  const [scOrdre, setScOrdre] = useState(1);

  const loadMatieres = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/matieres', {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? 'Impossible de charger les matières.', true);
        return;
      }
      setMatieres((json.matieres as AdminMatiere[]) ?? []);
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadMatieres();
  }, [loadMatieres]);

  const openCreateMatiere = () => {
    setEditingMatiere(null);
    setNom('');
    setDescription('');
    setNiveauCible('Terminale L & S');
    setStatut('disponible');
    setOrdre(matieres.length + 1);
    const preset = COLOR_PRESETS[matieres.length % COLOR_PRESETS.length];
    setCouleurBg(preset.bg);
    setCouleurText(preset.text);
    setCouleurBorder(preset.border);
    setIsMatiereModalOpen(true);
  };

  const openEditMatiere = (m: AdminMatiere) => {
    setEditingMatiere(m);
    setNom(m.nom);
    setDescription(m.description);
    setNiveauCible(m.niveau_cible);
    setStatut(m.statut);
    setOrdre(m.ordre);
    setCouleurBg(m.couleur_bg);
    setCouleurText(m.couleur_text);
    setCouleurBorder(m.couleur_border);
    setIsMatiereModalOpen(true);
  };

  const handleSaveMatiere = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim()) return;
    setSaving(true);
    try {
      const method = editingMatiere ? 'PATCH' : 'POST';
      const payload = editingMatiere
        ? {
            id: editingMatiere.id,
            nom: nom.trim(),
            description: description.trim(),
            niveau_cible: niveauCible.trim(),
            couleur_bg: couleurBg,
            couleur_text: couleurText,
            couleur_border: couleurBorder,
            statut,
            ordre,
          }
        : {
            nom: nom.trim(),
            description: description.trim(),
            niveau_cible: niveauCible.trim(),
            couleur_bg: couleurBg,
            couleur_text: couleurText,
            couleur_border: couleurBorder,
            statut,
            ordre,
          };

      const res = await fetch('/api/admin/matieres', {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? 'Enregistrement impossible.', true);
        return;
      }

      onNotify(
        editingMatiere
          ? `Matière « ${nom.trim()} » mise à jour.`
          : `Matière « ${nom.trim()} » créée avec succès.`
      );
      setIsMatiereModalOpen(false);
      await loadMatieres();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMatiere = async (m: AdminMatiere) => {
    if (!window.confirm(`Supprimer définitivement la matière « ${m.nom} » et ses chapitres ?`)) {
      return;
    }
    const res = await fetch('/api/admin/matieres', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id: m.id }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(json.error ?? 'Suppression impossible.', true);
      return;
    }
    onNotify(`Matière « ${m.nom} » supprimée.`);
    await loadMatieres();
  };

  const openCreateChapitre = (m: AdminMatiere) => {
    const nextNum = m.chapitres.length + 1;
    setEditingChapitre(null);
    setChapitreMatiere(m);
    setChapNumero(`Chapitre ${String(nextNum).padStart(2, '0')}`);
    setChapTitre('');
    setChapObjectif('');
    setChapNiveau('Terminale');
    setChapOrdre(nextNum);
  };

  const openEditChapitre = (m: AdminMatiere, ch: AdminChapitre) => {
    setEditingChapitre(ch);
    setChapitreMatiere(m);
    setChapNumero(ch.numero);
    setChapTitre(ch.titre);
    setChapObjectif(ch.objectif ?? '');
    setChapNiveau(ch.niveau || 'Terminale');
    setChapOrdre(ch.ordre || 1);
  };

  const handleSaveChapitre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapitreMatiere || !chapTitre.trim()) return;
    setSaving(true);
    try {
      const isEditing = Boolean(editingChapitre);
      const res = await fetch('/api/admin/chapitres', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          isEditing
            ? {
                id: editingChapitre!.id,
                numero: chapNumero.trim(),
                titre: chapTitre.trim(),
                objectif: chapObjectif.trim(),
                niveau: chapNiveau,
                ordre: chapOrdre,
              }
            : {
                matiere_id: chapitreMatiere.id,
                numero: chapNumero.trim(),
                titre: chapTitre.trim(),
                objectif: chapObjectif.trim(),
                niveau: chapNiveau,
                ordre: chapOrdre,
              }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(
          json.error ??
            (isEditing ? 'Impossible de modifier le chapitre.' : 'Impossible de créer le chapitre.'),
          true
        );
        return;
      }
      onNotify(
        isEditing
          ? `Chapitre « ${chapTitre.trim()} » mis à jour.`
          : `Chapitre « ${chapTitre.trim()} » ajouté à ${chapitreMatiere.nom}.`
      );
      setExpandedId(chapitreMatiere.id);
      setChapitreMatiere(null);
      setEditingChapitre(null);
      await loadMatieres();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteChapitre = async (chap: AdminChapitre) => {
    if (!window.confirm(`Supprimer le chapitre « ${chap.titre} » ?`)) return;
    const res = await fetch('/api/admin/chapitres', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id: chap.id }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(json.error ?? 'Suppression impossible.', true);
      return;
    }
    onNotify(`Chapitre « ${chap.titre} » supprimé.`);
    await loadMatieres();
  };

  const openCreateSousChapitre = (m: AdminMatiere, ch: AdminChapitre) => {
    const nextNum = (ch.sous_chapitres?.length ?? 0) + 1;
    setEditingSousChapitre(null);
    setSousChapParent({ matiereId: m.id, chapitre: ch });
    setScNumero(`${ch.ordre || 1}.${nextNum}`);
    setScTitre('');
    setScObjectif('');
    setScOrdre(nextNum);
  };

  const openEditSousChapitre = (
    m: AdminMatiere,
    ch: AdminChapitre,
    sc: AdminSousChapitre
  ) => {
    setEditingSousChapitre(sc);
    setSousChapParent({ matiereId: m.id, chapitre: ch });
    setScNumero(sc.numero);
    setScTitre(sc.titre);
    setScObjectif(sc.objectif ?? '');
    setScOrdre(sc.ordre || 1);
  };

  const handleSaveSousChapitre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sousChapParent || !scTitre.trim()) return;
    setSaving(true);
    try {
      const isEditing = Boolean(editingSousChapitre);
      const res = await fetch('/api/admin/sous-chapitres', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          isEditing
            ? {
                id: editingSousChapitre!.id,
                numero: scNumero.trim(),
                titre: scTitre.trim(),
                objectif: scObjectif.trim(),
                ordre: scOrdre,
              }
            : {
                chapitre_id: sousChapParent.chapitre.id,
                numero: scNumero.trim(),
                titre: scTitre.trim(),
                objectif: scObjectif.trim(),
                ordre: scOrdre,
              }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(
          json.error ??
            (isEditing
              ? 'Impossible de modifier le sous-chapitre.'
              : 'Impossible de créer le sous-chapitre.'),
          true
        );
        return;
      }
      onNotify(
        isEditing
          ? `Sous-chapitre « ${scTitre.trim()} » mis à jour.`
          : `Sous-chapitre « ${scTitre.trim()} » ajouté à ${sousChapParent.chapitre.titre}.`
      );
      setExpandedId(sousChapParent.matiereId);
      setSousChapParent(null);
      setEditingSousChapitre(null);
      await loadMatieres();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSousChapitre = async (sc: AdminSousChapitre) => {
    if (!window.confirm(`Supprimer le sous-chapitre « ${sc.titre} » ?`)) return;
    const res = await fetch('/api/admin/sous-chapitres', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id: sc.id }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(json.error ?? 'Suppression impossible.', true);
      return;
    }
    onNotify(`Sous-chapitre « ${sc.titre} » supprimé.`);
    await loadMatieres();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0F3833]">
            Catalogue des matières & chapitres ({matieres.length})
          </h2>
          <p className="text-xs text-stone-500">
            Ajoutez de nouvelles matières au programme et structurez leurs chapitres pour les enseignants.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateMatiere}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle matière</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des matières...</span>
          </div>
        ) : matieres.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <BookMarked className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm text-stone-500">Aucune matière enregistrée pour le moment.</p>
            <button
              type="button"
              onClick={openCreateMatiere}
              className="px-4 py-2 rounded-xl bg-[#0F3833] text-white text-xs font-semibold hover:bg-[#184540]"
            >
              Créer la première matière
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {matieres.map((m) => {
              const isExpanded = expandedId === m.id;
              return (
                <div key={m.id} className="p-4 sm:p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className="px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border"
                        style={{
                          backgroundColor: m.couleur_bg,
                          color: m.couleur_text,
                          borderColor: m.couleur_border,
                        }}
                      >
                        #{m.ordre}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <h3 className="font-bold text-stone-900 text-sm sm:text-base">{m.nom}</h3>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                              m.statut === 'disponible'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                : 'bg-amber-50 text-amber-800 border-amber-200/80'
                            }`}
                          >
                            {m.statut === 'disponible' ? 'Disponible' : 'Bientôt disponible'}
                          </span>
                          <span className="text-[11px] font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                            {m.niveau_cible}
                          </span>
                        </div>
                        {m.description && (
                          <p className="text-xs text-stone-500 mt-1 line-clamp-2">{m.description}</p>
                        )}
                        <p className="text-[11px] text-stone-400 mt-1">
                          Slug : <code className="text-stone-600">{m.slug}</code> · {m.chapitres.length}{' '}
                          chapitre(s)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : m.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Chapitres ({m.chapitres.length})</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateChapitre(m)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-semibold"
                        title="Ajouter un chapitre"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Chapitre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditMatiere(m)}
                        className="p-2 rounded-xl text-stone-400 hover:text-[#0F3833] hover:bg-stone-100 transition-colors"
                        title="Modifier cette matière"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatiere(m)}
                        className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Supprimer cette matière"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-3 border-t border-stone-100 pl-0 sm:pl-12 space-y-2">
                      {m.chapitres.length === 0 ? (
                        <p className="text-xs text-stone-400 italic">
                          Aucun chapitre dans cette matière. Cliquez sur « + Chapitre » pour en créer un.
                        </p>
                      ) : (
                        m.chapitres.map((ch) => (
                          <div
                            key={ch.id}
                            className="rounded-xl bg-[#FAF8F4] border border-stone-200/70 overflow-hidden"
                          >
                            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-semibold text-stone-800 truncate">
                                  <span className="text-[#E75A24] mr-1.5">{ch.numero} ·</span>
                                  {ch.titre}
                                </p>
                                <p className="text-[11px] text-stone-500">
                                  {ch.niveau}
                                  {ch.sous_chapitres?.length > 0
                                    ? ` · ${ch.sous_chapitres.length} sous-chapitre(s)`
                                    : ''}
                                  {ch.objectif ? ` · ${ch.objectif}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openCreateSousChapitre(m, ch)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#0F3833] text-[#0F3833] hover:text-white border border-stone-200 text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Ajouter un sous-chapitre"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span className="hidden sm:inline">Sous-chapitre</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditChapitre(m, ch)}
                                  className="p-1.5 rounded-lg text-stone-400 hover:text-[#0F3833] hover:bg-stone-200/70 transition-colors cursor-pointer"
                                  title="Modifier ce chapitre"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteChapitre(ch)}
                                  className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  title="Supprimer ce chapitre"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {ch.sous_chapitres && ch.sous_chapitres.length > 0 && (
                              <div className="border-t border-stone-200/60 bg-white/70 px-3.5 py-2 space-y-1.5 pl-6 sm:pl-8">
                                {ch.sous_chapitres.map((sc) => (
                                  <div
                                    key={sc.id}
                                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-stone-200/60"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-stone-800 truncate">
                                        <span className="text-[#0F3833] mr-1.5">{sc.numero} ·</span>
                                        {sc.titre}
                                      </p>
                                      {sc.objectif && (
                                        <p className="text-[11px] text-stone-500 truncate">
                                          {sc.objectif}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => openEditSousChapitre(m, ch, sc)}
                                        className="p-1 rounded-md text-stone-400 hover:text-[#0F3833] hover:bg-stone-100 transition-colors cursor-pointer"
                                        title="Modifier ce sous-chapitre"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSousChapitre(sc)}
                                        className="p-1 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                        title="Supprimer ce sous-chapitre"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale Création / Édition Matière */}
      {isMatiereModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#0F3833]">
                {editingMatiere ? 'Modifier la matière' : 'Nouvelle matière'}
              </h3>
              <button
                type="button"
                onClick={() => setIsMatiereModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMatiere} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nom de la matière *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Ex. Mathématiques, SVT, Anglais..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description courte
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Programme officiel de Terminale, exercices corrigés et annales du Bac..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Niveau cible
                  </label>
                  <input
                    type="text"
                    required
                    value={niveauCible}
                    onChange={(e) => setNiveauCible(e.target.value)}
                    placeholder="Terminale L & S"
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={statut}
                    onChange={(e) =>
                      setStatut(e.target.value as 'disponible' | 'bientot_disponible')
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="disponible">Disponible</option>
                    <option value="bientot_disponible">Bientôt disponible</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Palette de couleur Téranga
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const selected = couleurBg === preset.bg && couleurText === preset.text;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setCouleurBg(preset.bg);
                          setCouleurText(preset.text);
                          setCouleurBorder(preset.border);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border text-left transition-all ${
                          selected ? 'ring-2 ring-[#E75A24] ring-offset-1' : 'opacity-85 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: preset.bg,
                          color: preset.text,
                          borderColor: preset.border,
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="w-28">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Ordre</label>
                  <input
                    type="number"
                    min={0}
                    value={ordre}
                    onChange={(e) => setOrdre(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
                <div className="flex-1 pt-5 flex justify-end">
                  <span
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold border"
                    style={{
                      backgroundColor: couleurBg,
                      color: couleurText,
                      borderColor: couleurBorder,
                    }}
                  >
                    Aperçu : {nom.trim() || 'Matière'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMatiereModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingMatiere ? 'Enregistrer' : 'Créer la matière'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale Création / Édition Chapitre */}
      {chapitreMatiere && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F3833]">
                  {editingChapitre ? 'Modifier le chapitre' : 'Nouveau chapitre'}
                </h3>
                <p className="text-xs text-stone-500">Matière : {chapitreMatiere.nom}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setChapitreMatiere(null);
                  setEditingChapitre(null);
                }}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveChapitre} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Numéro
                  </label>
                  <input
                    type="text"
                    required
                    value={chapNumero}
                    onChange={(e) => setChapNumero(e.target.value)}
                    placeholder="Chapitre 01"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Niveau
                  </label>
                  <select
                    value={chapNiveau}
                    onChange={(e) => setChapNiveau(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="Terminale">Terminale</option>
                    <option value="Première">Première</option>
                    <option value="Seconde">Seconde</option>
                    <option value="Troisième">Troisième</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Ordre
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    required
                    value={chapOrdre}
                    onChange={(e) => setChapOrdre(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Titre du chapitre *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={chapTitre}
                  onChange={(e) => setChapTitre(e.target.value)}
                  placeholder="Ex. Fonctions logarithmes et exponentielles"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Objectif pédagogique
                </label>
                <textarea
                  rows={4}
                  value={chapObjectif}
                  onChange={(e) => setChapObjectif(e.target.value)}
                  placeholder="Maîtriser l'étude de fonctions et les équations différentielles..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setChapitreMatiere(null);
                    setEditingChapitre(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F3833] hover:bg-[#184540] text-white inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingChapitre ? 'Enregistrer' : 'Ajouter le chapitre'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale Création / Édition Sous-chapitre */}
      {sousChapParent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F3833]">
                  {editingSousChapitre ? 'Modifier le sous-chapitre' : 'Nouveau sous-chapitre'}
                </h3>
                <p className="text-xs text-stone-500">
                  Chapitre : {sousChapParent.chapitre.numero} · {sousChapParent.chapitre.titre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSousChapParent(null);
                  setEditingSousChapitre(null);
                }}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSousChapitre} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Numéro
                  </label>
                  <input
                    type="text"
                    required
                    value={scNumero}
                    onChange={(e) => setScNumero(e.target.value)}
                    placeholder="1.1"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Ordre
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    required
                    value={scOrdre}
                    onChange={(e) => setScOrdre(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Titre du sous-chapitre *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={scTitre}
                  onChange={(e) => setScTitre(e.target.value)}
                  placeholder="Ex. Limites et asymptotes"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description / Objectif (optionnel)
                </label>
                <textarea
                  rows={3}
                  value={scObjectif}
                  onChange={(e) => setScObjectif(e.target.value)}
                  placeholder="Notions abordées dans ce sous-chapitre..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSousChapParent(null);
                    setEditingSousChapitre(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F3833] hover:bg-[#184540] text-white inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {editingSousChapitre ? 'Enregistrer' : 'Ajouter le sous-chapitre'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
