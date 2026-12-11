import { NextResponse } from 'next/server';export const maxDuration = 60;
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { generate30DayPlan } from '@/lib/gemini';
import { ensurePostImageUploaded } from '@/lib/socialPublish';

export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Please sign in with Google first.' }, { status: 401 });
  }

  try {
    const { topic, postToFacebook = true, postToLinkedIn = true } = await request.json();

    if (!topic || typeof topic !== 'string' || topic.trim().length < 5) {
      return NextResponse.json({ error: 'Please enter a clear 30-day topic.' }, { status: 400 });
    }

    // 1. AI plans all 30 unique posts autonomously (zero manual tone/color pickers)
    const plan = await generate30DayPlan(topic.trim());

    const admin = createAdminSupabase();

    // Pause any previous active missions for this user
    await admin
      .from('missions')
      .update({ status: 'paused' })
      .eq('user_id', user.id)
      .eq('status', 'active');

    // 2. Create new active 30-day mission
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

    // 3. Schedule Day 1..30 at daily intervals (05:00 UTC = 10:00 AM PKT)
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

    // 4. Pre-render Day 1's watermark-free 1080x1080 image immediately so user sees instant VIP preview
    try {
      const day1 = insertedPosts[0];
      if (day1) {
        const { imageUrl } = await ensurePostImageUploaded(day1);
        day1.image_url = imageUrl;
      }
    } catch (imgErr) {
      console.error('Day 1 pre-render skipped (will render on demand):', imgErr);
    }

    return NextResponse.json({
      mission,
      posts: insertedPosts,
    });
  } catch (err) {
    console.error('Create mission error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create 30-day plan.' },
      { status: 500 }
    );
  }
}
