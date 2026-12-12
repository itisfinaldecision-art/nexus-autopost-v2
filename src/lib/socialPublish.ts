import { createAdminSupabase } from './supabase/admin';
import { renderWatermarkFreePostPng, type NicheType } from './renderPostImage';

export interface PublishResult {
  fbPostId?: string;
  liPostId?: string;
  imageUrl: string;
  errors: string[];
}

function detectNiche(text: string): NicheType {
  const t = text.toLowerCase();
  if (t.includes('free fire') || t.includes('freefire') || t.includes('garena')) {
    return 'freefire';
  }
  if (t.includes('game') || t.includes('gaming') || t.includes('esport')) {
    return 'gaming';
  }
  if (
    t.includes('ecom') ||
    t.includes('shopify') ||
    t.includes('store') ||
    t.includes('product') ||
    t.includes('llc')
  ) {
    return 'ecommerce';
  }
  if (
    t.includes('learn') ||
    t.includes('study') ||
    t.includes('book') ||
    t.includes('course') ||
    t.includes('educat')
  ) {
    return 'education';
  }
  if (t.includes('lifestyle') || t.includes('fitness') || t.includes('daily')) {
    return 'lifestyle';
  }
  return 'creator';
}

export async function ensurePostImageUploaded(
  post: {
    id: string;
    user_id: string;
    mission_id: string;
    headline: string;
    subtext?: string | null;
    angle?: string | null;
    day_number: number;
    visual_prompt?: string | null;
    image_url?: string | null;
    bg_image_url?: string | null;
    final_image_url?: string | null;
  },
  mission?: { topic?: string | null }
): Promise<{ imageUrl: string; pngBuffer: Buffer }> {
  const admin = createAdminSupabase();
  const cachedFinalUrl = post.final_image_url || post.image_url;

  if (cachedFinalUrl) {
    try {
      const existingRes = await fetch(cachedFinalUrl);
      if (existingRes.ok) {
        const buf = Buffer.from(await existingRes.arrayBuffer());
        return { imageUrl: cachedFinalUrl, pngBuffer: buf };
      }
    } catch {
      // Fall through to re-render
    }
  }

  const topic = mission?.topic?.trim() || '';
  const niche = detectNiche(`${topic} ${post.angle || ''} ${post.visual_prompt || ''}`);

  const { buffer, finalImageUrl } = await renderWatermarkFreePostPng({
    postId: post.id,
    userId: post.user_id,
    missionId: post.mission_id,
    niche,
    brandLabel: topic ? topic.slice(0, 28) : undefined,
    dayLabel: `Day ${String(post.day_number).padStart(2, '0')}`,
    headline: post.headline,
    subtext: post.subtext || undefined,
    visualPrompt: post.visual_prompt || post.angle || post.headline,
    bgImageUrl: post.bg_image_url || null,
  });

  await admin
    .from('scheduled_posts')
    .update({ image_url: finalImageUrl })
    .eq('id', post.id);

  return { imageUrl: finalImageUrl, pngBuffer: buffer };
}

export async function publishToFacebookPage(params: {
  pageId: string;
  pageAccessToken: string;
  imageUrl: string;
  caption: string;
}): Promise<string> {
  const body = new URLSearchParams({
    url: params.imageUrl,
    caption: params.caption,
    published: 'true',
    access_token: params.pageAccessToken,
  });

  const res = await fetch(`https://graph.facebook.com/v21.0/${params.pageId}/photos`, {
    method: 'POST',
    body,
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(`Facebook Error: ${json?.error?.message || res.statusText}`);
  }

  return json.post_id || json.id;
}

export async function publishToLinkedIn(params: {
  personUrn: string;
  accessToken: string;
  pngBuffer: Buffer;
  caption: string;
}): Promise<string> {
  const registerRes = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: params.personUrn,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  });

  const registerJson = await registerRes.json();
  if (!registerRes.ok) {
    throw new Error(`LinkedIn Register Upload failed: ${JSON.stringify(registerJson)}`);
  }

  const uploadUrl =
    registerJson?.value?.uploadMechanism?.[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ]?.uploadUrl;
  const assetUrn = registerJson?.value?.asset;

  if (!uploadUrl || !assetUrn) {
    throw new Error('LinkedIn did not return uploadUrl or asset URN.');
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'image/png',
    },
    body: new Uint8Array(params.pngBuffer),
  });

  if (!uploadRes.ok) {
    throw new Error(`LinkedIn Image Binary Upload failed (${uploadRes.status})`);
  }

  const postRes = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author: params.personUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: params.caption },
          shareMediaCategory: 'IMAGE',
          media: [
            {
              status: 'READY',
              media: assetUrn,
            },
          ],
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    }),
  });

  const postJson = await postRes.json();
  if (!postRes.ok) {
    throw new Error(`LinkedIn Post Publish failed: ${JSON.stringify(postJson)}`);
  }

  return postJson.id || 'published';
}

export async function executePostPublish(postId: string): Promise<PublishResult> {
  const admin = createAdminSupabase();

  const { data: post, error: postErr } = await admin
    .from('scheduled_posts')
    .select('*, missions(topic, post_to_facebook, post_to_linkedin)')
    .eq('id', postId)
    .single();

  if (postErr || !post) {
    throw new Error('Scheduled post not found.');
  }

  const { data: accounts } = await admin
    .from('social_accounts')
    .select('*')
    .eq('user_id', post.user_id)
    .eq('is_active', true);

  const fbAccount = accounts?.find((a) => a.platform === 'facebook');
  const liAccount = accounts?.find((a) => a.platform === 'linkedin');

  const { imageUrl, pngBuffer } = await ensurePostImageUploaded(post, post.missions);

  const errors: string[] = [];
  let fbPostId: string | undefined;
  let liPostId: string | undefined;

  if (post.missions?.post_to_facebook && fbAccount) {
    try {
      fbPostId = await publishToFacebookPage({
        pageId: fbAccount.account_id,
        pageAccessToken: fbAccount.access_token,
        imageUrl,
        caption: post.fb_caption,
      });
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Facebook publish failed');
    }
  }

  if (post.missions?.post_to_linkedin && liAccount) {
    try {
      liPostId = await publishToLinkedIn({
        personUrn: liAccount.account_id,
        accessToken: liAccount.access_token,
        pngBuffer,
        caption: post.li_caption,
      });
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'LinkedIn publish failed');
    }
  }

  if (!fbAccount && !liAccount) {
    errors.push('No connected Facebook Page or LinkedIn account found.');
  }

  const succeeded = Boolean(fbPostId || liPostId);

  await admin
    .from('scheduled_posts')
    .update({
      status: succeeded ? 'published' : 'failed',
      fb_post_id: fbPostId || null,
      li_post_id: liPostId || null,
      error_message: errors.length > 0 ? errors.join(' | ') : null,
      published_at: succeeded ? new Date().toISOString() : null,
    })
    .eq('id', postId);

  return { fbPostId, liPostId, imageUrl, errors };
}
