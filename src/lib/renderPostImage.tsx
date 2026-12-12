import React from 'react';
import { ImageResponse } from 'next/og';

export interface RenderPostInput {
  headline: string;
  subtext: string;
  angle: string;
  dayNumber: number;
  accentHex: string;
  template: string;
  visualPrompt: string;
}

const GEMINI_HOST = 'generativelanguage.googleapis.com';

type NicheType = 'freefire' | 'gaming' | 'ecommerce' | 'creator' | 'education' | 'lifestyle';

interface RawGeneratedImage {
  data: string;
  mimeType: string;
}

function box(
  style: React.CSSProperties,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement('div', { style }, ...children);
}

function parseBrandAndScene(rawVisualPrompt: string): {
  brandName: string;
  cleanScene: string;
} {
  const match = rawVisualPrompt.match(/^\[BRAND:\s*([^\]]+)\]\s*/i);
  if (match?.[1]) {
    return {
      brandName: match[1].trim(),
      cleanScene: rawVisualPrompt.replace(/^\[BRAND:\s*[^\]]+\]\s*/i, '').trim(),
    };
  }
  return {
    brandName: '',
    cleanScene: rawVisualPrompt.trim(),
  };
}

function detectNiche(text: string): NicheType {
  const t = text.toLowerCase();

  if (
    /\b(free\s*fire|freefire|ff|booyah|garena|alok|chrono|k\s*character|red\s*dot|one\s*tap|onetap|custom\s*hud|dpi)\b/i.test(
      t
    ) ||
    (/\b(headshot|headshots)\b/i.test(t) && /\b(sensitivity|aim|settings|mobile|game)\b/i.test(t))
  ) {
    return 'freefire';
  }

  if (
    /\b(gaming|gamer|esports|pubg|bgmi|cod|valorant|gta|fortnite|roblox|minecraft|headshot|headshots|sensitivity|clutch|rank\s*push|squad|sniper|fps|battle\s*royale|gameplay|pro\s*player|streamer|crosshair|recoil)\b/i.test(
      t
    )
  ) {
    return 'gaming';
  }

  if (
    /\b(amazon|shopify|ecom|ecommerce|ppc|store|agency|sales|marketing|business|brand|roi|acos|sourcing|ads|ad\s*spend|funnel|checkout|dropship|client|product\s*launch|conversion|woocommerce|ecomife|walmart|ebay|wholesale|private\s*label)\b/i.test(
      t
    )
  ) {
    return 'ecommerce';
  }

  if (
    /\b(youtube|yt|automation|faceless|video|ai|tech|saas|software|crypto|finance|trading|reels|tiktok|shorts|viral|channel|script|workflow|app|coding)\b/i.test(
      t
    )
  ) {
    return 'creator';
  }

  if (
    /\b(education|educational|study|learn|student|course|exam|school|skill|career|book|science|history|psychology|ethology|brain|mindset|habit|productivity|teacher)\b/i.test(
      t
    )
  ) {
    return 'education';
  }

  return 'lifestyle';
}

function sanitizeVisualScene(text: string): string {
  return text
    .replace(/\bheadshots?\b/gi, 'precision esports aim highlights')
    .replace(/\bkills?\b/gi, 'pro eliminations')
    .replace(/\bshooting\b/gi, 'tactical aiming')
    .replace(/\bshoot\b/gi, 'aim')
    .replace(/\bguns?\b/gi, 'futuristic cyber esports gear')
    .replace(/\bblood\b/gi, 'glowing neon sparks')
    .replace(/\bviolent|violence|gore|death|dead\b/gi, 'intense esports action');
}

function buildVipPosterPrompt(
  input: RenderPostInput,
  niche: NicheType,
  brandName: string,
  cleanSceneRaw: string,
  safeRetry: boolean
): string {
  const cleanHeadline = (input.headline || '').trim().slice(0, 58);
  const cleanSubtext = (input.subtext || '').trim().slice(0, 82);
  const cleanScene = sanitizeVisualScene(cleanSceneRaw || input.angle || '');
  const upperBrand = brandName ? brandName.toUpperCase() : '';

  const brandBlock = upperBrand
    ? `BRAND IDENTITY: Include a sleek minimalist emblem paired with exact brand text "${upperBrand}" cleanly placed in the top-left safe zone and in a refined bottom footer bar. Spell "${upperBrand}" accurately; never add fake phone numbers, fake websites, or random placeholder text.`
    : `BRAND IDENTITY: Keep the poster clean and authoritative without inventing fake company names, URLs, or contact details.`;

  const safeZoneRule =
    'COMPOSITION RULES: Square 1:1 VIP social media poster. Keep all text, logos, emblems, and main subjects inside the central 82% safe zone with clean visual margin from all four outer edges. Crisp readable typography, zero clutter, zero gibberish text, zero watermarks.';

  if (niche === 'ecommerce' || (upperBrand && niche !== 'freefire' && niche !== 'gaming')) {
    return `Design a high-impact, VIP commercial agency social media poster.
${brandBlock}
VISUAL DIRECTION: ${cleanScene}. Minimalist high-contrast luxury agency art direction — deep midnight navy, charcoal, or crisp commercial studio tones with brushed gold or emerald accents, sharp studio lighting, clean commercial hierarchy, zero clutter.
TYPOGRAPHY: Bold, sharp agency headline reading "${cleanHeadline.toUpperCase()}" with a clean accent highlight and crisp supporting line "${cleanSubtext}".
${safeZoneRule}`;
  }

  if (niche === 'freefire') {
    const headlineText = safeRetry ? 'PRO AIM & SENSITIVITY' : cleanHeadline.toUpperCase();
    const emblemText = upperBrand ? `"${upperBrand}" + "FF"` : 'fiery "FF" emblem';
    return `Design a VIP battle-royale esports gaming poster in Free Fire tournament style.
VISUAL DIRECTION: Stylized 3D battle-royale characters in sleek tactical outfits with dramatic fiery orange, gold, and cyan rim lighting, glowing HUD targeting accents, and dynamic stadium depth.
BADGE & LOGO: Place a crisp metallic ${emblemText} badge in the upper-left safe zone.
TYPOGRAPHY: Bold 3D metallic esports headline at the bottom reading "${headlineText}" with subtitle "${cleanSubtext}".
${safeZoneRule}`;
  }

  if (niche === 'gaming') {
    const headlineText = safeRetry ? 'LEVEL UP YOUR GAME' : cleanHeadline.toUpperCase();
    return `Design a VIP esports and gaming social media poster for: ${cleanScene}.
VISUAL DIRECTION: Stylized 3D pro gamers and high-energy gaming scene with neon cyan, gold, and deep obsidian contrast, dramatic rim light, and clean composition.
${brandBlock}
TYPOGRAPHY: Bold esports poster headline reading "${headlineText}" with subtitle "${cleanSubtext}".
${safeZoneRule}`;
  }

  if (niche === 'creator') {
    return `Design a VIP YouTube automation and AI creator studio poster for: ${cleanScene}.
VISUAL DIRECTION: Dark obsidian and brushed gold creator studio aesthetic, sleek 3D play/analytics/AI visual elements, crisp rim lighting, and clean negative space.
${brandBlock}
TYPOGRAPHY: Bold high-contrast headline reading "${cleanHeadline.toUpperCase()}" with subtitle "${cleanSubtext}".
${safeZoneRule}`;
  }

  if (niche === 'education') {
    return `Design a VIP modern editorial educational poster for: ${cleanScene}.
VISUAL DIRECTION: Crisp studio photography or refined 3D visual metaphor, balanced composition, clean color grading, and high legibility.
${brandBlock}
TYPOGRAPHY: Bold editorial headline reading "${cleanHeadline.toUpperCase()}" with subtitle "${cleanSubtext}".
${safeZoneRule}`;
  }

  return `Design a VIP editorial social media poster for: ${cleanScene}.
VISUAL DIRECTION: High-contrast editorial photography or studio visual with rich depth and clean lighting.
${brandBlock}
TYPOGRAPHY: Bold modern headline reading "${cleanHeadline.toUpperCase()}" with subtitle "${cleanSubtext}".
${safeZoneRule}`;
}

async function discoverBestImageModels(apiKey: string): Promise<string[]> {
  const fallbackModels = [
    'gemini-3.1-flash-image',
    'gemini-3.1-flash-lite-image',
    'gemini-3.1-flash-image-preview',
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://${GEMINI_HOST}/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return fallbackModels;

    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };

    const imageModels = (data.models || [])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => String(m.name).replace(/^models\//, ''))
      .filter((name) => /(gemini.*image|nano-banana)/i.test(name));

    if (imageModels.length === 0) return fallbackModels;

    const score = (name: string): number => {
      let s = 0;
      if (/flash-image/i.test(name) && !/lite/i.test(name)) s += 100;
      else if (/flash-lite-image/i.test(name)) s += 90;
      else if (/flash.*image/i.test(name)) s += 80;
      else if (/nano-banana/i.test(name)) s += 40;
      else if (/pro-image/i.test(name)) s += 20;
      if (!/preview/i.test(name)) s += 10;
      return s;
    };

    const sorted = Array.from(new Set(imageModels)).sort((a, b) => {
      const diff = score(b) - score(a);
      return diff !== 0 ? diff : b.localeCompare(a);
    });

    console.log('VIP Poster image models priority:', sorted.slice(0, 5));
    return sorted.slice(0, 5);
  } catch {
    return fallbackModels;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiImageModel(
  apiKey: string,
  model: string,
  prompt: string,
  timeoutMs: number
): Promise<RawGeneratedImage | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://${GEMINI_HOST}/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`VIP Poster ${model} failed (${res.status}):`, errText.slice(0, 260));
      return null;
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };

    const parts = json?.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part?.inlineData?.data) {
        return {
          data: part.inlineData.data,
          mimeType: part.inlineData.mimeType || 'image/png',
        };
      }
    }

    console.error(
      `VIP Poster ${model} returned no image. FinishReason:`,
      json?.candidates?.[0]?.finishReason
    );
    return null;
  } catch (err) {
    console.error(`VIP Poster ${model} exception:`, err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function generateVipPosterImage(
  input: RenderPostInput,
  niche: NicheType,
  brandName: string,
  cleanScene: string
): Promise<RawGeneratedImage | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const deadline = Date.now() + 46000;
  const models = await discoverBestImageModels(apiKey);
  const primaryPrompt = buildVipPosterPrompt(input, niche, brandName, cleanScene, false);

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 6000) break;

    const img = await callGeminiImageModel(
      apiKey,
      model,
      primaryPrompt,
      Math.min(22000, remaining)
    );
    if (img) return img;
  }

  const remaining = deadline - Date.now();
  if ((niche === 'freefire' || niche === 'gaming') && remaining > 9000 && models[0]) {
    const safePrompt = buildVipPosterPrompt(input, niche, brandName, cleanScene, true);
    const retryImg = await callGeminiImageModel(
      apiKey,
      models[0],
      safePrompt,
      Math.min(18000, remaining)
    );
    if (retryImg) return retryImg;
  }

  return null;
}

function buildEmergencyFallback(
  input: RenderPostInput,
  niche: NicheType,
  brandName: string
): React.ReactElement {
  const isGaming = niche === 'freefire' || niche === 'gaming';
  const accent = isGaming
    ? '#F97316'
    : /^#[0-9A-Fa-f]{6}$/.test(input.accentHex)
    ? input.accentHex
    : '#10B981';

  const topLabel = brandName
    ? brandName.toUpperCase()
    : niche === 'freefire'
    ? 'FF ESPORTS PRO'
    : niche === 'gaming'
    ? 'PRO GAMING'
    : niche === 'ecommerce'
    ? 'AGENCY GROWTH'
    : 'FEATURED INSIGHT';

  return box(
    {
      width: '1080px',
      height: '1080px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '84px',
      backgroundColor: '#09090B',
      backgroundImage: `radial-gradient(circle at 80% 20%, ${accent}44 0%, #09090B 55%), radial-gradient(circle at 15% 85%, ${accent}26 0%, #09090B 60%)`,
      fontFamily: 'sans-serif',
    },
    box(
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      box(
        {
          display: 'flex',
          padding: '12px 24px',
          borderRadius: '999px',
          backgroundColor: accent,
          color: '#FFFFFF',
          fontSize: '20px',
          fontWeight: 900,
          letterSpacing: '0.12em',
        },
        topLabel
      ),
      box(
        {
          display: 'flex',
          color: '#A1A1AA',
          fontSize: '20px',
          fontWeight: 700,
          letterSpacing: '0.14em',
        },
        `DAY ${String(input.dayNumber || 1).padStart(2, '0')}`
      )
    ),
    box(
      {
        display: 'flex',
        flexDirection: 'column',
      },
      box(
        {
          display: 'flex',
          color: '#FFFFFF',
          fontSize: (input.headline || '').length > 36 ? '64px' : '78px',
          fontWeight: 900,
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
        },
        (input.headline || '').toUpperCase()
      ),
      input.subtext
        ? box(
            {
              display: 'flex',
              marginTop: '28px',
              paddingLeft: '22px',
              borderLeft: `6px solid ${accent}`,
              color: '#E4E4E7',
              fontSize: '30px',
              fontWeight: 500,
              lineHeight: 1.4,
            },
            input.subtext
          )
        : null
    ),
    box({
      display: 'flex',
      width: '120px',
      height: '8px',
      borderRadius: '999px',
      backgroundColor: accent,
    })
  );
}

/**
 * Generates a full VIP, niche-adaptive AI poster with dynamic brand identity
 * and a 6% corner crop for watermark safety.
 */
export async function renderWatermarkFreePostPng(input: RenderPostInput): Promise<Buffer> {
  const { brandName, cleanScene } = parseBrandAndScene(input.visualPrompt || '');
  const combined = `${brandName} ${input.headline} ${input.subtext} ${input.angle} ${cleanScene}`;
  const niche = detectNiche(combined);

  const generated = await generateVipPosterImage(input, niche, brandName, cleanScene);

  if (generated) {
    const dataUri = `data:${generated.mimeType};base64,${generated.data}`;
    try {
      const croppedResponse = new ImageResponse(
        box(
          {
            width: '1080px',
            height: '1080px',
            display: 'flex',
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: '#09090B',
          },
          React.createElement('img', {
            src: dataUri,
            alt: '',
            width: 1152,
            height: 1152,
            style: {
              position: 'absolute',
              top: '-36px',
              left: '-36px',
              width: '1152px',
              height: '1152px',
              objectFit: 'cover',
            },
          })
        ),
        { width: 1080, height: 1080 }
      );
      const ab = await croppedResponse.arrayBuffer();
      return Buffer.from(ab);
    } catch (err) {
      console.error('Edge-crop wrapper failed, returning raw VIP poster:', err);
      return Buffer.from(generated.data, 'base64');
    }
  }

  const fallbackRes = new ImageResponse(buildEmergencyFallback(input, niche, brandName), {
    width: 1080,
    height: 1080,
  });
  const ab = await fallbackRes.arrayBuffer();
  return Buffer.from(ab);
}
