'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FlaskConical,
  Scale,
} from 'lucide-react';
import {
  balanceChemicalEquation,
  parseChemicalEquation,
  verifyUserCoefficients,
  computeProgressTable,
} from '@/lib/sciences/chemical-balancer';
import ScientificText from './ScientificText';

const PRESET_EQUATIONS: Array<{ label: string; eq: string }> = [
  { label: 'Oxydation du fer', eq: 'Fe + O2 -> Fe2O3' },
  { label: 'Combustion du propane', eq: 'C3H8 + O2 -> CO2 + H2O' },
  { label: 'Acide + Aluminium', eq: 'Al + HCl -> AlCl3 + H2' },
  { label: 'Acide phosphorique + Chaux', eq: 'Ca(OH)2 + H3PO4 -> Ca3(PO4)2 + H2O' },
  { label: 'Synthèse de l’ammoniac', eq: 'N2 + H2 -> NH3' },
];

export function ChemicalBalancerTab() {
  const [rawEquation, setRawEquation] = useState('Fe + O2 -> Fe2O3');
  const [mode, setMode] = useState<'auto' | 'entrainement'>('auto');
  const [userReactantCoeffs, setUserReactantCoeffs] = useState<number[]>([1, 1]);
  const [userProductCoeffs, setUserProductCoeffs] = useState<number[]>([1]);
  const [initialMoles, setInitialMoles] = useState<Record<number, string>>({
    0: '0.8',
    1: '0.9',
  });

  const parsed = useMemo(() => parseChemicalEquation(rawEquation), [rawEquation]);
  const balanced = useMemo(() => balanceChemicalEquation(rawEquation), [rawEquation]);

  const handleSelectEquation = (eq: string) => {
    setRawEquation(eq);
    const p = parseChemicalEquation(eq);
    if (p.ok) {
      setUserReactantCoeffs(p.equation.reactants.map(() => 1));
      setUserProductCoeffs(p.equation.products.map(() => 1));
      const defaults: Record<number, string> = {};
      p.equation.reactants.forEach((_, idx) => {
        defaults[idx] = idx === 0 ? '0.8' : '0.9';
      });
      setInitialMoles(defaults);
    }
  };

  const trainingCheck = useMemo(() => {
    if (!parsed.ok) return null;
    const rCoeffs = parsed.equation.reactants.map((_, idx) => userReactantCoeffs[idx] ?? 1);
    const pCoeffs = parsed.equation.products.map((_, idx) => userProductCoeffs[idx] ?? 1);
    return verifyUserCoefficients(parsed.equation, rCoeffs, pCoeffs);
  }, [parsed, userReactantCoeffs, userProductCoeffs]);

  const progressTable = useMemo(() => {
    if (!balanced.ok) return null;
    const moles = balanced.equation.reactants.map((_, idx) => {
      const val = Number((initialMoles[idx] ?? '0').replace(',', '.'));
      return Number.isFinite(val) && val >= 0 ? val : 0;
    });
    return computeProgressTable(balanced.equation, moles);
  }, [balanced, initialMoles]);

  return (
    <div className="space-y-5">
      {/* Bloc 1 : Saisie & Équilibrage */}
      <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F3833] inline-flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#E75A24]" />
              Équilibreur d&apos;équations chimiques
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Séparez réactifs et produits par <code className="font-mono">-&gt;</code> (parenthèses acceptées).
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#ECE5D8] p-1 text-xs font-bold self-start">
            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'auto' ? 'bg-[#0F3833] text-white' : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              Automatique
            </button>
            <button
              type="button"
              onClick={() => setMode('entrainement')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'entrainement'
                  ? 'bg-[#E75A24] text-white'
                  : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              Mode Entraînement
            </button>
          </div>
        </div>

        <input
          type="text"
          value={rawEquation}
          onChange={(e) => handleSelectEquation(e.target.value)}
          placeholder="Ex. Fe + O2 -> Fe2O3"
          aria-label="Équation chimique à équilibrer"
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FAF8F4] border border-stone-200 text-sm sm:text-base font-mono font-bold text-stone-900 focus:outline-none focus:bg-white focus:border-[#0F3833]"
        />

        {/* Préréglages Bac S */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_EQUATIONS.map((p) => (
            <button
              key={p.eq}
              type="button"
              onClick={() => handleSelectEquation(p.eq)}
              className="px-2.5 py-1 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] border border-stone-200/80 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Erreur ou résultat */}
        {!balanced.ok ? (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#FDF2EC] border border-[#F4CBB2] text-xs font-medium text-[#C85A2B]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{balanced.error}</span>
          </div>
        ) : mode === 'auto' ? (
          <div className="rounded-2xl bg-[#EBF4EE] border border-[#C6E2CF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#236B48]">
                <Sparkles className="w-3.5 h-3.5" />
                Équation équilibrée
              </span>
              <div className="text-lg sm:text-xl text-[#0F3833] font-bold overflow-x-auto">
                <ScientificText text={balanced.equation.mhchem} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {balanced.equation.elements.map((el) => (
                <span
                  key={el}
                  className="px-2.5 py-1 rounded-xl bg-white/85 text-xs font-mono font-bold text-[#236B48] border border-[#C6E2CF]"
                >
                  {el} ✓
                </span>
              ))}
            </div>
          </div>
        ) : parsed.ok && trainingCheck ? (
          <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-4 space-y-3.5">
            <p className="text-xs font-bold text-stone-700">
              Ajustez les coefficients stœchiométriques pour équilibrer chaque atome :
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {parsed.equation.reactants.map((r, idx) => (
                <React.Fragment key={`r-${idx}`}>
                  {idx > 0 && <span className="font-extrabold text-stone-400">+</span>}
                  <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={userReactantCoeffs[idx] ?? 1}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value || '1', 10));
                        setUserReactantCoeffs((prev) => {
                          const next = [...prev];
                          next[idx] = val;
                          return next;
                        });
                      }}
                      className="w-12 text-center font-mono font-extrabold text-sm text-[#E75A24] border-b border-stone-300 focus:outline-none focus:border-[#E75A24]"
                    />
                    <ScientificText text={`$\\ce{${r.formula}}$`} className="text-sm font-bold text-stone-900" />
                  </div>
                </React.Fragment>
              ))}

              <span className="font-extrabold text-lg text-[#0F3833] px-1">→</span>

              {parsed.equation.products.map((p, idx) => (
                <React.Fragment key={`p-${idx}`}>
                  {idx > 0 && <span className="font-extrabold text-stone-400">+</span>}
                  <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={userProductCoeffs[idx] ?? 1}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value || '1', 10));
                        setUserProductCoeffs((prev) => {
                          const next = [...prev];
                          next[idx] = val;
                          return next;
                        });
                      }}
                      className="w-12 text-center font-mono font-extrabold text-sm text-[#0F3833] border-b border-stone-300 focus:outline-none focus:border-[#0F3833]"
                    />
                    <ScientificText text={`$\\ce{${p.formula}}$`} className="text-sm font-bold text-stone-900" />
                  </div>
                </React.Fragment>
              ))}
            </div>

            {/* Bilan par atome */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {trainingCheck.checks.map((chk) => (
                <span
                  key={chk.element}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-mono font-bold border ${
                    chk.balanced
                      ? 'bg-[#EBF4EE] text-[#236B48] border-[#C6E2CF]'
                      : 'bg-[#FDF2EC] text-[#C85A2B] border-[#F4CBB2]'
                  }`}
                >
                  {chk.element} : {chk.leftCount} {chk.balanced ? '=' : '≠'} {chk.rightCount}
                </span>
              ))}
              {trainingCheck.isBalanced && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#236B48] ml-auto">
                  <CheckCircle2 className="w-4 h-4" />
                  Bravo ! Équation équilibrée.
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Bloc 2 : Tableau d'avancement interactif */}
      {balanced.ok && progressTable && (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F3833] inline-flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[#E75A24]" />
                Tableau d&apos;avancement interactif (Bac S)
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Saisissez les quantités de matière initiales n₀ (en mol) pour déterminer x_max et le réactif limitant.
              </p>
            </div>
          </div>

          {/* Saisie des n0 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {balanced.equation.reactants.map((r, idx) => (
              <div
                key={`n0-${idx}`}
                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FAF8F4] border border-stone-200/80"
              >
                <span className="text-xs font-bold text-stone-700">
                  n₀(<ScientificText text={`$\\ce{${r.formula}}$`} />)
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={initialMoles[idx] ?? '0'}
                    onChange={(e) =>
                      setInitialMoles((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    className="w-20 px-2.5 py-1 rounded-xl bg-white border border-stone-200 text-xs font-mono font-bold text-right text-stone-900 focus:outline-none focus:border-[#0F3833]"
                  />
                  <span className="text-xs text-stone-500">mol</span>
                </div>
              </div>
            ))}
          </div>

          {/* Résumé xmax & réactif limitant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#0F3833] text-white p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-100/85">
                Avancement maximal (x_max)
              </span>
              <span className="text-lg font-extrabold font-mono text-[#FDB813]">
                {String(progressTable.xMax).replace('.', ',')} mol
              </span>
            </div>
            <div className="rounded-2xl bg-[#FBECE2] border border-[#F4CBB2] p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#C85A2B]">
                {progressTable.isStoichiometric ? 'Mélange' : 'Réactif limitant'}
              </span>
              <span className="text-sm font-extrabold text-[#9A3412]">
                {progressTable.isStoichiometric
                  ? 'Proportions stœchiométriques'
                  : progressTable.limitingReactants.join(', ')}
              </span>
            </div>
          </div>

          {/* Tableau complet */}
          <div className="overflow-x-auto rounded-2xl border border-stone-200/80">
            <table className="w-full text-xs text-center">
              <thead className="bg-[#0F3833] text-white">
                <tr>
                  <th className="py-2.5 px-3 text-left font-bold">État</th>
                  <th className="py-2.5 px-2.5 font-bold">Avancement</th>
                  {progressTable.rows.map((row, idx) => (
                    <th key={idx} className="py-2.5 px-3 font-bold">
                      <ScientificText
                        text={`$\\ce{${row.coeff > 1 ? row.coeff : ''}${row.formula}}$`}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white font-mono">
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans font-bold text-stone-700 bg-[#FAF8F4]">
                    État initial
                  </td>
                  <td className="py-2.5 px-2.5 text-stone-600">x = 0</td>
                  {progressTable.rows.map((row, idx) => (
                    <td key={idx} className="py-2.5 px-3 text-stone-800">
                      {String(row.initialMoles).replace('.', ',')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans font-bold text-stone-700 bg-[#FAF8F4]">
                    En cours
                  </td>
                  <td className="py-2.5 px-2.5 text-stone-600">x</td>
                  {progressTable.rows.map((row, idx) => (
                    <td key={idx} className="py-2.5 px-3 text-stone-700">
                      {row.role === 'reactant'
                        ? `${String(row.initialMoles).replace('.', ',')} − ${row.coeff > 1 ? row.coeff : ''}x`
                        : `${row.initialMoles > 0 ? `${String(row.initialMoles).replace('.', ',')} + ` : ''}${row.coeff > 1 ? row.coeff : ''}x`}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#EBF4EE]/60 font-bold">
                  <td className="py-2.5 px-3 text-left font-sans font-extrabold text-[#0F3833]">
                    État final
                  </td>
                  <td className="py-2.5 px-2.5 text-[#0F3833]">
                    x_max = {String(progressTable.xMax).replace('.', ',')}
                  </td>
                  {progressTable.rows.map((row, idx) => (
                    <td
                      key={idx}
                      className={`py-2.5 px-3 ${
                        row.isLimiting ? 'text-[#C85A2B]' : 'text-[#0F3833]'
                      }`}
                    >
                      {String(row.finalMoles).replace('.', ',')} mol
                      {row.isLimiting && (
                        <span className="block text-[10px] font-sans font-bold text-[#C85A2B]">
                          (limitant)
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default ChemicalBalancerTab;
