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

const TEXT_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const IMAGE_MODELS = [
  'gemini-nano-banana-3',
  'gemini-nano-banana-2.1',
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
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
      fb_caption: `Day ${day} — ${fw}\n\nMost people overcomplicate ${cleanTopic}. Focus on one repeatable action today and track the result.\n\nWhat has worked best for you so far? Drop a comment below.\n\n#Growth #Strategy #BusinessTips #Automation`,
      li_caption: `Day ${day}: ${fw} for ${cleanTopic}.\n\nHere is the simple playbook:\n• Audit what is currently wasting time or budget\n• Standardize one repeatable workflow\n• Measure results weekly instead of guessing\n\nWhich step are you focusing on this week?\n\n#Leadership #Strategy #Growth #Business`,
    };
  });
}

async function generateGeminiBatch(
  apiKey: string,
  topic: string,
  startDay: number,
  endDay: number,
  focus: string
): Promise<PlannedDayPost[] | null> {
  const count = endDay - startDay + 1;
  const prompt = `Create ${count} COMPLETELY UNIQUE, agency-grade social media posts (Days ${startDay} to ${endDay}) for: "${topic}".
Phase focus: ${focus}.
Return ONLY a valid JSON array of ${count} objects with these exact keys:
- day_number (integer ${startDay}..${endDay})
- angle (short unique content angle, 3-6 words)
- headline (bold agency headline, 3-6 punchy words, NO emojis, NO "Day X")
- subtext (sharp supporting line, 6-12 words)
- visual_prompt (photorealistic commercial photography prompt for this exact post, bright or studio-lit agency aesthetic, NO text, NO words, NO logos)
- ai_tone (e.g., "Bold Agency", "Data-Driven", "Direct Mentor")
- ai_accent_hex (one of "#10B981", "#38BDF8", "#F59E0B", "#A78BFA", "#F43F5E")
- ai_template (one of "editorial", "quote", "minimal", "frame")
- fb_caption (2 short engaging paragraphs specific to this post + 1 question + 3 hashtags)
- li_caption (strong hook + 3 short actionable bullet points + closing question + 3 hashtags)

Make every single day deeply specific to "${topic}" with zero generic filler.`;

  for (const model of TEXT_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.85,
            },
          }),
        }
      );

      if (!res.ok) {
        console.error(`Gemini ${model} failed (${res.status}):`, await res.text());
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as PlannedDayPost[];
      if (Array.isArray(parsed) && parsed.length >= 5) {
        return parsed.slice(0, count);
      }
    } catch (err) {
      console.error(`Gemini ${model} error:`, err);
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

  try {
    // 2 parallel batches (15 + 15) finish fast and avoid Vercel timeout
    const [batch1, batch2] = await Promise.all([
      generateGeminiBatch(
        apiKey,
        topic,
        1,
        15,
        'Myth-Busting, Costly Mistakes, Quick Wins, Hard Truths & Frameworks'
      ),
      generateGeminiBatch(
        apiKey,
        topic,
        16,
        30,
        'Case Studies, ROI Breakdowns, Playbooks, Checklists & Scaling Strategies'
      ),
    ]);

    if (!batch1 && !batch2) {
      return fallback;
    }

    const combined = [...(batch1 || fallback.slice(0, 15)), ...(batch2 || fallback.slice(15, 30))];

    return Array.from({ length: 30 }, (_, idx) => {
      const item = combined[idx] || fallback[idx];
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
    console.error('Gemini 30-day plan fatal fallback:', err);
    return fallback;
  }
}

export async function generateCleanBackgroundDataUri(visualPrompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const safePrompt = `${visualPrompt}. Ultra-clean commercial agency photography, crisp studio lighting, sharp focus, zero text, no words, no letters, no watermarks, clean composition.`;

  for (const model of IMAGE_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: safePrompt }] }],
            generationConfig: { responseModalities: ['IMAGE'] },
          }),
        }
      );

      if (!res.ok) {
        console.error(`Image model ${model} failed (${res.status})`);
        continue;
      }

      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part?.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          return `data:${mime};base64,${part.inlineData.data}`;
        }
      }
    } catch (err) {
      console.error(`Image model ${model} error:`, err);
    }
  }

  return null;
}
