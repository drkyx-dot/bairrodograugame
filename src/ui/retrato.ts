import type { Rosto } from '../config/golpes';

const CABELOS: Readonly<Record<Rosto['corte'], (cor: string) => string>> = {
  louros: (c) => `<path d="M26 44q-4-26 24-27 28 1 24 27-4-13-12-14-14 6-28-1-7 4-8 15z" fill="${c}"/><g stroke="#4f8f3a" stroke-width="5" stroke-linecap="round"><path d="M24 40l-7-8M25 30l-5-10M33 21l-3-10M76 40l7-8M75 30l5-10M67 21l3-10"/></g>`,
  longo: (c) => `<path d="M22 84q-4-62 28-66 32 4 28 66l-13 2q5-30-2-47-16 2-26-7-9 12-3 54z" fill="${c}"/>`,
  cartola: (c) => `<path d="M27 46q-3 12 2 20M73 46q3 12-2 20" stroke="${c}" stroke-width="7" fill="none"/><path d="M33 4h34v27H33z" fill="#1c1f2b"/><path d="M33 23h34v6H33z" fill="#b3372c"/><path d="M19 30h62v6H19z" fill="#1c1f2b"/>`,
  topete: (c) => `<path d="M26 44q-5-22 8-29Q40-4 72 5q10 4 2 11 6 10 0 28-3-15-12-16-20 2-28-2-6 6-8 18z" fill="${c}"/>`,
  coroa: (c) => `<path d="M26 46q-3-22 24-23 27 1 24 23-5-12-12-13H38q-8 2-12 13z" fill="${c}"/><path d="M28 27l-4-21 14 10L50 2l12 14L76 6l-4 21z" fill="#f2b705"/><circle cx="50" cy="19" r="4" fill="#c92f2a"/>`,
  maestro: (c) => `<path d="M30 34Q8 26 14 46q-8 8 2 16 0 9 12 6l2-24zM70 34q22-8 16 12 8 8-2 16 0 9-12 6l-2-24z" fill="${c}"/><path d="M28 40q2-22 22-23 20 1 22 23-9-11-22-11t-22 11z" fill="${c}"/>`,
  plumas: (c) => `<g fill="${c}"><path d="M50 26Q34 10 40 1q12 4 10 25zM50 26Q66 10 60 1 48 5 50 26zM42 28Q20 20 21 9q14 0 21 19zM58 28q22-8 21-19-14 0-21 19z"/></g><path d="M27 42q0-18 23-18t23 18q-8-9-23-9t-23 9z" fill="#2c1c14"/>`,
  careca: (c) => `<path d="M26 54q-6-12 2-20l4 8zM74 54q6-12-2-20l-4 8z" fill="${c}"/><path d="M38 24q8-5 14-3" stroke="#fff" stroke-width="3" opacity=".6" fill="none" stroke-linecap="round"/>`,
};
const OCULOS: Readonly<Record<NonNullable<Rosto['oculos']>, string>> = {
  redondo: '<g fill="#fff6" stroke="#22262a" stroke-width="2.5"><circle cx="40" cy="48" r="8"/><circle cx="60" cy="48" r="8"/><path d="M48 48h4"/></g>',
  escuro: '<path d="M30 42h18l-1 9q-8 6-15 0zM52 42h18l-2 9q-8 6-15 0zM46 43h8" fill="#17191c" stroke="#17191c" stroke-width="2"/>',
  monoculo: '<g fill="#fff6" stroke="#c9922a" stroke-width="2.5"><circle cx="60" cy="48" r="8.5"/><path d="M67 53q6 14 2 26" fill="none"/></g>',
};

/** Retrato de quem atende. A boca e as sobrancelhas mudam com o `data-humor` de quem estiver em volta. */
export function retrato(r: Rosto): string {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill="${r.fundo}"/>
    <path d="M12 100q2-24 38-25 36 1 38 25z" fill="${r.roupa}"/><path d="M41 66h18v14q-9 7-18 0z" fill="${r.pele}"/>
    <ellipse cx="50" cy="48" rx="23" ry="27" fill="${r.pele}"/><path d="M50 50l-4 9h7" stroke="#0003" stroke-width="2.5" fill="none"/>
    <circle cx="40" cy="48" r="3" fill="#22262a"/><circle cx="60" cy="48" r="3" fill="#22262a"/>
    ${CABELOS[r.corte](r.cabelo)}${r.oculos ? OCULOS[r.oculos] : ''}
    <g class="humor-bom" stroke="#3a2418" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M35 39q5-4 10-1M55 38q5-3 10 1"/><path d="M41 64q9 9 18 0z" fill="#fff"/></g>
    <g class="humor-neutro" stroke="#3a2418" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M35 40h10M55 40h10M43 66h14"/></g>
    <g class="humor-ruim" stroke="#3a2418" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M35 37l10 4M65 37l-10 4M42 69q8-8 16 0"/></g>
    ${r.bigode ? '<path d="M50 60q-6-5-14 3 8 1 14-1 6 2 14 1-8-8-14-3z" fill="#4a352a"/>' : ''}</svg>`;
}
