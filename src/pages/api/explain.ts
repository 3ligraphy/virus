// AI explanation of a simulator comparison, in Arabic.
import type { APIRoute } from 'astro';
import { gemini, json, limited, Unavailable } from '../../lib/server/gemini';

export const prerender = false;

interface Stats { total: number; peak: number; peakH: number; overDays: number }
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0);
const stats = (s: Partial<Stats> = {}): Stats => ({ total: num(s.total), peak: num(s.peak), peakH: num(s.peakH), overDays: num(s.overDays) });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let body: { params?: Record<string, unknown>; base?: Partial<Stats>; mine?: Partial<Stats>; population?: unknown; beds?: unknown } = {};
  try { body = await request.json(); } catch { return json({ error: 'طلب غير صالح' }, 400); }
  if (limited(clientAddress ?? 'anon')) return json({ error: 'طلبات كثيرة، انتظر دقيقة.' }, 429);
  const p = body.params ?? {};
  const pct = (v: unknown) => `${Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 100)}%`;
  const on = (v: unknown) => (v === true ? 'مفعّل' : 'غير مفعّل');
  const b = stats(body.base), m = stats(body.mine);
  const prompt = `أنت معلم علوم تشرح لطلاب المدارس نتيجة محاكاة تعليمية مبسطة لانتشار فيروس في مدينة فيها ${num(body.population) || 400} ساكن ومستشفى فيه ${num(body.beds) || 12} سريرًا.
إعدادات الطالب: كمامات ${pct(p.mask)}، تطعيم ${pct(p.vacc)}، التباعد ${on(p.dist)}، التهوية ${on(p.vent)}، غسل اليدين ${on(p.hyg)}.
بدون وقاية: أُصيب ${b.total}، أعلى عدد مصابين معًا ${b.peak}، أعلى طلب على الأسرّة ${b.peakH}، أيام بلا سرير متاح ${b.overDays}.
بإعدادات الطالب: أُصيب ${m.total}، أعلى عدد مصابين معًا ${m.peak}، أعلى طلب على الأسرّة ${m.peakH}، أيام بلا سرير متاح ${m.overDays}.
اكتب بالعربية الفصحى البسيطة 3 إلى 5 جمل: ماذا تغيّر وبأي نسبة تقريبًا، ولماذا يهم ألا يتجاوز المرضى سعة المستشفى، واقتراح واحد لتجربة إعداد آخر. اذكر في النهاية أن هذه محاكاة تعليمية وليست توقعًا طبيًا. بدون عناوين أو تنسيق Markdown.`;
  try {
    return json({ text: (await gemini(prompt, { maxTokens: 500 })).trim() });
  } catch (e) {
    if (e instanceof Unavailable) return json({ error: 'unavailable' }, 503);
    console.error(e);
    return json({ error: 'تعذّر الشرح الآن.' }, 502);
  }
};
