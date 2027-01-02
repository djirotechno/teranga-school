'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Trash2, CheckCircle2, Loader2, HelpCircle } from 'lucide-react';
import type { QuizQuestion } from '@/types/pedagogie';
import FormulaButton from '@/components/sciences/FormulaButton';
import ScientificText from '@/components/sciences/ScientificText';
import { hasScientificMarkup } from '@/lib/sciences/scientific-parser';

interface QuizBuilderProps {
  matiereName: string;
  chapitreLabel?: string;
  difficulte: 'facile' | 'moyen' | 'difficile';
  mode: 'qcm' | 'epreuve_bac';
  questions: QuizQuestion[];
  onChangeQuestions: (questions: QuizQuestion[]) => void;
  onApplyGeneratedMeta: (meta: {
    titre: string;
    consignes: string;
    aiUsed: boolean;
    notice?: string;
  }) => void;
}

function createEmptyQuestion(): QuizQuestion {
  return {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  };
}

export function QuizBuilder({
  matiereName,
  chapitreLabel = '',
  difficulte,
  mode,
  questions,
  onChangeQuestions,
  onApplyGeneratedMeta,
}: QuizBuilderProps) {
  const [aiTheme, setAiTheme] = useState('');
  const [aiNbQuestions, setAiNbQuestions] = useState(5);
  const [aiSerie, setAiSerie] = useState('L/S');
  const [generating, setGenerating] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setAiError(null);
    setAiNotice(null);
  }, [mode]);

  const handleGenerate = async () => {
    const theme = aiTheme.trim() || chapitreLabel.trim();
    if (theme.length < 3) {
      setAiError('Indiquez un thème ou une notion (au moins 3 caractères).');
      return;
    }

    setGenerating(true);
    setAiError(null);
    setAiNotice(null);

    try {
      const res = await fetch('/api/exercices/generate-quiz', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matiere: matiereName || 'Matière',
          chapitre: chapitreLabel,
          theme,
          niveau: 'Terminale',
          serie: aiSerie,
          difficulte,
          nbQuestions: aiNbQuestions,
          mode,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(json.error ?? 'Échec de la génération.');
        return;
      }

      if (mode === 'qcm' && Array.isArray(json.questions) && json.questions.length > 0) {
        onChangeQuestions(json.questions);
      }

      onApplyGeneratedMeta({
        titre: json.titre ?? '',
        consignes: json.consignes ?? '',
        aiUsed: Boolean(json.ai_used),
        notice: json.notice,
      });

      setAiNotice(
        json.notice ??
          (json.ai_used
            ? 'Généré par l’IA avec succès ! Vous pouvez relire et ajuster chaque élément ci-dessous.'
            : 'Modèle généré avec succès !')
      );
    } catch {
      setAiError('Erreur réseau lors de la génération.');
    } finally {
      setGenerating(false);
    }
  };

  const addQuestion = () => {
    onChangeQuestions([...questions, createEmptyQuestion()]);
  };

  const removeQuestion = (id: string) => {
    onChangeQuestions(questions.filter((q) => q.id !== id));
  };

  const updateQuestion = (id: string, patch: Partial<QuizQuestion>) => {
    onChangeQuestions(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const updateOption = (qId: string, optIndex: number, text: string) => {
    onChangeQuestions(
      questions.map((q) => {
        if (q.id !== qId) return q;
        const nextOpts = [...q.options];
        nextOpts[optIndex] = text;
        return { ...q, options: nextOpts };
      })
    );
  };

  return (
    <div className="space-y-4">
      {/* Bloc Génération assistée par IA */}
      <div className="rounded-2xl bg-[#0F3833] text-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold">
              {mode === 'epreuve_bac'
                ? 'Générateur d’épreuve type Bac (IA / Modèle)'
                : 'Générateur de Quiz QCM (IA / Modèle)'}
            </h4>
            <p className="text-[11px] text-emerald-100/75">
              Indiquez un thème pour pré-remplir automatiquement le sujet ou les questions, puis ajustez librement.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={aiTheme}
            onChange={(e) => setAiTheme(e.target.value)}
            placeholder={
              mode === 'epreuve_bac'
                ? 'Ex : La décolonisation en Afrique noire française...'
                : 'Ex : Les figures de style, Les suites numériques...'
            }
            className="sm:col-span-7 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-emerald-100/50 focus:outline-none focus:bg-white/15 focus:border-white/40"
          />

          {mode === 'qcm' ? (
            <select
              value={aiNbQuestions}
              onChange={(e) => setAiNbQuestions(Number(e.target.value))}
              className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white focus:outline-none"
            >
              {[3, 5, 8, 10, 15].map((n) => (
                <option key={n} value={n} className="text-stone-900">
                  {n} quest.
                </option>
              ))}
            </select>
          ) : (
            <select
              value={aiSerie}
              onChange={(e) => setAiSerie(e.target.value)}
              className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white focus:outline-none"
            >
              {['L/S', 'L', 'L1', 'L2', 'S', 'S1', 'S2', 'G'].map((s) => (
                <option key={s} value={s} className="text-stone-900">
                  {s === 'L/S' ? 'Toutes séries (L/S)' : `Série ${s}`}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'Génération...' : 'Générer'}</span>
          </button>
        </div>

        {aiError && (
          <p className="text-xs text-red-200 bg-red-950/50 border border-red-400/30 rounded-xl px-3 py-2">
            {aiError}
          </p>
        )}
        {aiNotice && (
          <p className="text-xs text-emerald-100 bg-white/10 border border-white/15 rounded-xl px-3 py-2">
            {aiNotice}
          </p>
        )}
      </div>

      {/* Constructeur manuel de questions QCM */}
      {mode === 'qcm' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#0F3833]" />
              <h4 className="text-xs sm:text-sm font-bold text-stone-800">
                Questions du Quiz ({questions.length})
              </h4>
            </div>
            <button
              type="button"
              onClick={addQuestion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-[#0F3833] hover:text-[#C85A2B] border border-stone-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter une question</span>
            </button>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F4] p-6 text-center space-y-2">
              <p className="text-xs sm:text-sm text-stone-600 font-medium">
                Aucune question ajoutée pour le moment.
              </p>
              <p className="text-xs text-stone-500">
                Utilisez le générateur ci-dessus ou cliquez sur « Ajouter une question » pour construire votre Quiz QCM auto-corrigé.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#0F3833] text-white text-[11px] font-bold">
                      Question {qIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeQuestion(q.id)}
                      className="p-1 text-stone-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                      title="Supprimer cette question"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={q.question}
                        onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                        placeholder="Intitulé de la question..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#0F3833]"
                      />
                      <FormulaButton
                        onInsert={(latex) =>
                          updateQuestion(q.id, { question: `${q.question}${q.question ? ' ' : ''}${latex}` })
                        }
                      />
                    </div>
                    {hasScientificMarkup(q.question) && (
                      <div className="px-3 py-1.5 rounded-xl bg-white/80 border border-stone-200/70 text-xs text-stone-800">
                        <ScientificText text={q.question} />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-stone-500">
                      Choix de réponse (sélectionnez la bonne réponse) :
                    </p>
                    {q.options.map((opt, optIdx) => {
                      const isCorrect = q.correctIndex === optIdx;
                      return (
                        <div key={optIdx} className="space-y-1">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateQuestion(q.id, { correctIndex: optIdx })}
                              className={`w-7 h-7 rounded-full flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                                isCorrect
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white border-stone-300 text-stone-400 hover:border-[#0F3833]'
                              }`}
                              title="Marquer comme bonne réponse"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => updateOption(q.id, optIdx, e.target.value)}
                              placeholder={`Choix ${String.fromCharCode(65 + optIdx)}`}
                              className={`flex-1 px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none ${
                                isCorrect
                                  ? 'bg-emerald-50/70 border-emerald-300 text-stone-900 font-medium'
                                  : 'bg-white border-stone-200 text-stone-800 focus:border-[#0F3833]'
                              }`}
                            />
                            <FormulaButton
                              label="fx"
                              onInsert={(latex) =>
                                updateOption(q.id, optIdx, `${opt}${opt ? ' ' : ''}${latex}`)
                              }
                            />
                          </div>
                          {hasScientificMarkup(opt) && (
                            <div className="ml-9 px-2.5 py-1 rounded-lg bg-white/80 border border-stone-200/70 text-xs text-stone-800">
                              <ScientificText text={opt} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={q.explanation ?? ''}
                        onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                        placeholder="Explication pédagogique affichée après correction (facultatif)..."
                        className="flex-1 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-700 focus:outline-none focus:border-[#0F3833]"
                      />
                      <FormulaButton
                        label="fx"
                        onInsert={(latex) =>
                          updateQuestion(q.id, {
                            explanation: `${q.explanation ?? ''}${q.explanation ? ' ' : ''}${latex}`,
                          })
                        }
                      />
                    </div>
                    {hasScientificMarkup(q.explanation ?? '') && (
                      <div className="px-2.5 py-1 rounded-lg bg-white/80 border border-stone-200/70 text-xs text-stone-700">
                        <ScientificText text={q.explanation} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default QuizBuilder;
