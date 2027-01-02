'use client';

import React, { useMemo, useState } from 'react';
import {
  Brain,
  Wind,
  HeartPulse,
  Utensils,
  CheckCircle2,
  XCircle,
  Play,
  Activity,
  Maximize2,
  X,
} from 'lucide-react';
import {
  SVT_SYSTEMS,
  DIGESTION_STAGES,
  getMenstrualCycleState,
  type SvtSystemId,
} from '@/lib/sciences/svt-systems-data';

const SYSTEM_TABS: Array<{ id: SvtSystemId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'nerveux', label: 'Système nerveux', icon: Brain },
  { id: 'digestif', label: 'Système digestif', icon: Utensils },
  { id: 'respiratoire', label: 'Système respiratoire', icon: Wind },
  { id: 'reproducteur', label: 'Système reproducteur', icon: HeartPulse },
];

const REFLEX_STEPS = [
  {
    title: '1. Stimulus & Récepteur',
    desc: 'Un étirement ou contact stimule le récepteur sensoriel, qui génère un train de potentiels d’action.',
  },
  {
    title: '2. Voie sensitive (afférente)',
    desc: 'Le message nerveux remonte par le nerf sensitif et entre par la racine dorsale de la moelle épinière.',
  },
  {
    title: '3. Centre nerveux & Synapse',
    desc: 'Dans la substance grise médullaire, la synapse chimique transmet l’influx au motoneurone.',
  },
  {
    title: '4. Voie motrice & Contraction',
    desc: 'Le message descend par la racine ventrale jusqu’au muscle effecteur qui se contracte.',
  },
];

export function SvtSystemsTab() {
  const [activeSystem, setActiveSystem] = useState<SvtSystemId>('nerveux');
  const spec = SVT_SYSTEMS[activeSystem];

  const [selectedOrganId, setSelectedOrganId] = useState<string>(spec.organs[0].id);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);

  // Nervous reflex step
  const [reflexStep, setReflexStep] = useState<number>(0);

  // Digestion simulator
  const [nutrient, setNutrient] = useState<'amidon' | 'proteines' | 'lipides'>('amidon');
  const [digestionStep, setDigestionStep] = useState<number>(0);

  // Respiratory simulator
  const [breathPhase, setBreathPhase] = useState<'inspiration' | 'expiration'>('inspiration');
  const [effortMode, setEffortMode] = useState<'repos' | 'effort'>('repos');

  // Reproductive cycle simulator (J1..J28)
  const [cycleDay, setCycleDay] = useState<number>(14);

  // Mini-quiz state per system
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const selectedOrgan = useMemo(
    () => spec.organs.find((o) => o.id === selectedOrganId) ?? spec.organs[0],
    [spec, selectedOrganId]
  );

  const cycleState = useMemo(() => getMenstrualCycleState(cycleDay), [cycleDay]);

  // Precomputed 28-day SVG paths for hormone curves
  const hormonePaths = useMemo(() => {
    const days = Array.from({ length: 28 }, (_, i) => getMenstrualCycleState(i + 1));
    const toX = (d: number) => 20 + ((d - 1) / 27) * 320;
    const toY = (v: number) => 108 - (v / 100) * 92;
    const buildPath = (key: 'fsh' | 'lh' | 'estrogen' | 'progesterone') =>
      'M ' + days.map((st) => `${toX(st.day).toFixed(1)} ${toY(st[key]).toFixed(1)}`).join(' L ');

    return {
      fsh: buildPath('fsh'),
      lh: buildPath('lh'),
      estrogen: buildPath('estrogen'),
      progesterone: buildPath('progesterone'),
      markerX: toX(cycleDay),
    };
  }, [cycleDay]);

  const handleSwitchSystem = (id: SvtSystemId) => {
    setActiveSystem(id);
    setSelectedOrganId(SVT_SYSTEMS[id].organs[0].id);
  };

  const renderInteractivePlate = (large = false) => (
    <div
      className={`relative aspect-square w-full ${
        large ? 'max-w-[640px]' : 'max-w-[420px]'
      } mx-auto rounded-2xl overflow-hidden border border-stone-200/80 bg-[#FCFBF8] select-none`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={spec.imageUrl}
        alt={`Planche anatomique : ${spec.title}`}
        className="w-full h-full object-contain block"
      />

      {!large && (
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          title="Agrandir la planche anatomique"
          aria-label="Agrandir la planche anatomique"
          className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-white border border-stone-200 text-[11px] font-bold text-[#0F3833] shadow-xs cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Agrandir</span>
        </button>
      )}

      {spec.organs.map((org, idx) => {
        const isSelected = org.id === selectedOrgan.id;
        return (
          <button
            key={org.id}
            type="button"
            onClick={() => setSelectedOrganId(org.id)}
            title={org.name}
            aria-label={`${idx + 1}. ${org.name}`}
            style={{ left: `${org.xPct}%`, top: `${org.yPct}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full font-extrabold text-white border-2 border-white shadow-md transition-transform cursor-pointer ${
              isSelected
                ? 'w-8 h-8 text-xs bg-[#E75A24] scale-110 ring-4 ring-[#E75A24]/30 z-20'
                : 'w-6 h-6 text-[10px] bg-[#0F3833]/90 hover:bg-[#E75A24] hover:scale-110 z-10'
            }`}
          >
            {idx + 1}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Sélection des 4 systèmes humains */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {SYSTEM_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSystem === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSwitchSystem(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0F3833] text-white border-[#0F3833] shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200/80 hover:border-[#0F3833]/40'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FDB813]' : 'text-[#E75A24]'}`} />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bloc principal : Schéma anatomique interactif + Fiche organe */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Schéma SVG cliquable */}
        <div className="lg:col-span-6 rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F3833]">{spec.title}</h3>
              <p className="text-[11px] text-stone-500">{spec.subtitle}</p>
            </div>
            <span
              className="px-2.5 py-1 rounded-xl text-[10px] font-bold shrink-0"
              style={{ backgroundColor: spec.accentBg, color: spec.accentText }}
            >
              {spec.niveau}
            </span>
          </div>

          <p className="text-[11px] font-semibold text-stone-500">
            Cliquez sur un repère numéroté de la planche anatomique pour explorer chaque organe :
          </p>

          {renderInteractivePlate(false)}

          {/* Légende rapide cliquable */}
          <div className="flex flex-wrap gap-1.5">
            {spec.organs.map((org, idx) => (
              <button
                key={org.id}
                type="button"
                onClick={() => setSelectedOrganId(org.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                  org.id === selectedOrgan.id
                    ? 'bg-[#E75A24] text-white border-[#E75A24]'
                    : 'bg-[#FAF8F4] text-stone-700 border-stone-200 hover:bg-[#ECE5D8]'
                }`}
              >
                {idx + 1}. {org.name.split('(')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        {/* Colonne droite : Fiche organe + Simulateur physiologique dédié */}
        <div className="lg:col-span-6 space-y-4">
          {/* Fiche organe sélectionné */}
          <div
            className="rounded-3xl p-4 sm:p-5 border space-y-2.5"
            style={{
              backgroundColor: spec.accentBg,
              borderColor: spec.accentBorder,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Organe sélectionné
                </span>
                <h4 className="text-base font-extrabold text-stone-900">{selectedOrgan.name}</h4>
              </div>
            </div>
            <p className="text-xs font-bold" style={{ color: spec.accentText }}>
              {selectedOrgan.shortRole}
            </p>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              {selectedOrgan.details}
            </p>
            <div className="rounded-2xl bg-white/85 border border-white px-3.5 py-2.5 text-xs text-stone-800">
              <strong className="text-[#0F3833]">À retenir pour l&apos;examen :</strong>{' '}
              {selectedOrgan.keyPoint}
            </div>
          </div>

          {/* Simulateur interactif spécifique à chaque système */}
          {activeSystem === 'nerveux' && (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#0F3833] inline-flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#E75A24]" />
                  Simulateur : Arc réflexe &amp; Potentiel d&apos;action
                </h4>
                <button
                  type="button"
                  onClick={() => setReflexStep((prev) => (prev + 1) % REFLEX_STEPS.length)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Étape suivante
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {REFLEX_STEPS.map((st, idx) => (
                  <button
                    key={st.title}
                    type="button"
                    onClick={() => setReflexStep(idx)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                      reflexStep === idx
                        ? 'bg-[#0F3833] text-white'
                        : 'bg-[#FAF8F4] text-stone-600 hover:bg-[#ECE5D8]'
                    }`}
                  >
                    Étape {idx + 1}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200/80 p-3 space-y-1">
                <p className="text-xs font-extrabold text-[#6644B8]">{REFLEX_STEPS[reflexStep].title}</p>
                <p className="text-xs text-stone-700">{REFLEX_STEPS[reflexStep].desc}</p>
              </div>

              {/* Courbe Potentiel d'action */}
              <div className="rounded-2xl bg-[#FCFBF8] border border-stone-200/80 p-2.5">
                <p className="text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Potentiel d&apos;action membranaire (mV)
                </p>
                <svg viewBox="0 0 320 90" className="w-full h-auto">
                  <line x1="25" y1="68" x2="310" y2="68" stroke="#D6CFC2" strokeDasharray="3 3" />
                  <text x="20" y="71" textAnchor="end" fontSize="8" fill="#78716C">-70</text>
                  <text x="20" y="20" textAnchor="end" fontSize="8" fill="#78716C">+30</text>
                  <path
                    d="M25 68 L90 68 L115 56 L135 16 L160 76 L195 68 L305 68"
                    fill="none"
                    stroke="#6644B8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text x="135" y="11" textAnchor="middle" fontSize="8" fontWeight="700" fill="#E75A24">
                    Dépolarisation (Na⁺)
                  </text>
                  <text x="195" y="85" textAnchor="middle" fontSize="8" fontWeight="700" fill="#236B48">
                    Repolarisation (K⁺)
                  </text>
                </svg>
              </div>
            </div>
          )}

          {activeSystem === 'digestif' && (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
              <h4 className="text-sm font-extrabold text-[#0F3833]">
                Simulateur : Trajet &amp; Digestion enzymatique
              </h4>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'amidon', label: 'Amidon (Pain / Riz)' },
                    { id: 'proteines', label: 'Protéines (Viande / Poisson)' },
                    { id: 'lipides', label: 'Lipides (Huile)' },
                  ] as const
                ).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setNutrient(n.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      nutrient === n.id
                        ? 'bg-[#E75A24] text-white'
                        : 'bg-[#FAF8F4] text-stone-700 border border-stone-200 hover:bg-[#ECE5D8]'
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {DIGESTION_STAGES.map((st, idx) => (
                  <button
                    key={st.organ}
                    type="button"
                    onClick={() => setDigestionStep(idx)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                      digestionStep === idx
                        ? 'bg-[#0F3833] text-white'
                        : 'bg-[#FAF8F4] text-stone-600 hover:bg-[#ECE5D8]'
                    }`}
                  >
                    {st.organ.split(' ')[1]}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200/80 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#0F3833]">
                    {DIGESTION_STAGES[digestionStep].organ}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-white border border-stone-200 font-mono text-[11px] font-bold text-[#C85A2B]">
                    {DIGESTION_STAGES[digestionStep].pH}
                  </span>
                </div>
                <p className="text-stone-600">
                  <strong>Action mécanique :</strong> {DIGESTION_STAGES[digestionStep].mechanical}
                </p>
                <p className="text-stone-700">
                  <strong>Enzymes / Sucs :</strong>{' '}
                  {DIGESTION_STAGES[digestionStep].enzymes[nutrient]}
                </p>
                <div className="rounded-xl bg-[#EBF4EE] border border-[#C6E2CF] px-3 py-2 font-bold text-[#236B48]">
                  Résultat : {DIGESTION_STAGES[digestionStep].result[nutrient]}
                </div>
              </div>
            </div>
          )}

          {activeSystem === 'respiratoire' && (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
              <h4 className="text-sm font-extrabold text-[#0F3833]">
                Simulateur : Ventilation &amp; Échanges gazeux
              </h4>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-[#ECE5D8] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBreathPhase('inspiration')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                      breathPhase === 'inspiration' ? 'bg-[#1D63B8] text-white' : 'text-stone-700'
                    }`}
                  >
                    Inspiration
                  </button>
                  <button
                    type="button"
                    onClick={() => setBreathPhase('expiration')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                      breathPhase === 'expiration' ? 'bg-[#E75A24] text-white' : 'text-stone-700'
                    }`}
                  >
                    Expiration
                  </button>
                </div>

                <div className="inline-flex rounded-xl bg-[#FAF8F4] border border-stone-200 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setEffortMode('repos')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      effortMode === 'repos' ? 'bg-[#0F3833] text-white' : 'text-stone-600'
                    }`}
                  >
                    Repos
                  </button>
                  <button
                    type="button"
                    onClick={() => setEffortMode('effort')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      effortMode === 'effort' ? 'bg-[#0F3833] text-white' : 'text-stone-600'
                    }`}
                  >
                    Effort physique
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-2xl bg-[#E6F0FA] p-3">
                  <span className="text-[10px] font-bold uppercase text-[#1D63B8]">
                    Fréquence respiratoire
                  </span>
                  <p className="text-base font-extrabold text-[#0F3833]">
                    {effortMode === 'repos' ? '12 – 16 cycles/min' : '30 – 45 cycles/min'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#EBF4EE] p-3">
                  <span className="text-[10px] font-bold uppercase text-[#236B48]">
                    Débit ventilatoire
                  </span>
                  <p className="text-base font-extrabold text-[#0F3833]">
                    {effortMode === 'repos' ? '≈ 7 L/min' : '≈ 60 – 90 L/min'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200/80 p-3 text-xs space-y-1.5 text-stone-700">
                <p>
                  <strong>Mécanique ({breathPhase}) :</strong>{' '}
                  {breathPhase === 'inspiration'
                    ? 'Le diaphragme se contracte et s’abaisse, les côtes se soulèvent → volume thoracique ↑ → entrée d’air riche en O₂ (21 %).'
                    : 'Le diaphragme se relâche et remonte, la cage thoracique s’abaisse → expulsion d’air enrichi en CO₂ (≈ 4 %) et appauvri en O₂ (≈ 16 %).'}
                </p>
                <p className="font-semibold text-[#1D63B8]">
                  Échanges alvéolaires : O₂ diffuse de l&apos;alvéole → sang (HbO₂) · CO₂ diffuse du
                  sang → alvéole.
                </p>
              </div>
            </div>
          )}

          {activeSystem === 'reproducteur' && (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#0F3833]">
                  Simulateur : Cycle menstruel &amp; Hormones (J1 → J28)
                </h4>
                <span className="px-2.5 py-1 rounded-xl bg-[#0F3833] text-[#FDB813] text-xs font-mono font-extrabold">
                  Jour {cycleState.day}
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={28}
                value={cycleDay}
                onChange={(e) => setCycleDay(Number(e.target.value))}
                aria-label="Jour du cycle menstruel"
                className="w-full accent-[#E75A24] cursor-pointer"
              />

              {/* Courbes hormonales SVG */}
              <div className="rounded-2xl bg-[#FCFBF8] border border-stone-200/80 p-2.5 space-y-1.5">
                <svg viewBox="0 0 360 120" className="w-full h-auto">
                  <line x1="20" y1="108" x2="340" y2="108" stroke="#D6CFC2" />
                  {/* Marqueur jour sélectionné */}
                  <line
                    x1={hormonePaths.markerX}
                    y1="10"
                    x2={hormonePaths.markerX}
                    y2="108"
                    stroke="#0F3833"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  <path d={hormonePaths.fsh} fill="none" stroke="#1D63B8" strokeWidth="2" />
                  <path d={hormonePaths.lh} fill="none" stroke="#E75A24" strokeWidth="2.2" />
                  <path d={hormonePaths.estrogen} fill="none" stroke="#6644B8" strokeWidth="2" />
                  <path d={hormonePaths.progesterone} fill="none" stroke="#236B48" strokeWidth="2.2" />
                  <text x="20" y="118" fontSize="8" fill="#78716C">J1</text>
                  <text x="174" y="118" textAnchor="middle" fontSize="8" fontWeight="700" fill="#E75A24">
                    J14 (Ovulation)
                  </text>
                  <text x="340" y="118" textAnchor="end" fontSize="8" fill="#78716C">J28</text>
                </svg>

                <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                  <span className="text-[#1D63B8]">● FSH ({cycleState.fsh})</span>
                  <span className="text-[#E75A24]">● LH ({cycleState.lh})</span>
                  <span className="text-[#6644B8]">● Œstrogènes ({cycleState.estrogen})</span>
                  <span className="text-[#236B48]">● Progestérone ({cycleState.progesterone})</span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#EBF4EE] border border-[#C6E2CF] p-3 text-xs space-y-1">
                <p className="font-extrabold text-[#0F3833]">{cycleState.phase}</p>
                <p className="text-stone-700">
                  <strong>Ovaire :</strong> {cycleState.ovaryState}
                </p>
                <p className="text-stone-700">
                  <strong>Utérus :</strong> {cycleState.uterusState}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mini-Quiz d'auto-évaluation SVT */}
      <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3.5 shadow-xs">
        <h3 className="text-sm sm:text-base font-extrabold text-[#0F3833]">
          Mini-Quiz rapide : {spec.title}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {spec.quiz.map((q, qIdx) => {
            const key = `${activeSystem}-${qIdx}`;
            const chosen = quizAnswers[key];
            const answered = typeof chosen === 'number';
            const isCorrect = chosen === q.correctIndex;

            return (
              <div
                key={key}
                className="rounded-2xl bg-[#FAF8F4] border border-stone-200/80 p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  <p className="text-xs font-extrabold text-stone-900 leading-snug">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => {
                      const selected = chosen === optIdx;
                      let btnStyle = 'bg-white border-stone-200 text-stone-700 hover:border-[#0F3833]';
                      if (answered) {
                        if (optIdx === q.correctIndex) {
                          btnStyle = 'bg-[#EBF4EE] border-[#236B48] text-[#0F3833] font-bold';
                        } else if (selected) {
                          btnStyle = 'bg-[#FDF2EC] border-[#C85A2B] text-[#C85A2B] font-bold';
                        }
                      }
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [key]: optIdx }))}
                          className={`w-full text-left px-2.5 py-2 rounded-xl border text-[11px] transition-colors cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {answered && (
                  <div
                    className={`rounded-xl p-2.5 text-[11px] flex items-start gap-1.5 ${
                      isCorrect ? 'bg-[#EBF4EE] text-[#236B48]' : 'bg-[#FDF2EC] text-[#C85A2B]'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{q.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modale d'agrandissement de la planche */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-6"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Planche agrandie : ${spec.title}`}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[#FAF8F4] border border-stone-200 p-4 sm:p-5 space-y-3 shadow-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-[#0F3833]">{spec.title}</h4>
                <p className="text-xs font-bold text-[#E75A24]">{selectedOrgan.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Fermer"
                className="p-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderInteractivePlate(true)}
            <p className="text-xs text-stone-700 bg-white rounded-2xl p-3 border border-stone-200/80">
              <strong>{selectedOrgan.name} :</strong> {selectedOrgan.shortRole} —{' '}
              {selectedOrgan.keyPoint}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default SvtSystemsTab;
