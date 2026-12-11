import { createAdminSupabase } from './supabase/admin';
import { renderWatermarkFreePostPng } from './renderPostImage';

export interface PublishResult {
  fbPostId?: string;
  liPostId?: string;
  imageUrl: string;
  errors: string[];
}

export async function ensurePostImageUploaded(post: {
  id: string;
  user_id: string;
  headline: string;
  subtext: string;
  angle: string;
  day_number: number;
  ai_accent_hex: string;
  ai_template: string;
  visual_prompt: string;
  image_url?: string | null;
}): Promise<{ imageUrl: string; pngBuffer: Buffer }> {
  const admin = createAdminSupabase();

  // Always render if no image URL exists yet
  if (post.image_url) {
    try {
      const existingRes = await fetch(post.image_url);
      if (existingRes.ok) {
        const buf = Buffer.from(await existingRes.arrayBuffer());
        return { imageUrl: post.image_url, pngBuffer: buf };
      }
    } catch {
      // Regenerate below
    }
  }

  const pngBuffer = await renderWatermarkFreePostPng({
    headline: post.headline,
    subtext: post.subtext,
    angle: post.angle,
    dayNumber: post.day_number,
    accentHex: post.ai_accent_hex,
    template: post.ai_template,
    visualPrompt: post.visual_prompt,
  });

  const filePath = `${post.user_id}/${post.id}.png`;
  const { error: uploadErr } = await admin.storage
    .from('post-images')
    .upload(filePath, pngBuffer, {
      contentType: 'image/png',
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Supabase Storage upload failed: ${uploadErr.message}`);
  }

  const { data: pubData } = admin.storage.from('post-images').getPublicUrl(filePath);
  const imageUrl = pubData.publicUrl;

  await admin
    .from('scheduled_posts')
    .update({ image_url: imageUrl })
    .eq('id', post.id);

  return { imageUrl, pngBuffer };
}

/**
 * Publishes an image + caption directly to a connected Facebook Page via Meta Graph API v21.0
 */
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

/**
 * Publishes an image + caption directly to LinkedIn (Personal Profile) via LinkedIn Assets + UGC Posts API
 */
export async function publishToLinkedIn(params: {
  personUrn: string; // e.g., urn:li:person:ABC123
  accessToken: string;
  pngBuffer: Buffer;
  caption: string;
}): Promise<string> {
  // Step 1: Register Image Upload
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

  // Step 2: Upload raw PNG bytes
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

  // Step 3: Publish UGC Post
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

/**
 * Full pipeline for publishing a single scheduled_posts record
 */
export async function executePostPublish(postId: string): Promise<PublishResult> {
  const admin = createAdminSupabase();

  const { data: post, error: postErr } = await admin
    .from('scheduled_posts')
    .select('*, missions(post_to_facebook, post_to_linkedin)')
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

  const { imageUrl, pngBuffer } = await ensurePostImageUploaded(post);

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
