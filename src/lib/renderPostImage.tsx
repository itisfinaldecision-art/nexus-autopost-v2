import React from 'react';
import { ImageResponse } from 'next/og';
import { generateCleanBackgroundDataUri } from './gemini';

export interface RenderPostInput {
  headline: string;
  subtext: string;
  angle: string;
  dayNumber: number;
  accentHex: string;
  template: string;
  visualPrompt: string;
}

// Optional: Agar har post par fixed brand naam lagana ho to yahan likh dein (warna khali chhor dein — niche ke hisab se auto-adapt hoga)
const CUSTOM_BRAND_NAME = '';
const CUSTOM_BRAND_TAGLINE = '';

type NicheType = 'ecommerce' | 'creator' | 'education' | 'lifestyle';

interface NicheTheme {
  niche: NicheType;
  isLightSplit: boolean;
  defaultBrand: string;
  defaultTagline: string;
  accent: string;
  accentDark: string;
  surfaceBg: string;
  photoDirection: string;
  highlights: [string, string, string];
}

function box(
  style: React.CSSProperties,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement('div', { style }, ...children);
}

function keyedBox(
  key: string | number,
  style: React.CSSProperties,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement('div', { key, style }, ...children);
}

function textSpan(
  style: React.CSSProperties,
  content: string
): React.ReactElement {
  return React.createElement('span', { style }, content);
}

function detectNiche(text: string): NicheType {
  const t = text.toLowerCase();
  if (
    /(amazon|shopify|ecom|ppc|store|agency|sales|marketing|business|brand|roi|acos|sourcing|ads|funnel|checkout|dropship|client|product launch|conversion|woocommerce)/.test(
      t
    )
  ) {
    return 'ecommerce';
  }
  if (
    /(youtube|yt |automation|video|ai |tech|saas|software|crypto|finance|trading|reel|tiktok|shorts|viral|faceless|channel|script|workflow|app|coding)/.test(
      t
    )
  ) {
    return 'creator';
  }
  if (
    /(educat|study|learn|student|course|exam|school|skill|career|book|science|history|psycholog|etholog|brain|mindset|habit|productivity|teacher)/.test(
      t
    )
  ) {
    return 'education';
  }
  return 'lifestyle';
}

function getNicheTheme(input: RenderPostInput): NicheTheme {
  const combined = `${input.headline} ${input.subtext} ${input.angle} ${input.visualPrompt}`;
  const niche = detectNiche(combined);
  const validAccent = /^#[0-9A-Fa-f]{6}$/.test(input.accentHex) ? input.accentHex : '';

  if (niche === 'ecommerce') {
    return {
      niche,
      isLightSplit: true,
      defaultBrand: 'GROWTH AGENCY',
      defaultTagline: 'Your Partner in Ecommerce Scaling',
      accent: validAccent || '#15803D',
      accentDark: '#052E16',
      surfaceBg: '#F8FAFC',
      photoDirection:
        'Bright high-end commercial agency photography, modern executive office desk with laptop analytics dashboard and neat studio decor positioned on the RIGHT side of frame, clean uncluttered light studio space on the LEFT side, crisp natural daylight, ultra-sharp commercial look',
      highlights: [
        'Data-Backed Strategy',
        'Conversion & ROI Focus',
        'Scalable Growth System',
      ],
    };
  }

  if (niche === 'creator') {
    return {
      niche,
      isLightSplit: false,
      defaultBrand: 'CREATOR STUDIO',
      defaultTagline: 'Smart Automation & Digital Growth',
      accent: validAccent || '#F59E0B',
      accentDark: '#09090B',
      surfaceBg: '#09090B',
      photoDirection:
        'Cinematic dark luxury creator studio photography, sleek modern desk setup with subtle moody rim lighting and high-tech production vibe positioned on the RIGHT side, clean dark negative space on the LEFT side, dramatic 8k commercial photography',
      highlights: [
        'High-Retention Hook',
        'Repeatable AI Workflow',
        'Built For Scale',
      ],
    };
  }

  if (niche === 'education') {
    return {
      niche,
      isLightSplit: true,
      defaultBrand: 'DAILY INSIGHTS',
      defaultTagline: 'Learn Smarter. Grow Faster.',
      accent: validAccent || '#0284C7',
      accentDark: '#0C4A6E',
      surfaceBg: '#F8FAFC',
      photoDirection:
        'Clean modern editorial magazine photography, bright airy workspace or subject positioned neatly on the RIGHT side of the frame, soft natural daylight, uncluttered bright background on the LEFT side, crisp commercial quality',
      highlights: [
        'Clear Core Concept',
        'Actionable Takeaway',
        'Real-World Application',
      ],
    };
  }

  return {
    niche,
    isLightSplit: false,
    defaultBrand: 'FEATURED STORY',
    defaultTagline: 'Fresh Daily Perspectives',
    accent: validAccent || '#10B981',
    accentDark: '#09090B',
    surfaceBg: '#09090B',
    photoDirection:
      'Vibrant photorealistic modern magazine editorial photography, expressive crisp main subject framed cleanly with natural depth of field, rich lighting, ultra-clean composition',
    highlights: [
      'Fresh Perspective',
      'Engaging Story',
      'Shareable Insight',
    ],
  };
}

function splitHeadline(headline: string, fallbackTop: string): { top: string; banner: string } {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return {
      top: fallbackTop.slice(0, 22).toUpperCase(),
      banner: (headline || 'DAILY INSIGHT').toUpperCase(),
    };
  }
  if (words.length <= 3) {
    return {
      top: words[0].toUpperCase(),
      banner: words.slice(1).join(' ').toUpperCase(),
    };
  }
  const splitIdx = Math.ceil(words.length / 2) - 1;
  const safeIdx = Math.max(1, Math.min(2, splitIdx));
  return {
    top: words.slice(0, safeIdx).join(' ').toUpperCase(),
    banner: words.slice(safeIdx).join(' ').toUpperCase(),
  };
}

function buildSmartBullets(input: RenderPostInput, theme: NicheTheme): string[] {
  const cleanAngle = input.angle.replace(/^Day\s*\d+\s*[:-]?\s*/i, '').trim();
  const subParts = input.subtext
    .split(/[,|;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6 && s.length <= 42);

  const merged = [
    cleanAngle.length >= 4 ? cleanAngle.slice(0, 34) : theme.highlights[0],
    subParts[0] || theme.highlights[1],
    subParts[1] || theme.highlights[2],
  ];

  return Array.from(new Set(merged)).slice(0, 3);
}

function buildBackgroundElement(
  bgDataUri: string | null,
  fallbackGradient: string
): React.ReactElement {
  if (bgDataUri) {
    return React.createElement('img', {
      src: bgDataUri,
      alt: '',
      width: 1260,
      height: 1260,
      style: {
        position: 'absolute',
        top: '-90px',
        left: '-90px',
        width: '1260px',
        height: '1260px',
        objectFit: 'cover',
      },
    });
  }

  return box({
    position: 'absolute',
    top: '0px',
    left: '0px',
    right: '0px',
    bottom: '0px',
    display: 'flex',
    backgroundImage: fallbackGradient,
  });
}

function buildAgencySplitLayout(
  input: RenderPostInput,
  theme: NicheTheme,
  bgDataUri: string | null,
  brandName: string,
  brandTagline: string,
  topHeadline: string,
  bannerHeadline: string,
  bullets: string[],
  dayTag: string
): React.ReactElement {
  const isLight = theme.isLightSplit;
  const accent = theme.accent;
  const primaryText = isLight ? '#0F172A' : '#FFFFFF';
  const secondaryText = isLight ? '#334155' : '#D4D4D8';
  const pillBg = isLight ? '#FFFFFF' : 'rgba(24,24,27,0.88)';
  const pillBorder = isLight ? `${accent}44` : `${accent}66`;

  const fallbackGradient = isLight
    ? `radial-gradient(circle at 85% 35%, ${accent}33 0%, #F1F5F9 55%), linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 100%)`
    : `radial-gradient(circle at 80% 30%, ${accent}44 0%, #09090B 58%), linear-gradient(135deg, #18181B 0%, #09090B 100%)`;

  const scrimGradient = isLight
    ? 'linear-gradient(90deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.92) 48%, rgba(255,255,255,0.38) 74%, rgba(15,23,42,0.12) 100%)'
    : 'linear-gradient(90deg, rgba(9,9,11,0.96) 0%, rgba(9,9,11,0.88) 48%, rgba(9,9,11,0.36) 76%, rgba(9,9,11,0.18) 100%)';

  return box(
    {
      width: '1080px',
      height: '1080px',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
      backgroundColor: theme.surfaceBg,
      fontFamily: 'sans-serif',
    },
    buildBackgroundElement(bgDataUri, fallbackGradient),
    box({
      position: 'absolute',
      top: '0px',
      left: '0px',
      right: '0px',
      bottom: '0px',
      display: 'flex',
      backgroundImage: scrimGradient,
    }),
    // Top Header Bar
    box(
      {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '48px 56px 0 56px',
      },
      box(
        {
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '10px 22px 10px 12px',
          borderRadius: '999px',
          backgroundColor: pillBg,
          border: `2px solid ${pillBorder}`,
        },
        box(
          {
            width: '40px',
            height: '40px',
            borderRadius: '999px',
            backgroundColor: accent,
            color: '#FFFFFF',
            fontSize: '20px',
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
          brandName.slice(0, 1)
        ),
        textSpan(
          {
            color: primaryText,
            fontSize: '20px',
            fontWeight: 800,
            letterSpacing: '0.08em',
          },
          brandName
        )
      ),
      box(
        {
          display: 'flex',
          alignItems: 'center',
          padding: '10px 20px',
          borderRadius: '999px',
          backgroundColor: 'rgba(9,9,11,0.78)',
          border: `1px solid ${accent}`,
          color: '#FFFFFF',
          fontSize: '18px',
          fontWeight: 700,
          letterSpacing: '0.12em',
        },
        dayTag
      )
    ),
    // Main Hero Copy Block
    box(
      {
        position: 'relative',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '28px 56px 36px 56px',
        maxWidth: '720px',
      },
      box(
        {
          display: 'flex',
          color: primaryText,
          fontSize: topHeadline.length > 16 ? '54px' : '68px',
          fontWeight: 900,
          lineHeight: 1.02,
          letterSpacing: '-0.03em',
        },
        topHeadline
      ),
      box(
        {
          display: 'flex',
          alignSelf: 'flex-start',
          marginTop: '14px',
          padding: '14px 26px',
          borderRadius: '14px',
          backgroundColor: accent,
          color: '#FFFFFF',
          fontSize: bannerHeadline.length > 22 ? '36px' : '44px',
          fontWeight: 900,
          lineHeight: 1.08,
          letterSpacing: '-0.01em',
        },
        bannerHeadline
      ),
      input.subtext
        ? box(
            {
              display: 'flex',
              marginTop: '24px',
              color: secondaryText,
              fontSize: '26px',
              fontWeight: 600,
              lineHeight: 1.35,
              maxWidth: '580px',
            },
            input.subtext
          )
        : null,
      box(
        {
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          marginTop: '34px',
          maxWidth: '540px',
        },
        ...bullets.map((point, idx) =>
          keyedBox(
            idx,
            {
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              padding: '12px 18px',
              borderRadius: '14px',
              backgroundColor: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(24,24,27,0.76)',
              borderLeft: `5px solid ${accent}`,
            },
            box(
              {
                width: '32px',
                height: '32px',
                borderRadius: '999px',
                backgroundColor: accent,
                color: '#FFFFFF',
                fontSize: '16px',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              },
              `0${idx + 1}`
            ),
            textSpan(
              {
                color: primaryText,
                fontSize: '22px',
                fontWeight: 700,
                lineHeight: 1.2,
              },
              point
            )
          )
        )
      )
    ),
    // Bottom Branded Agency Footer Bar
    box(
      {
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '22px 48px',
        backgroundColor: theme.accentDark,
        borderTop: `5px solid ${accent}`,
      },
      box(
        {
          display: 'flex',
          color: '#FFFFFF',
          fontSize: '32px',
          fontWeight: 900,
          letterSpacing: '0.1em',
        },
        brandName
      ),
      box(
        {
          display: 'flex',
          marginTop: '4px',
          color: '#E2E8F0',
          fontSize: '20px',
          fontWeight: 500,
          letterSpacing: '0.03em',
        },
        brandTagline
      )
    )
  );
}

function buildEditorialShowcaseLayout(
  input: RenderPostInput,
  theme: NicheTheme,
  bgDataUri: string | null,
  brandName: string,
  brandTagline: string,
  bullets: string[],
  dayTag: string,
  template: string
): React.ReactElement {
  const accent = theme.accent;
  const isQuote = template === 'quote';
  const isFrame = template === 'frame';

  const fallbackGradient = `radial-gradient(circle at 20% 20%, ${accent}44 0%, #09090B 55%), radial-gradient(circle at 85% 80%, #1E293B 0%, #09090B 62%)`;
  const scrimGradient = isQuote
    ? 'linear-gradient(180deg, rgba(9,9,11,0.52) 0%, rgba(9,9,11,0.82) 50%, rgba(9,9,11,0.95) 100%)'
    : 'linear-gradient(180deg, rgba(9,9,11,0.34) 0%, rgba(9,9,11,0.22) 38%, rgba(9,9,11,0.88) 74%, rgba(9,9,11,0.97) 100%)';

  return box(
    {
      width: '1080px',
      height: '1080px',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
      backgroundColor: '#09090B',
      fontFamily: 'sans-serif',
    },
    buildBackgroundElement(bgDataUri, fallbackGradient),
    box({
      position: 'absolute',
      top: '0px',
      left: '0px',
      right: '0px',
      bottom: '0px',
      display: 'flex',
      backgroundImage: scrimGradient,
    }),
    isFrame
      ? box({
          position: 'absolute',
          top: '36px',
          left: '36px',
          right: '36px',
          bottom: '36px',
          border: `2px solid ${accent}99`,
          borderRadius: '26px',
          display: 'flex',
        })
      : null,
    // Top Bar
    box(
      {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '58px 68px 0 68px',
      },
      box(
        {
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 22px',
          borderRadius: '999px',
          backgroundColor: 'rgba(9,9,11,0.78)',
          border: `1px solid ${accent}88`,
        },
        box({
          width: '12px',
          height: '12px',
          borderRadius: '999px',
          backgroundColor: accent,
          display: 'flex',
        }),
        textSpan(
          {
            color: '#FFFFFF',
            fontSize: '20px',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          },
          input.angle.slice(0, 30)
        )
      ),
      box(
        {
          display: 'flex',
          color: '#F4F4F5',
          fontSize: '20px',
          fontWeight: 800,
          letterSpacing: '0.14em',
          padding: '10px 20px',
          borderRadius: '999px',
          backgroundColor: 'rgba(9,9,11,0.68)',
        },
        dayTag
      )
    ),
    // Main Content Area
    box(
      {
        position: 'relative',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: isQuote ? 'center' : 'flex-end',
        alignItems: isQuote ? 'center' : 'flex-start',
        textAlign: isQuote ? 'center' : 'left',
        padding: '48px 68px 44px 68px',
      },
      box(
        {
          display: 'flex',
          padding: '8px 20px',
          borderRadius: '8px',
          backgroundColor: accent,
          color: '#FFFFFF',
          fontSize: '20px',
          fontWeight: 800,
          letterSpacing: '0.12em',
          marginBottom: '22px',
        },
        brandName
      ),
      box(
        {
          display: 'flex',
          color: '#FFFFFF',
          fontSize: input.headline.length > 42 ? '58px' : '74px',
          fontWeight: 900,
          lineHeight: 1.06,
          letterSpacing: '-0.03em',
          maxWidth: '920px',
        },
        input.headline
      ),
      input.subtext
        ? box(
            {
              display: 'flex',
              marginTop: '24px',
              paddingLeft: isQuote ? '0px' : '22px',
              borderLeft: isQuote ? 'none' : `5px solid ${accent}`,
              color: '#E4E4E7',
              fontSize: '30px',
              fontWeight: 500,
              lineHeight: 1.38,
              maxWidth: '840px',
            },
            input.subtext
          )
        : null,
      box(
        {
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: isQuote ? 'center' : 'flex-start',
          gap: '14px',
          marginTop: '34px',
        },
        ...bullets.map((b, idx) =>
          keyedBox(
            idx,
            {
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '999px',
              backgroundColor: 'rgba(24,24,27,0.84)',
              border: `1px solid ${accent}55`,
              color: '#F4F4F5',
              fontSize: '18px',
              fontWeight: 600,
            },
            box({
              width: '8px',
              height: '8px',
              borderRadius: '999px',
              backgroundColor: accent,
              display: 'flex',
            }),
            textSpan({}, b)
          )
        )
      )
    ),
    // Sleek Footer Strip
    box(
      {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '20px 68px 26px 68px',
        borderTop: '1px solid rgba(255,255,255,0.14)',
        backgroundColor: 'rgba(9,9,11,0.88)',
      },
      textSpan(
        {
          color: '#FFFFFF',
          fontSize: '20px',
          fontWeight: 800,
          letterSpacing: '0.1em',
        },
        brandName
      ),
      textSpan(
        {
          color: '#A1A1AA',
          fontSize: '18px',
          fontWeight: 500,
        },
        brandTagline
      )
    )
  );
}

/**
 * Renders a crisp 1080x1080 agency-grade PNG graphic tailored to the post niche.
 * Applies a 16% zoom-crop on the AI background image (1260x1260 shifted -90px)
 * so any corner AI watermark is 100% outside the canvas and never visible.
 */
export async function renderWatermarkFreePostPng(input: RenderPostInput): Promise<Buffer> {
  const theme = getNicheTheme(input);
  const enhancedVisualPrompt = `${input.visualPrompt}. ${theme.photoDirection}. Strictly ZERO text, NO words, NO letters, NO numbers, NO watermarks, NO logos.`;
  const bgDataUri = await generateCleanBackgroundDataUri(enhancedVisualPrompt);

  const template = input.template || 'editorial';
  const brandName = (CUSTOM_BRAND_NAME || theme.defaultBrand).toUpperCase();
  const brandTagline = CUSTOM_BRAND_TAGLINE || theme.defaultTagline;
  const { top: topHeadline, banner: bannerHeadline } = splitHeadline(input.headline, input.angle);
  const bullets = buildSmartBullets(input, theme);
  const dayTag = `DAY ${String(input.dayNumber || 1).padStart(2, '0')}`;

  const element =
    template === 'editorial'
      ? buildAgencySplitLayout(
          input,
          theme,
          bgDataUri,
          brandName,
          brandTagline,
          topHeadline,
          bannerHeadline,
          bullets,
          dayTag
        )
      : buildEditorialShowcaseLayout(
          input,
          theme,
          bgDataUri,
          brandName,
          brandTagline,
          bullets,
          dayTag,
          template
        );

  const imgResponse = new ImageResponse(element, {
    width: 1080,
    height: 1080,
  });

  const arrayBuffer = await imgResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
