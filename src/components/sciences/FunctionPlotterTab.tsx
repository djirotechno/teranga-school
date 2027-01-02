'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  EyeOff,
  TrendingUp,
  Sigma,
  Table2,
} from 'lucide-react';
import {
  compileRealFunction,
  sampleFunctionPolylines,
  numericalDerivative,
  numericalIntegralSimpson,
  findRootsInInterval,
  buildValueTable,
} from '@/lib/sciences/function-plotter';
import ScientificText from './ScientificText';

interface CurveSlot {
  id: string;
  label: string;
  color: string;
  expression: string;
  visible: boolean;
}

const PRESETS: Array<{ label: string; expr: string }> = [
  { label: 'x³ - 3x', expr: 'x^3 - 3*x' },
  { label: 'ln(x)', expr: 'ln(x)' },
  { label: 'eˣ', expr: 'exp(x)' },
  { label: '(x²-1)/(x-2)', expr: '(x^2 - 1)/(x - 2)' },
  { label: 'sin(x)', expr: 'sin(x)' },
  { label: 'x·e⁻ˣ', expr: 'x * exp(-x)' },
];

const SVG_W = 720;
const SVG_H = 420;

function formatNum(n: number | null, digits = 3): string {
  if (n === null || !Number.isFinite(n)) return '—';
  const rounded = Math.abs(n) < 1e-9 ? 0 : Number(n.toFixed(digits));
  return String(rounded).replace('.', ',');
}

function niceGridStep(span: number): number {
  const rough = span / 10;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow;
  if (norm < 1.5) return pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

export function FunctionPlotterTab() {
  const [curves, setCurves] = useState<CurveSlot[]>([
    { id: 'f', label: 'f(x)', color: '#0F3833', expression: 'x^3 - 3*x', visible: true },
    { id: 'g', label: 'g(x)', color: '#E75A24', expression: 'ln(x)', visible: false },
    { id: 'h', label: 'h(x)', color: '#1D63B8', expression: 'exp(-x)', visible: false },
  ]);

  const [view, setView] = useState({ xMin: -6, xMax: 6, yMin: -5, yMax: 5 });
  const [showTangent, setShowTangent] = useState(true);
  const [tangentX, setTangentX] = useState('1');
  const [showIntegral, setShowIntegral] = useState(false);
  const [intA, setIntA] = useState('0');
  const [intB, setIntB] = useState('2');
  const [showTable, setShowTable] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startView: typeof view;
  } | null>(null);

  const compiledCurves = useMemo(
    () =>
      curves.map((c) => ({
        ...c,
        compiled: c.expression.trim() ? compileRealFunction(c.expression) : null,
      })),
    [curves]
  );

  // Primary active curve for tangent, integral, roots, value table
  const primaryCurve = useMemo(
    () => compiledCurves.find((c) => c.visible && c.compiled?.ok) ?? null,
    [compiledCurves]
  );

  const toSvgX = (x: number) => ((x - view.xMin) / (view.xMax - view.xMin)) * SVG_W;
  const toSvgY = (y: number) => ((view.yMax - y) / (view.yMax - view.yMin)) * SVG_H;

  const gridLines = useMemo(() => {
    const xStep = niceGridStep(view.xMax - view.xMin);
    const yStep = niceGridStep(view.yMax - view.yMin);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let x = Math.ceil(view.xMin / xStep) * xStep; x <= view.xMax; x += xStep) {
      xs.push(Math.round(x * 1e6) / 1e6);
    }
    for (let y = Math.ceil(view.yMin / yStep) * yStep; y <= view.yMax; y += yStep) {
      ys.push(Math.round(y * 1e6) / 1e6);
    }
    return { xs, ys };
  }, [view]);

  const sampledPaths = useMemo(() => {
    return compiledCurves.map((c) => {
      if (!c.visible || !c.compiled || !c.compiled.ok) return { ...c, paths: [] as string[] };
      const polylines = sampleFunctionPolylines(
        c.compiled.evaluateAt,
        view.xMin,
        view.xMax,
        view.yMin,
        view.yMax,
        520
      );
      const paths = polylines.map(
        (line) =>
          'M ' +
          line
            .map((p) => `${toSvgX(p.x).toFixed(1)} ${toSvgY(p.y).toFixed(1)}`)
            .join(' L ')
      );
      return { ...c, paths };
    });
  }, [compiledCurves, view]);

  // Tangent computation
  const tangentData = useMemo(() => {
    if (!showTangent || !primaryCurve?.compiled?.ok) return null;
    const x0 = Number(tangentX.replace(',', '.'));
    if (!Number.isFinite(x0)) return null;
    const fn = primaryCurve.compiled.evaluateAt;
    const y0 = fn(x0);
    const slope = numericalDerivative(fn, x0);
    if (y0 === null || slope === null) return null;
    const intercept = y0 - slope * x0;
    const x1 = view.xMin;
    const y1 = slope * x1 + intercept;
    const x2 = view.xMax;
    const y2 = slope * x2 + intercept;
    return { x0, y0, slope, intercept, x1, y1, x2, y2 };
  }, [showTangent, primaryCurve, tangentX, view]);

  // Integral area polygon + value
  const integralData = useMemo(() => {
    if (!showIntegral || !primaryCurve?.compiled?.ok) return null;
    const a = Number(intA.replace(',', '.'));
    const b = Number(intB.replace(',', '.'));
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return null;
    const fn = primaryCurve.compiled.evaluateAt;
    const value = numericalIntegralSimpson(fn, a, b, 200);
    if (value === null) return null;

    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const steps = 100;
    const pts: string[] = [`${toSvgX(lo).toFixed(1)},${toSvgY(0).toFixed(1)}`];
    for (let i = 0; i <= steps; i += 1) {
      const x = lo + ((hi - lo) * i) / steps;
      const y = fn(x);
      if (y !== null && Number.isFinite(y)) {
        const clampedY = Math.max(view.yMin, Math.min(view.yMax, y));
        pts.push(`${toSvgX(x).toFixed(1)},${toSvgY(clampedY).toFixed(1)}`);
      }
    }
    pts.push(`${toSvgX(hi).toFixed(1)},${toSvgY(0).toFixed(1)}`);
    return { a, b, value, polygonPoints: pts.join(' ') };
  }, [showIntegral, primaryCurve, intA, intB, view]);

  // Roots in visible window
  const roots = useMemo(() => {
    if (!primaryCurve?.compiled?.ok) return [];
    return findRootsInInterval(primaryCurve.compiled.evaluateAt, view.xMin, view.xMax, 400);
  }, [primaryCurve, view]);

  // Value table
  const valueTable = useMemo(() => {
    if (!showTable || !primaryCurve?.compiled?.ok) return [];
    const span = view.xMax - view.xMin;
    const step = Math.max(0.25, Math.round((span / 12) * 4) / 4);
    const start = Math.ceil(view.xMin / step) * step;
    return buildValueTable(primaryCurve.compiled.evaluateAt, start, view.xMax, step);
  }, [showTable, primaryCurve, view]);

  const handleZoom = (factor: number) => {
    setView((v) => {
      const cx = (v.xMin + v.xMax) / 2;
      const cy = (v.yMin + v.yMax) / 2;
      const halfX = ((v.xMax - v.xMin) / 2) * factor;
      const halfY = ((v.yMax - v.yMin) / 2) * factor;
      if (halfX < 0.25 || halfX > 500) return v;
      return {
        xMin: cx - halfX,
        xMax: cx + halfX,
        yMin: cy - halfY,
        yMax: cy + halfY,
      };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startView: view,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current?.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dxPx = e.clientX - dragRef.current.startClientX;
    const dyPx = e.clientY - dragRef.current.startClientY;
    const { xMin, xMax, yMin, yMax } = dragRef.current.startView;
    const dx = -(dxPx / rect.width) * (xMax - xMin);
    const dy = (dyPx / rect.height) * (yMax - yMin);
    setView({
      xMin: xMin + dx,
      xMax: xMax + dx,
      yMin: yMin + dy,
      yMax: yMax + dy,
    });
  };

  const handlePointerUp = () => {
    if (dragRef.current) dragRef.current.active = false;
  };

  const updateCurve = (id: string, patch: Partial<CurveSlot>) => {
    setCurves((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Colonne gauche : contrôles & fonctions */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0F3833]">Fonctions à tracer</h3>
            <span className="text-[11px] text-stone-500">Variable : x</span>
          </div>

          <div className="space-y-2.5">
            {compiledCurves.map((c) => (
              <div key={c.id} className="space-y-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateCurve(c.id, { visible: !c.visible })}
                    title={c.visible ? 'Masquer la courbe' : 'Afficher la courbe'}
                    className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: c.visible ? c.color : '#FAF8F4',
                      borderColor: c.visible ? c.color : '#D6CFC2',
                      color: c.visible ? '#FFFFFF' : '#78716C',
                    }}
                  >
                    {c.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <span className="text-xs font-extrabold font-mono text-stone-700 w-9 shrink-0">
                    {c.label} =
                  </span>
                  <input
                    type="text"
                    value={c.expression}
                    onChange={(e) => updateCurve(c.id, { expression: e.target.value, visible: true })}
                    placeholder="Ex. x^2 - 2*x"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F4] border border-stone-200 text-sm font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-[#0F3833]"
                  />
                </div>
                {c.visible && c.compiled && !c.compiled.ok && (
                  <p className="text-[11px] text-[#C85A2B] pl-10">{c.compiled.error}</p>
                )}
              </div>
            ))}
          </div>

          {/* Préréglages Bac */}
          <div className="pt-2 border-t border-stone-100 space-y-1.5">
            <p className="text-[11px] font-semibold text-stone-500">
              Exemples Terminale (appliqués à f(x)) :
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => updateCurve('f', { expression: p.expr, visible: true })}
                  className="px-2.5 py-1 rounded-xl bg-[#ECE5D8] hover:bg-[#E1D7C6] text-[#0F3833] text-xs font-mono font-bold transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Outils d'analyse : Tangente & Intégrale */}
        <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3.5 shadow-xs">
          <h3 className="text-sm font-extrabold text-[#0F3833]">
            Analyse sur {primaryCurve?.label ?? 'f(x)'}
          </h3>

          {/* Tangente */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTangent}
                  onChange={(e) => setShowTangent(e.target.checked)}
                  className="accent-[#E75A24] w-4 h-4 rounded"
                />
                <TrendingUp className="w-3.5 h-3.5 text-[#E75A24]" />
                Tangente au point x₀
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={tangentX}
                onChange={(e) => setTangentX(e.target.value)}
                aria-label="Abscisse x0 de la tangente"
                className="w-20 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-mono font-bold text-center text-stone-900 focus:outline-none focus:border-[#0F3833]"
              />
            </div>
            {tangentData && (
              <div className="text-xs text-stone-700 space-y-0.5 pt-1 border-t border-stone-200/60">
                <p>
                  f({formatNum(tangentData.x0, 2)}) ={' '}
                  <strong className="text-[#0F3833]">{formatNum(tangentData.y0)}</strong> · f&apos;(
                  {formatNum(tangentData.x0, 2)}) ={' '}
                  <strong className="text-[#E75A24]">{formatNum(tangentData.slope)}</strong>
                </p>
                <div className="text-[11px] text-stone-600">
                  <ScientificText
                    text={`$T: y = ${formatNum(tangentData.slope, 2)}x ${
                      tangentData.intercept >= 0 ? '+' : '-'
                    } ${formatNum(Math.abs(tangentData.intercept), 2)}$`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Intégrale */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200/70 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showIntegral}
                  onChange={(e) => setShowIntegral(e.target.checked)}
                  className="accent-[#0F3833] w-4 h-4 rounded"
                />
                <Sigma className="w-3.5 h-3.5 text-[#0F3833]" />
                Intégrale sur [a, b]
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={intA}
                  onChange={(e) => setIntA(e.target.value)}
                  aria-label="Borne a"
                  className="w-16 px-2 py-1 rounded-lg bg-white border border-stone-200 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs text-stone-400">à</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={intB}
                  onChange={(e) => setIntB(e.target.value)}
                  aria-label="Borne b"
                  className="w-16 px-2 py-1 rounded-lg bg-white border border-stone-200 text-xs font-mono font-bold text-center"
                />
              </div>
            </div>
            {integralData && (
              <div className="text-xs font-bold text-[#236B48] bg-[#EBF4EE] rounded-xl px-3 py-1.5">
                <ScientificText
                  text={`$\\int_{${formatNum(integralData.a, 2)}}^{${formatNum(
                    integralData.b,
                    2
                  )}} f(x)\\,dx \\approx ${formatNum(integralData.value, 4)}$`}
                />
              </div>
            )}
          </div>

          {/* Racines détectées */}
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1">
            <span className="font-bold text-stone-700">Zéros visibles (f(x) = 0) :</span>
            <div className="flex flex-wrap gap-1">
              {roots.length > 0 ? (
                roots.map((r, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-lg bg-[#E6F0FA] text-[#1D63B8] font-mono font-bold text-[11px]"
                  >
                    x ≈ {formatNum(r, 3)}
                  </span>
                ))
              ) : (
                <span className="text-stone-400">Aucun dans la fenêtre</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Colonne droite : Graphe SVG interactif */}
      <div className="lg:col-span-7 space-y-3">
        <div className="rounded-3xl bg-white border border-stone-200/80 p-3 sm:p-4 shadow-xs space-y-3">
          {/* Barre d'outils graphe */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-stone-500">
              Glissez le repère pour déplacer · Fenêtre x ∈ [{formatNum(view.xMin, 1)},{' '}
              {formatNum(view.xMax, 1)}]
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleZoom(0.75)}
                className="p-2 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] text-stone-700 border border-stone-200/80 cursor-pointer"
                title="Zoomer"
                aria-label="Zoomer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(1.33)}
                className="p-2 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] text-stone-700 border border-stone-200/80 cursor-pointer"
                title="Dézoomer"
                aria-label="Dézoomer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setView({ xMin: -6, xMax: 6, yMin: -5, yMax: 5 })}
                className="p-2 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] text-stone-700 border border-stone-200/80 cursor-pointer"
                title="Recentrer"
                aria-label="Recentrer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowTable((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  showTable
                    ? 'bg-[#0F3833] text-white border-[#0F3833]'
                    : 'bg-[#FAF8F4] text-stone-700 border-stone-200/80 hover:bg-[#ECE5D8]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tableau</span>
              </button>
            </div>
          </div>

          {/* Zone SVG */}
          <div className="rounded-2xl overflow-hidden border border-stone-200 bg-[#FCFBF8] touch-none">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block cursor-grab active:cursor-grabbing select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {/* Grille verticale */}
              {gridLines.xs.map((x) => {
                const sx = toSvgX(x);
                const isAxis = Math.abs(x) < 1e-9;
                return (
                  <g key={`gx-${x}`}>
                    <line
                      x1={sx}
                      y1={0}
                      x2={sx}
                      y2={SVG_H}
                      stroke={isAxis ? '#44403C' : '#E7E2D8'}
                      strokeWidth={isAxis ? 1.5 : 1}
                    />
                    {!isAxis && (
                      <text
                        x={sx}
                        y={Math.min(SVG_H - 6, Math.max(14, toSvgY(0) + 14))}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#78716C"
                      >
                        {formatNum(x, 1)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Grille horizontale */}
              {gridLines.ys.map((y) => {
                const sy = toSvgY(y);
                const isAxis = Math.abs(y) < 1e-9;
                return (
                  <g key={`gy-${y}`}>
                    <line
                      x1={0}
                      y1={sy}
                      x2={SVG_W}
                      y2={sy}
                      stroke={isAxis ? '#44403C' : '#E7E2D8'}
                      strokeWidth={isAxis ? 1.5 : 1}
                    />
                    {!isAxis && (
                      <text
                        x={Math.min(SVG_W - 18, Math.max(14, toSvgX(0) - 8))}
                        y={sy + 3}
                        textAnchor="end"
                        fontSize="10"
                        fill="#78716C"
                      >
                        {formatNum(y, 1)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Aire sous la courbe (Intégrale) */}
              {integralData && (
                <polygon
                  points={integralData.polygonPoints}
                  fill="#0F3833"
                  fillOpacity={0.16}
                  stroke="#0F3833"
                  strokeOpacity={0.4}
                  strokeWidth={1}
                />
              )}

              {/* Courbes */}
              {sampledPaths.map((c) =>
                c.paths.map((d, pIdx) => (
                  <path
                    key={`${c.id}-${pIdx}`}
                    d={d}
                    fill="none"
                    stroke={c.color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))
              )}

              {/* Tangente */}
              {tangentData && (
                <g>
                  <line
                    x1={toSvgX(tangentData.x1)}
                    y1={toSvgY(tangentData.y1)}
                    x2={toSvgX(tangentData.x2)}
                    y2={toSvgY(tangentData.y2)}
                    stroke="#E75A24"
                    strokeWidth={1.8}
                    strokeDasharray="6 4"
                  />
                  <circle
                    cx={toSvgX(tangentData.x0)}
                    cy={toSvgY(tangentData.y0)}
                    r={5}
                    fill="#E75A24"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                </g>
              )}

              {/* Zéros visibles */}
              {roots.map((r, idx) => (
                <circle
                  key={`root-${idx}`}
                  cx={toSvgX(r)}
                  cy={toSvgY(0)}
                  r={4}
                  fill="#1D63B8"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              ))}
            </svg>
          </div>

          {/* Tableau de valeurs optionnel */}
          {showTable && valueTable.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-stone-200/80">
              <table className="w-full text-xs font-mono text-center">
                <thead className="bg-[#0F3833] text-white">
                  <tr>
                    <th className="py-2 px-3 text-left">x</th>
                    {valueTable.map((row, idx) => (
                      <th key={idx} className="py-2 px-2.5 font-semibold">
                        {formatNum(row.x, 2)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="bg-white">
                  <tr>
                    <td className="py-2 px-3 font-bold text-[#0F3833] text-left bg-[#FAF8F4]">
                      {primaryCurve?.label ?? 'f(x)'}
                    </td>
                    {valueTable.map((row, idx) => (
                      <td key={idx} className="py-2 px-2.5 text-stone-800 border-l border-stone-100">
                        {formatNum(row.y, 2)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FunctionPlotterTab;
