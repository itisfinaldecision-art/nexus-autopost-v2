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

function getAgencyLayoutDirection(template: string): string {
  if (template === 'frame') {
    return 'LAYOUT STYLE: High-converting bright commercial split-poster (like a top-tier Amazon/Shopify agency ad) — crisp clean studio backdrop on the left holding bold colored headline ribbon + 3 sleek minimal icon-style key points, and a sharp photorealistic business specialist / modern laptop analytics visual on the right, anchored by a bold solid dark-emerald or navy brand footer strip at the bottom.';
  }
  if (template === 'minimal') {
    return 'LAYOUT STYLE: Ultra-luxury dark obsidian & emerald/gold Fortune-500 agency campaign poster — dramatic studio-lit 3D revenue chart / sleek commercial product visual in center-right, razor-sharp bold Swiss typography with glowing accent highlight bar, clean executive spacing, subtle branded footer signature.';
  }
  if (template === 'quote') {
    return 'LAYOUT STYLE: Authoritative corporate editorial poster — photorealistic high-end office/studio scene with cinematic depth of field and refined gradient overlay, bold statement headline in center-left with vibrant colored highlight strip, crisp supporting line, and sleek agency brand mark.';
  }
  return 'LAYOUT STYLE: Flagship ECOMIFE-style professional digital agency ad poster — photorealistic bright modern agency hero photography (confident e-commerce strategist with laptop, rising sales metrics & clean studio props), bold two-tone agency headline inside a vibrant solid colored ribbon banner, ultra-clean visual hierarchy, and a solid branded footer bar across the bottom.';
}

function buildVipPosterPrompt(
  input: RenderPostInput,
  niche: NicheType,
  brandName: string,
  cleanSceneRaw: string,
  safeRetry: boolean
): string {
  const cleanHeadline = input.headline.trim().slice(0, 62);
  const cleanSubtext = input.subtext.trim().slice(0, 88);
  const cleanScene = sanitizeVisualScene(cleanSceneRaw || input.angle);
  const upperBrand = brandName ? brandName.toUpperCase() : '';

  const brandBlock = upperBrand
    ? `EXACT BRANDING (MANDATORY):
- Create a sleek, modern minimalist graphic logo icon paired with the EXACT company name "${upperBrand}" neatly positioned in the top-left corner (inside the safe zone).
- Include a clean, professional branded agency signature/footer bar at the bottom featuring "${upperBrand}".
- Spell "${upperBrand}" with 100% letter-for-letter accuracy. Do NOT invent fake phone numbers, fake websites, or random placeholder text.`
    : `BRANDING: Keep the design clean and authoritative without inventing any random fake company names, fake URLs, or placeholder contact info.`;

  const safeZoneRule =
    'CRITICAL COMPOSITION & QUALITY RULES: Square 1:1 social media poster designed by a senior $5,000/month creative director. Keep ALL text, logos, emblems, and faces strictly inside the central 82% safe zone with clean visual margin around all 4 outer edges. Zero stock watermarks, zero gibberish/misspelled words, zero amateur flat HTML box look — every element must look like a real Adobe Photoshop / Behance flagship agency ad.';

  // If user explicitly provided a company/agency brand name and niche is ecommerce/creator/education, treat it as a flagship Agency Branded Poster
  if (niche === 'ecommerce' || (upperBrand && niche !== 'freefire' && niche !== 'gaming')) {
    const layoutDir = getAgencyLayoutDirection(input.template || 'editorial');
    return `Design an ULTRA-VIP, Real Agency-Level Commercial Social Media Ad Poster.
${layoutDir}
${brandBlock}
VISUAL SCENE: ${cleanScene}. Photorealistic 8K commercial photography / high-end 3D commercial art direction, rich studio lighting, crisp depth, authentic human or executive workspace energy — NOT a generic template.
TYPOGRAPHY:
- Main Headline (bold, punchy, crystal clear, exact spelling): "${cleanHeadline.toUpperCase()}"
- Supporting Subtitle (clean, sharp, readable): "${cleanSubtext}"
- Use refined agency color harmony (crisp emerald green, deep navy, gold, or electric blue accents) with razor-sharp contrast and balanced whitespace.
${safeZoneRule}`;
  }

  if (niche === 'freefire') {
    const headlineText = safeRetry ? 'PRO AIM & SENSITIVITY' : cleanHeadline.toUpperCase();
    const emblemText = upperBrand ? `"${upperBrand}" + fiery "FF"` : 'fiery gold-and-orange "FF"';
    return `Design an ULTRA-VIP, AAA Esports Gaming Social Media Poster in iconic Free Fire battle-royale tournament style.
VISUALS: Dynamic, ultra-detailed stylized 3D battle-royale game characters in badass futuristic tactical streetwear and neon-lit esports outfits standing in a heroic action pose. Dramatic fiery orange, electric gold, and cyan rim lighting, glowing neon HUD targeting reticle effects, cinematic smoke, sparks, and rich dark stadium atmosphere.
LOGO & BADGE: Include a sleek metallic ${emblemText} esports emblem badge neatly placed in the upper-left inside the safe zone.
TYPOGRAPHY: Bold, sharp 3D metallic esports headline text at the bottom-center reading exactly: "${headlineText}" with a glowing accent bar and smaller crisp subtitle reading: "${cleanSubtext}".
STYLE: Official AAA gaming promotional key art, Unreal Engine 5 cinematic render, tournament poster quality, high contrast. ${safeZoneRule}`;
  }

  if (niche === 'gaming') {
    const headlineText = safeRetry ? 'LEVEL UP YOUR GAME' : cleanHeadline.toUpperCase();
    return `Design an ULTRA-VIP, AAA Esports & Gaming Social Media Poster about: ${cleanScene}.
VISUALS: Ultra-detailed stylized 3D pro gaming characters and epic cinematic gaming environment matching the topic, vibrant neon cyan, electric gold, and obsidian dark contrast, dramatic volumetric lighting, glowing HUD energy particles, championship esports aesthetic.
${brandBlock}
TYPOGRAPHY: Bold 3D esports poster typography cleanly integrated at the bottom reading exactly: "${headlineText}" with crisp subtitle: "${cleanSubtext}".
STYLE: Official AAA video game promotional poster, Unreal Engine 5 hyper-detailed render, breathtaking VIP lighting. ${safeZoneRule}`;
  }

  if (niche === 'creator') {
    return `Design an ULTRA-VIP, High-CTR YouTube Automation & AI Creator Agency Poster.
SCENE: ${cleanScene}. Cinematic dark obsidian & brushed gold luxury creator studio aesthetic, sleek futuristic 3D glowing play button / viral analytics wave / AI holographic workspace visuals, dramatic rim lighting and cinema depth of field.
${brandBlock}
TYPOGRAPHY: Bold, punchy creator-authority headline cleanly integrated reading exactly: "${cleanHeadline.toUpperCase()}" with a sleek accent glow and crisp supporting line: "${cleanSubtext}".
STYLE: Elite tech & creator brand campaign poster, 8K cinema lighting, Behance award-winning aesthetic. ${safeZoneRule}`;
  }

  if (niche === 'education') {
    return `Design an ULTRA-VIP, Modern Editorial & Educational Magazine Cover Social Media Poster.
SCENE: ${cleanScene}. Breathtaking crisp studio/editorial photography or refined 3D visual metaphor representing the topic, rich depth of field, clean modern aesthetic with refined color grading.
${brandBlock}
TYPOGRAPHY: Bold, razor-sharp editorial headline cleanly integrated reading exactly: "${cleanHeadline.toUpperCase()}" with clean subtitle: "${cleanSubtext}".
STYLE: High-end Harvard Business Review / modern luxury magazine poster design, clean hierarchy, zero clutter. ${safeZoneRule}`;
  }

  return `Design an ULTRA-VIP, Viral Magazine-Grade Social Media Poster.
SCENE: ${cleanScene}. Breathtaking, hyper-realistic 8K editorial photography of the main subject with dramatic cinematic lighting, expressive emotion, vivid natural color grading, shallow depth of field.
${brandBlock}
TYPOGRAPHY: Clean, bold modern magazine-style headline seamlessly integrated with a subtle cinematic backdrop reading exactly: "${cleanHeadline.toUpperCase()}" and crisp subtitle: "${cleanSubtext}".
STYLE: National Geographic / award-winning viral editorial poster quality, ultra-sharp and scroll-stopping. ${safeZoneRule}`;
}

async function discoverBestImageModels(apiKey: string): Promise<string[]> {
  const fallbackModels = [
    'gemini-3.1-flash-image',
    'gemini-3.1-flash-image-preview',
    'gemini-3.1-flash-lite-image',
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

    // Prioritize highest quality image models first (nano-banana / pro / full flash-image before lite)
    const score = (name: string): number => {
      let s = 0;
      if (/nano-banana-3|pro-image/i.test(name)) s += 100;
      else if (/nano-banana/i.test(name)) s += 80;
      else if (/flash-image/i.test(name) && !/lite/i.test(name)) s += 60;
      else if (/lite/i.test(name)) s += 20;
      if (!/preview/i.test(name)) s += 10;
      return s;
    };

    const sorted = Array.from(new Set(imageModels)).sort((a, b) => {
      const diff = score(b) - score(a);
      return diff !== 0 ? diff : b.localeCompare(a);
    });

    console.log('VIP Poster image models priority:', sorted.slice(0, 3));
    return sorted.slice(0, 3);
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
): Promise<RawGeneratedImage null |> {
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
          responseModalities: ['TEXT', 'IMAGE'],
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
): Promise<RawGeneratedImage null |> {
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
          fontSize: input.headline.length > 36 ? '64px' : '78px',
          fontWeight: 900,
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
        },
        input.headline.toUpperCase()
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
 * Generates a full VIP, real agency-level AI poster with the user's dynamic company/brand name
 * baked natively into the design (logo emblem, typography, commercial visuals & footer).
 */
export async function renderWatermarkFreePostPng(input: RenderPostInput): Promise<Buffer> {
  const { brandName, cleanScene } = parseBrandAndScene(input.visualPrompt || '');
  const combined = `${brandName} ${input.headline} ${input.subtext} ${input.angle} ${cleanScene}`;
  const niche = detectNiche(combined);

  const generated = await generateVipPosterImage(input, niche, brandName, cleanScene);

  if (generated) {
    const dataUri = `data:${generated.mimeType};base64,${generated.data}`;
    try {
      // Subtle 6% edge-crop (1152x1152 shifted -36px) removes any corner watermark while preserving 100% of safe-zone logo & text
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

  // Only used if Gemini image API fails completely
  const fallbackRes = new ImageResponse(buildEmergencyFallback(input, niche, brandName), {
    width: 1080,
    height: 1080,
  });
  const ab = await fallbackRes.arrayBuffer();
  return Buffer.from(ab);
}
