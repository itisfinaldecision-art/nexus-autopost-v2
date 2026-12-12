import { ImageResponse } from 'next/og';
import { createClient } from '@supabase/supabase-js';

export type NicheType =
  | 'freefire'
  | 'gaming'
  | 'ecommerce'
  | 'creator'
  | 'education'
  | 'lifestyle';

export interface RenderPostParams {
  postId: string;
  userId: string;
  missionId: string;
  niche: NicheType;
  brandLabel?: string;
  dayLabel?: string;
  headline: string;
  subtext?: string;
  visualPrompt: string;
  bgImageUrl?: string | null;
  forceRegenerate?: boolean;
}

const CF_FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';

const NICHE_STYLE: Record<NicheType, string> = {
  ecommerce:
    'luxury studio product photography, softbox rim lighting, matte stone surface, clean composition',
  education:
    'warm editorial desk flatlay, open hardcover books, brass lamp, soft morning window light, shallow depth of field',
  freefire:
    'stylized battle-royale tactical action character in futuristic streetwear, neon embers, dramatic backlight, 3D game key-art',
  gaming:
    'moody esports setup, subtle rim lighting, controller and monitor bokeh, dark atmospheric backdrop',
  creator:
    'cinema camera rig on moody desk, warm key light, teal shadow fill, editorial studio look',
  lifestyle:
    'natural 35mm editorial photography, warm sunlight, minimal modern interior, calm framing',
};

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

function buildCloudflareRunUrl(accountId: string, model: string): string {
  const host = ['api', 'cloudflare', 'com'].join('.');
  const segments = ['client', 'v4', 'accounts', encodeURIComponent(accountId), 'ai', 'run', model];
  return `https://${host}/${segments.join('/')}`;
}

export function buildScenePrompt(niche: NicheType, visualPrompt: string): string {
  const style = NICHE_STYLE[niche] ?? NICHE_STYLE.creator;
  const clean = visualPrompt.trim() || 'minimal editorial studio scene';
  return [
    style,
    clean,
    'high contrast, sharp focus, darker left and bottom area for typography',
    'no text, no letters, no logo, no watermark, no UI',
  ].join(', ');
}

async function generateCloudflareBg(prompt: string): Promise<Buffer | null> {
  const accountId = process.env.CF_ACCOUNT_ID?.trim();
  const token = process.env.CF_API_TOKEN?.trim();
  if (!accountId || !token) {
    console.error('[renderPostImage] Missing CF_ACCOUNT_ID or CF_API_TOKEN');
    return null;
  }

  const cfApiUrl = buildCloudflareRunUrl(accountId, CF_FLUX_MODEL);

  const res = await fetch(cfApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      steps: 4,
      width: 1024,
      height: 1024,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('[renderPostImage] Cloudflare AI failed:', res.status, errText.slice(0, 300));
    return null;
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('image/')) {
    return Buffer.from(await res.arrayBuffer());
  }

  const json = await res.json();
  const base64 = json?.result?.image;
  if (!base64) {
    console.error('[renderPostImage] Cloudflare AI returned no image');
    return null;
  }
  return Buffer.from(base64, 'base64');
}

async function uploadVisual(path: string, buffer: Buffer): Promise<string> {
  const supabase = getServiceSupabase();
  const { error } = await supabase.storage
    .from('post-visuals')
    .upload(path, buffer, { contentType: 'image/png', upsert: true });

  if (error) throw error;
  const { data } = supabase.storage.from('post-visuals').getPublicUrl(path);
  return data.publicUrl;
}

export async function renderWatermarkFreePostPng(
  params: RenderPostParams
): Promise<{ buffer: Buffer; bgImageUrl: string | null; finalImageUrl: string }> {
  const supabase = getServiceSupabase();
  let bgUrl = params.forceRegenerate ? null : (params.bgImageUrl ?? null);

  if (!bgUrl) {
    const prompt = buildScenePrompt(params.niche, params.visualPrompt);
    const bgBuffer = await generateCloudflareBg(prompt);
    if (bgBuffer) {
      const bgPath = `${params.userId}/${params.missionId}/bg-${params.postId}.png`;
      bgUrl = await uploadVisual(bgPath, bgBuffer);
    }
  }

  const badge = [params.brandLabel?.trim(), params.dayLabel?.trim()]
    .filter(Boolean)
    .join(' • ');

  const imageResponse = new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1080px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 80% 20%, #1e293b 0%, #0b0f19 60%, #05070c 100%)',
          padding: '64px',
          fontFamily: 'sans-serif',
        }}
      >
        {bgUrl ? (
          <img
            src={bgUrl}
            alt=""
            style={{
              position: 'absolute',
              top: '-40px',
              left: '-40px',
              width: '1160px',
              height: '1160px',
              objectFit: 'cover',
            }}
          />
        ) : null}

        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(6,8,13,0.18) 0%, rgba(6,8,13,0.52) 52%, rgba(6,8,13,0.92) 100%)',
          }}
        />

        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            maxWidth: '900px',
          }}
        >
          {badge ? (
            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                padding: '10px 20px',
                borderRadius: '999px',
                background: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.24)',
                color: '#f8fafc',
                fontSize: '24px',
                fontWeight: 600,
                letterSpacing: '0.04em',
              }}
            >
              {badge}
            </div>
          ) : null}

          <div
            style={{
              color: '#ffffff',
              fontSize: '64px',
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.02em',
            }}
          >
            {params.headline}
          </div>

          {params.subtext ? (
            <div
              style={{
                color: '#cbd5e1',
                fontSize: '30px',
                fontWeight: 400,
                lineHeight: 1.35,
              }}
            >
              {params.subtext}
            </div>
          ) : null}
        </div>
      </div>
    ),
    { width: 1080, height: 1080 }
  );

  const finalBuffer = Buffer.from(await imageResponse.arrayBuffer());
  const finalPath = `${params.userId}/${params.missionId}/final-${params.postId}.png`;
  const finalImageUrl = await uploadVisual(finalPath, finalBuffer);

  const { error: dbError } = await supabase
    .from('scheduled_posts')
    .update({
      bg_image_url: bgUrl,
      final_image_url: finalImageUrl,
      image_status: bgUrl ? 'ready' : 'failed',
    })
    .eq('id', params.postId);

  if (dbError) {
    console.error('[renderPostImage] DB update failed:', dbError.message);
  }

  return { buffer: finalBuffer, bgImageUrl: bgUrl, finalImageUrl };
}
