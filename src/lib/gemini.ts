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

async function generateBatch(
  apiKey: string,
  topic: string,
  startDay: number,
  endDay: number,
  phaseFocus: string
): Promise<PlannedDayPost[]> {
  const count = endDay - startDay + 1;

  const systemInstruction = `You are an autonomous Chief Content Officer and Social Media Strategist.
Plan ${count} COMPLETELY UNIQUE, non-repeating daily social media posts (Days ${startDay} to ${endDay}) for Facebook Pages and LinkedIn.

CRITICAL RULES:
1. Phase Focus for Days ${startDay}-${endDay}: ${phaseFocus}. Never repeat angles or hooks.
2. For each day, autonomously pick:
  - ai_tone (e.g. "Sharp Executive", "Conversational Mentor", "Bold Contrarian", "Data-Driven Strategist")
  - ai_accent_hex (one of "#10B981", "#38BDF8", "#F59E0B", "#A78BFA", "#F43F5E", "#E4E4E7")
  - ai_template (one of: "editorial", "quote", "minimal", "frame")
3. headline: Punchy 3-7 word visual headline for a 1080x1080 graphic (no emojis, match user's language).
4. subtext: 1 short supporting line (6-14 words).
5. visual_prompt: Concise studio photography/3D prompt. MUST include "NO text, NO words, NO logos, dark luxury cinematic lighting".
6. fb_caption: Engaging Facebook post (2-3 short paragraphs + 3-4 hashtags).
7. li_caption: Skimmable LinkedIn post with strong hook, 3 concise bullet insights, closing question + 3-4 hashtags.

Return ONLY a valid JSON array of exactly ${count} objects.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Create Days ${startDay} to ${endDay} (${count} unique posts) for this mission:
"${topic}"

Return a JSON array of ${count} items with exact keys: day_number (${startDay}..${endDay}), angle, headline, subtext, visual_prompt, ai_tone, ai_accent_hex, ai_template, fb_caption, li_caption.`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.9,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini planning failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error(`Gemini returned an empty response for Days ${startDay}-${endDay}.`);
  }

  const parsed = JSON.parse(rawText) as PlannedDayPost[];
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`Gemini did not return a valid JSON array for Days ${startDay}-${endDay}.`);
  }

  return parsed.slice(0, count);
}

export async function generate30DayPlan(topic: string): Promise<PlannedDayPost[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing in environment variables.');
  }

  // Run 3 batches of 10 days in parallel (~10-15s total instead of 60s+ timeout)
  const [batch1, batch2, batch3] = await Promise.all([
    generateBatch(apiKey, topic, 1, 10, 'Awareness, Myth-Busting, Hard Truths & Costly Mistakes'),
    generateBatch(apiKey, topic, 11, 20, 'Step-by-Step Playbooks, Frameworks, Checklists & Mini Case Studies'),
    generateBatch(apiKey, topic, 21, 30, 'Data/ROI Breakdowns, Behind-the-Scenes, Industry Trends & High-Converting CTAs'),
  ]);

  const combined = [...batch1, ...batch2, ...batch3];

  return combined.slice(0, 30).map((item, idx) => ({
    day_number: idx + 1,
    angle: String(item.angle || `Day ${idx + 1} Insight`),
    headline: String(item.headline || `Day ${idx + 1}`),
    subtext: String(item.subtext || ''),
    visual_prompt: String(
      item.visual_prompt || 'Minimalist dark obsidian studio lighting, luxury editorial background, no text'
    ),
    ai_tone: String(item.ai_tone || 'Executive'),
    ai_accent_hex: /^#[0-9A-Fa-f]{6}$/.test(item.ai_accent_hex) ? item.ai_accent_hex : '#10B981',
    ai_template: ['editorial', 'quote', 'minimal', 'frame'].includes(item.ai_template)
      ? item.ai_template
      : 'editorial',
    fb_caption: String(item.fb_caption || ''),
    li_caption: String(item.li_caption || ''),
  }));
}

/**
 * Generates an AI background image via Imagen 3 (or Gemini native image generation fallback).
 * Returns a base64 Data URI string or null if unavailable.
 * Note: The compositor zooms/crops 14% around edges so any corner AI watermark is completely removed.
 */
export async function generateCleanBackgroundDataUri(visualPrompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const safePrompt = `${visualPrompt}. Ultra clean studio photography, moody dark luxury aesthetic, zero text, no words, no letters, no watermarks, centered composition with generous margin around edges.`;

  // Attempt 1: Imagen 3 via Gemini API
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
      if (b64) {
        return `data:image/jpeg;base64,${b64}`;
      }
    }
  } catch {
    // Fall through to Gemini native image generation
  }

  // Attempt 2: Gemini 2.5 Flash Image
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
    // Fall back to luxury procedural gradient in ImageResponse
  }

  return null;
}
