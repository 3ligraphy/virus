// Points and challenges, kept in this browser only (localStorage key cityshield.v1).
// Points are derived from the saved progress, so they can never be counted twice.

export type TaskId = 'compare' | 'shield' | 'maquette' | 'plate' | 'real';

export interface Progress {
  quiz: Record<string, boolean>; // question id -> answered correctly on the first try
  tasks: Partial<Record<TaskId, boolean>>;
  name: string;
}

const KEY = 'cityshield.v1';
export const BADGE_AT = 150;
export const QUIZ_POINTS = 10;

export const TASKS: { id: TaskId; label: string; pts: number }[] = [
  { id: 'compare', label: 'شغّل مقارنة «بدون وقاية» مع إعداداتك في المحاكي', pts: 20 },
  { id: 'shield', label: 'احمِ المستشفى: مقارنة لا يتجاوز فيها الضغط 12 سريرًا', pts: 20 },
  { id: 'maquette', label: 'أكمل الجولات الثلاث في الماكيت الرقمي', pts: 20 },
  { id: 'plate', label: 'كوّن طبقًا يغطي 7 عناصر غذائية على الأقل', pts: 20 },
  { id: 'real', label: 'استكشف أرقام دولة في قسم «الواقع الآن»', pts: 10 },
];

function blank(): Progress { return { quiz: {}, tasks: {}, name: '' }; }

export function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const v = JSON.parse(raw) as Partial<Progress>;
    return { quiz: v.quiz ?? {}, tasks: v.tasks ?? {}, name: typeof v.name === 'string' ? v.name : '' };
  } catch { return blank(); }
}

function save(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable: progress lasts this visit only */ }
  window.dispatchEvent(new CustomEvent('cs:progress', { detail: p }));
}

let state: Progress | null = null;
export function get(): Progress { return (state ??= load()); }

export function total(p: Progress = get()): number {
  const q = Object.values(p.quiz).filter(Boolean).length * QUIZ_POINTS;
  return q + TASKS.reduce((s, t) => s + (p.tasks[t.id] ? t.pts : 0), 0);
}

export function complete(id: TaskId) {
  const p = get();
  if (p.tasks[id]) return;
  p.tasks[id] = true; save(p);
  const t = TASKS.find((x) => x.id === id);
  if (t) toast(`+${t.pts} نقطة: ${t.label}`);
}

export function answer(qid: string, correct: boolean) {
  const p = get();
  if (qid in p.quiz) return false;
  p.quiz[qid] = correct; save(p);
  if (correct) toast(`+${QUIZ_POINTS} نقاط`);
  return true;
}

export function setName(name: string) { const p = get(); p.name = name.slice(0, 40); save(p); }

export function reset() { state = blank(); save(state); }

let timer = 0;
export function toast(msg: string) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(timer); timer = window.setTimeout(() => el.classList.remove('show'), 2600);
}
