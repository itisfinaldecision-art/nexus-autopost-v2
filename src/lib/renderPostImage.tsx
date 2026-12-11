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

/**
 * Renders a crisp 1080x1080 PNG graphic with typo-free typography.
 * Applies a 16% zoom-crop on the AI background image (1252x1252 centered inside 1080x1080)
 * so any corner Gemini/AI watermark is 100% outside the canvas and never visible.
 */
export async function renderWatermarkFreePostPng(input: RenderPostInput): Promise<Buffer> {
  const bgDataUri = await generateCleanBackgroundDataUri(input.visualPrompt);
  const accent = /^#[0-9A-Fa-f]{6}$/.test(input.accentHex) ? input.accentHex : '#10B981';
  const template = input.template || 'editorial';

  const imgResponse = new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1080px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: '#09090B',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Smart Edge-Cropped AI Background (1260x1260 shifted -90px crops all 4 corners -> ZERO watermark) */}
        {bgDataUri ? (
          <img
            src={bgDataUri}
            alt=""
            width={1260}
            height={1260}
            style={{
              position: 'absolute',
              top: '-90px',
              left: '-90px',
              width: '1260px',
              height: '1260px',
              objectFit: 'cover',
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              backgroundImage: `radial-gradient(circle at 20% 20%, ${accent}38 0%, #09090B 55%), radial-gradient(circle at 85% 80%, #27272A 0%, #09090B 60%)`,
            }}
          />
        )}

        {/* Cinematic Dark Gradient Scrim for 100% Text Readability */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            backgroundImage:
              template === 'quote'
                ? 'linear-gradient(180deg, rgba(9,9,11,0.58) 0%, rgba(9,9,11,0.84) 55%, rgba(9,9,11,0.92) 100%)'
                : 'linear-gradient(180deg, rgba(9,9,11,0.22) 0%, rgba(9,9,11,0.58) 50%, rgba(9,9,11,0.95) 100%)',
          }}
        />

        {/* Template Frame Accent Border */}
        {template === 'frame' ? (
          <div
            style={{
              position: 'absolute',
              top: '44px',
              left: '44px',
              right: '44px',
              bottom: '44px',
              border: `2px solid ${accent}88`,
              borderRadius: '28px',
              display: 'flex',
            }}
          />
        ) : null}

        {/* Content Layer */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent:
              template === 'quote'
                ? 'center'
                : template === 'minimal'
                ? 'space-between'
                : 'flex-end',
            alignItems: template === 'quote' ? 'center' : 'flex-start',
            padding: '84px',
            textAlign: template === 'quote' ? 'center' : 'left',
          }}
        >
          {/* Top Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: 'rgba(24, 24, 27, 0.78)',
              border: `1px solid ${accent}66`,
              marginBottom: template === 'minimal' ? 'auto' : '28px',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '999px',
                backgroundColor: accent,
                display: 'flex',
              }}
            />
            <span
              style={{
                color: '#F4F4F5',
                fontSize: '22px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              {input.angle.slice(0, 32)}
            </span>
          </div>

          {/* Accent Bar */}
          <div
            style={{
              width: '88px',
              height: '6px',
              borderRadius: '999px',
              backgroundColor: accent,
              marginBottom: '26px',
              display: 'flex',
            }}
          />

          {/* Typo-Free Crisp Headline */}
          <div
            style={{
              display: 'flex',
              color: '#FFFFFF',
              fontSize: input.headline.length > 44 ? '58px' : '72px',
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              maxWidth: '900px',
            }}
          >
            {input.headline}
          </div>

          {/* Supporting Subtext */}
          {input.subtext ? (
            <div
              style={{
                display: 'flex',
                color: '#D4D4D8',
                fontSize: '30px',
                fontWeight: 400,
                lineHeight: 1.4,
                marginTop: '26px',
                maxWidth: '820px',
              }}
            >
              {input.subtext}
            </div>
          ) : null}
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1080,
    }
  );

  const arrayBuffer = await imgResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
