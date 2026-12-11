export interface PlannedDayPost {
  day_number: number;
  angle: string;
  headline: string;
  subtext: string;
  visual_prompt: string;
  ai_tone: string;
  ai_accent_hex: string;
  ai_template: 'editorial' | 'quote' | 'minimal' | 'frame';
  fb_caption: string;
  li_caption: string;
}

const ACCENTS = ['#10B981', '#38BDF8', '#F59E0B', '#A78BFA', '#F43F5E', '#E4E4E7'];
const TEMPLATES: Array<'editorial' | 'quote' | 'minimal' | 'frame'> = [
  'editorial',
  'quote',
  'minimal',
  'frame',
];

function buildFallback30DayPlan(topic: string): PlannedDayPost[] {
  const cleanTopic = topic.trim();
  const frameworks = [
    'Myth Busting', 'Quick Win', 'Costly Mistake', 'Step-by-Step Playbook', 'Hard Truth',
    'Mini Case Study', '3-Point Checklist', 'Behind the Scenes', 'ROI Breakdown', 'Industry Trend',
    'FAQ Deep Dive', 'Tool Stack', 'Before vs After', 'Contrarian Take', 'Beginner Trap',
    'Pro Workflow', 'Time Saver', 'Money Leak Fix', 'Daily Habit', 'Strategy Shift',
    'Client Story', 'Framework Guide', 'Common Question', 'Hidden Opportunity', 'Execution Rule',
    'Scaling Blueprint', 'Audit Checklist', 'Mindset Shift', '90-Day Vision', 'Action Plan CTA',
  ];

  return frameworks.map((fw, idx) => {
    const day = idx + 1;
    return {
      day_number: day,
      angle: `${fw}: ${cleanTopic}`,
      headline: `${fw.toUpperCase()} — DAY ${day}`,
      subtext: `Practical insight on ${cleanTopic.slice(0, 55)}`,
      visual_prompt: `Clean commercial studio photography representing ${cleanTopic}, modern desk and analytics vibe, NO text, NO words, NO logos`,
      ai_tone: day % 2 === 0 ? 'Sharp Executive' : 'Conversational Mentor',
      ai_accent_hex: ACCENTS[idx % ACCENTS.length],
      ai_template: TEMPLATES[idx % TEMPLATES.length],
      fb_caption: `Most people get ${cleanTopic} completely wrong — and it quietly costs them months of wasted effort.\n\nWhen you look closely at ${fw.toLowerCase()}, the real difference rarely comes from doing more random tasks. It comes from identifying the exact bottleneck that slows down results and fixing it with a clear, repeatable system.\n\nStart small today: review what is actually driving outcomes right now, cut out the noise that adds zero value, and double down on the one move that compounds every single week. Consistency beats complexity every time.\n\nWhat has been your biggest challenge with ${cleanTopic} lately? Drop your thoughts in the comments below!\n\n#GrowthStrategy #BusinessGrowth #DigitalMarketing #SmartExecution #DailyInsights`,
      li_caption: `Here is a hard truth about ${cleanTopic} that most teams realize too late.\n\nWe often chase complex hacks while ignoring the fundamentals of ${fw.toLowerCase()}. Across high-performing brands, predictable growth almost always comes down to disciplined execution:\n\n• Audit the baseline first — know exactly where time, attention, or budget is leaking before making changes.\n• Simplify the workflow — turn one-off wins into a documented weekly process anyone on the team can follow.\n• Measure what matters — track leading indicators every 7 days instead of waiting until the end of the quarter.\n• Iterate fast — cut underperforming tactics quickly and reinvest into what proves real traction.\n\nSustainable scaling is rarely about working harder; it is about removing friction from the right levers.\n\nWhich of these four steps is your biggest priority this week?\n\n#Leadership #Strategy #Growth #BusinessExecution #LinkedInTips`,
    };
  });
}

async function discoverActiveModels(
  apiKey: string,
  mode: 'text' | 'image'
): Promise<string[]> {
  const defaultList =
    mode === 'text'
      ? ['gemini-3.5-flash-lite', 'gemini-3.5-flash']
      : ['gemini-3.1-flash-image', 'gemini-2.5-flash-image'];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      { signal: controller.signal }
    );
    if (!res.ok) return defaultList;

    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };

    const all = (data.models || [])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => String(m.name).replace(/^models\//, ''));

    const filtered =
      mode === 'text'
        ? all.filter(
            (name) =>
              /gemini/i.test(name) &&
              /flash/i.test(name) &&
              !/(image|audio|tts|embed|live|robotics|computer|deep-research|vision|gemma)/i.test(name)
          )
        : all.filter((name) => /gemini/i.test(name) && /image/i.test(name));

    if (filtered.length === 0) return defaultList;

    const sorted = filtered.sort((a, b) => {
      const aLite = /lite/i.test(a) ? 1 : 0;
      const bLite = /lite/i.test(b) ? 1 : 0;
      if (aLite !== bLite) return bLite - aLite;
      return b.localeCompare(a);
    });

    const picked = Array.from(new Set(sorted)).slice(0, 3);
    console.log(`Active Gemini ${mode} models:`, picked);
    return picked;
  } catch {
    return defaultList;
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonArray(rawText: string): PlannedDayPost[] | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    const slice = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(slice);
    return Array.isArray(parsed) ? (parsed as PlannedDayPost[]) : null;
  } catch {
    return null;
  }
}

async function generateGeminiBatch(
  apiKey: string,
  models: string[],
  topic: string,
  startDay: number,
  endDay: number,
  focus: string,
  deadline: number
): Promise<PlannedDayPost[] | null> {
  const count = endDay - startDay + 1;
  const prompt = `Create ${count} COMPLETELY UNIQUE, high-impact social media posts (Days ${startDay} to ${endDay}) for: "${topic}".
Phase focus: ${focus}.
Return ONLY a valid JSON array of ${count} objects with exact keys:
- day_number (integer ${startDay}..${endDay})
- angle (short unique angle, 3-5 words)
- headline (bold punchy graphic headline, 3-6 words, NO emojis, NO "Day X")
- subtext (sharp supporting line for graphic, 6-10 words)
- visual_prompt (photorealistic commercial agency photography prompt for this post, NO text, NO words, NO logos)
- ai_tone (2 words, e.g. "Bold Agency")
- ai_accent_hex (one of "#10B981", "#38BDF8", "#F59E0B", "#A78BFA", "#F43F5E")
- ai_template (one of "editorial", "quote", "minimal", "frame")
- fb_caption (LENGTHY & engaging Facebook post, 120-160 words: strong opening hook + 3 well-written paragraphs separated by \\n\\n with real tips/examples/storytelling + engaging CTA question + 4-5 relevant hashtags)
- li_caption (LENGTHY & authoritative LinkedIn post, 150-200 words: scroll-stopping hook + brief context paragraph + 4 detailed actionable bullet points using "• " with clear explanation + strong takeaway line + closing discussion question + 4-5 relevant hashtags)

Make every single post deeply valuable, human-sounding, specific to "${topic}", and cleanly formatted with line breaks (\\n\\n).`;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 6000) break;

    const timeoutMs = Math.min(24000, remaining);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(
        `[https://generativelanguage.googleapis.com/v1beta/models/$](https://generativelanguage.googleapis.com/v1beta/models/$){model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.85,
              maxOutputTokens: 8192,
            },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        console.error(`Gemini ${model} failed (${res.status}):`, errText.slice(0, 220));
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const parsed = extractJsonArray(rawText);
      if (parsed && parsed.length >= 4) {
        return parsed.slice(0, count);
      }
    } catch (err) {
      console.error(`Gemini ${model} batch ${startDay}-${endDay} error:`, err);
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export async function generate30DayPlan(topic: string): Promise<PlannedDayPost[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  const fallback = buildFallback30DayPlan(topic);
  if (!apiKey) return fallback;

  // Hard 42-second cap: guarantees Vercel 60s timeout can NEVER happen
  const deadline = Date.now() + 42000;

  try {
    const models = await discoverActiveModels(apiKey, 'text');

    // 3 fast parallel batches of 10 days each
    const [b1, b2, b3] = await Promise.all([
      generateGeminiBatch(
        apiKey,
        models,
        topic,
        1,
        10,
        'Hooks, Myths, Relatable Pain Points & Quick Wins',
        deadline
      ),
      generateGeminiBatch(
        apiKey,
        models,
        topic,
        11,
        20,
        'Playbooks, Mistakes, Checklists, Comparisons & Behind the Scenes',
        deadline
      ),
      generateGeminiBatch(
        apiKey,
        models,
        topic,
        21,
        30,
        'Case Studies, Stories, Contrarian Takes, Pro Tips & Strong CTAs',
        deadline
      ),
    ]);

    if (!b1 && !b2 && !b3) {
      return fallback;
    }

    const combined = [
      ...(b1 || fallback.slice(0, 10)),
      ...(b2 || fallback.slice(10, 20)),
      ...(b3 || fallback.slice(20, 30)),
    ];

    return Array.from({ length: 30 }, (_, idx) => {
      const item = combined[idx] || fallback[idx];
      const hex = String(item.ai_accent_hex || '');
      return {
        day_number: idx + 1,
        angle: String(item.angle || fallback[idx].angle),
        headline: String(item.headline || fallback[idx].headline),
        subtext: String(item.subtext || fallback[idx].subtext),
        visual_prompt: String(item.visual_prompt || fallback[idx].visual_prompt),
        ai_tone: String(item.ai_tone || 'Executive'),
        ai_accent_hex: /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : ACCENTS[idx % ACCENTS.length],
        ai_template: TEMPLATES.includes(item.ai_template)
          ? item.ai_template
          : TEMPLATES[idx % TEMPLATES.length],
        fb_caption: String(item.fb_caption || fallback[idx].fb_caption),
        li_caption: String(item.li_caption || fallback[idx].li_caption),
      };
    });
  } catch (err) {
    console.error('Gemini 30-day plan fatal fallback:', err);
    return fallback;
  }
}

export async function generateCleanBackgroundDataUri(visualPrompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const safePrompt = `${visualPrompt}. Ultra-clean commercial agency photography, crisp studio lighting, sharp focus, zero text, no words, no letters, no watermarks, clean composition.`;
  const models = await discoverActiveModels(apiKey, 'image');

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(
        `[https://generativelanguage.googleapis.com/v1beta/models/$](https://generativelanguage.googleapis.com/v1beta/models/$){model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: safePrompt }] }],
            generationConfig: { responseModalities: ['IMAGE'] },
          }),
        }
      );

      if (!res.ok) continue;

      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part?.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          return `data:${mime};base64,${part.inlineData.data}`;
        }
      }
    } catch {
      // Try next image model
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
