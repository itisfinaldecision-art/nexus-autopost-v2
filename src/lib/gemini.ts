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
      visual_prompt: `Minimalist dark obsidian studio scene representing ${cleanTopic}, luxury cinematic lighting, NO text, NO words, NO logos`,
      ai_tone: day % 2 === 0 ? 'Sharp Executive' : 'Conversational Mentor',
      ai_accent_hex: ACCENTS[idx % ACCENTS.length],
      ai_template: TEMPLATES[idx % TEMPLATES.length],
      fb_caption: `Day ${day} — ${fw}\n\nMost people overcomplicate ${cleanTopic}. Focus on one repeatable action today and track the result.\n\nWhat has worked best for you so far? Drop a comment below.\n\n#Growth #Strategy #BusinessTips #Automation`,
      li_caption: `Day ${day}: ${fw} for ${cleanTopic}.\n\nHere is the simple playbook:\n• Audit what is currently wasting time or budget\n• Standardize one repeatable workflow\n• Measure results weekly instead of guessing\n\nWhich step are you focusing on this week?\n\n#Leadership #Strategy #Growth #Business`,
    };
  });
}

export async function generate30DayPlan(topic: string): Promise<PlannedDayPost[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallback30DayPlan(topic);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000); // 25s max wait, never hits Vercel 60s timeout

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Create a 30-day unique social media plan for: "${topic}".
Return ONLY a valid JSON array of 30 objects with keys:
day_number (1..30), angle (short), headline (3-6 words, no emojis), subtext (6-12 words), visual_prompt (short dark luxury studio prompt, NO text/logos), ai_tone, ai_accent_hex (#10B981/#38BDF8/#F59E0B/#A78BFA/#F43F5E), ai_template (editorial/quote/minimal/frame), fb_caption (2 short paragraphs + 3 hashtags), li_caption (hook + 3 short bullets + question + 3 hashtags).
Keep every field concise and punchy.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.8,
          },
        }),
      }
    );

    if (!res.ok) {
      console.error('Gemini failed, using fallback plan:', res.status, await res.text());
      return buildFallback30DayPlan(topic);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return buildFallback30DayPlan(topic);
    }

    const parsed = JSON.parse(rawText) as PlannedDayPost[];
    if (!Array.isArray(parsed) || parsed.length < 5) {
      return buildFallback30DayPlan(topic);
    }

    const fallback = buildFallback30DayPlan(topic);
    return Array.from({ length: 30 }, (_, idx) => {
      const item = parsed[idx] || fallback[idx];
      return {
        day_number: idx + 1,
        angle: String(item.angle || fallback[idx].angle),
        headline: String(item.headline || fallback[idx].headline),
        subtext: String(item.subtext || fallback[idx].subtext),
        visual_prompt: String(item.visual_prompt || fallback[idx].visual_prompt),
        ai_tone: String(item.ai_tone || 'Executive'),
        ai_accent_hex: /^#[0-9A-Fa-f]{6}$/.test(item.ai_accent_hex)
          ? item.ai_accent_hex
          : ACCENTS[idx % ACCENTS.length],
        ai_template: ['editorial', 'quote', 'minimal', 'frame'].includes(item.ai_template)
          ? item.ai_template
          : TEMPLATES[idx % TEMPLATES.length],
        fb_caption: String(item.fb_caption || fallback[idx].fb_caption),
        li_caption: String(item.li_caption || fallback[idx].li_caption),
      };
    });
  } catch (err) {
    console.error('Gemini timeout/error, using fallback plan:', err);
    return buildFallback30DayPlan(topic);
  } finally {
    clearTimeout(timer);
  }
}

export async function generateCleanBackgroundDataUri(visualPrompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const safePrompt = `${visualPrompt}. Ultra clean studio photography, moody dark luxury aesthetic, zero text, no words, no letters, no watermarks, centered composition with generous margin around edges.`;

  try {
    const imagenRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt: safePrompt }],
          parameters: { sampleCount: 1, aspectRatio: '1:1' },
        }),
      }
    );
    if (imagenRes.ok) {
      const json = await imagenRes.json();
      const b64 = json?.predictions?.[0]?.bytesBase64Encoded;
      if (b64) return `data:image/jpeg;base64,${b64}`;
    }
  } catch {
    // Fall through
  }

  try {
    const flashRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: safePrompt }] }],
          generationConfig: { responseModalities: ['IMAGE'] },
        }),
      }
    );
    if (flashRes.ok) {
      const json = await flashRes.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part?.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          return `data:${mime};base64,${part.inlineData.data}`;
        }
      }
    }
  } catch {
    // Fall back to procedural gradient
  }

  return null;
}
