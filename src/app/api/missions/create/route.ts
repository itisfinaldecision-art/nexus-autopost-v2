import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { generate30DayPlan } from '@/lib/gemini';
import { ensurePostImageUploaded } from '@/lib/socialPublish';

export const maxDuration = 60;
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Please sign in with Google first.' }, { status: 401 });
  }

  try {
    const { topic, postToFacebook = true, postToLinkedIn = true } = await request.json();

    if (!topic || typeof topic !== 'string' || topic.trim().length < 5) {
      return NextResponse.json({ error: 'Please enter a clear 30-day topic.' }, { status: 400 });
    }

    const plan = await generate30DayPlan(topic.trim());
    const admin = createAdminSupabase();

    await admin
      .from('missions')
      .update({ status: 'paused' })
      .eq('user_id', user.id)
      .eq('status', 'active');

    const { data: mission, error: missionErr } = await admin
      .from('missions')
      .insert({
        user_id: user.id,
        topic: topic.trim(),
        post_to_facebook: Boolean(postToFacebook),
        post_to_linkedin: Boolean(postToLinkedIn),
        status: 'active',
      })
      .select()
      .single();

    if (missionErr || !mission) {
      throw new Error(missionErr?.message || 'Could not save mission.');
    }

    const baseDate = new Date();
    baseDate.setUTCHours(5, 0, 0, 0);

    const rows = plan.map((item, idx) => {
      const scheduled = new Date(baseDate.getTime() + idx * 24 * 60 * 60 * 1000);
      return {
        mission_id: mission.id,
        user_id: user.id,
        day_number: idx + 1,
        scheduled_for: scheduled.toISOString(),
        angle: item.angle,
        headline: item.headline,
        subtext: item.subtext,
        visual_prompt: item.visual_prompt,
        ai_tone: item.ai_tone,
        ai_accent_hex: item.ai_accent_hex,
        ai_template: item.ai_template,
        fb_caption: item.fb_caption,
        li_caption: item.li_caption,
        status: 'scheduled',
      };
    });

    const { data: insertedPosts, error: postsErr } = await admin
      .from('scheduled_posts')
      .insert(rows)
      .select()
      .order('day_number', { ascending: true });

    if (postsErr || !insertedPosts) {
      throw new Error(postsErr?.message || 'Could not save 30-day posts.');
    }

    const results = await Promise.allSettled(
      insertedPosts.slice(0, 3).map((post) => ensurePostImageUploaded(post, mission))
    );

    const updatedPosts = insertedPosts.map((post, idx) => {
      if (idx >= 3) return post;
      const r = results[idx];
      if (r?.status === 'fulfilled') {
        return {
          ...post,
          image_url: r.value.imageUrl,
          final_image_url: r.value.imageUrl,
        };
      }
      if (r?.status === 'rejected') {
        console.error('[create-mission] image render failed:', r.reason);
      }
      return post;
    });

    return NextResponse.json({
      mission,
      posts: updatedPosts,
    });
  } catch (err) {
    console.error('Create mission error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create 30-day plan.' },
      { status: 500 }
    );
  }
}
