import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { executePostPublish } from '@/lib/socialPublish';

export const maxDuration = 60;

export async function GET(request: Request) {
  // Verify Vercel Cron header or CRON_SECRET query param
  const authHeader = request.headers.get('authorization');
  const { searchParams } = new URL(request.url);
  const querySecret = searchParams.get('secret');
  const expectedSecret = process.env.CRON_SECRET;

  if (expectedSecret) {
    const validHeader = authHeader === `Bearer ${expectedSecret}`;
    const validQuery = querySecret === expectedSecret;
    if (!validHeader && !validQuery) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const admin = createAdminSupabase();
  const nowIso = new Date().toISOString();

  // Pick due posts from active missions (limit 5 per run to stay fast inside serverless timeout)
  const { data: duePosts, error } = await admin
    .from('scheduled_posts')
    .select('id, missions!inner(status)')
    .eq('status', 'scheduled')
    .eq('missions.status', 'active')
    .lte('scheduled_for', nowIso)
    .order('scheduled_for', { ascending: true })
    .limit(5);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results = [];
  for (const row of duePosts || []) {
    try {
      const res = await executePostPublish(row.id);
      results.push({ id: row.id, ...res });
    } catch (err) {
      results.push({
        id: row.id,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  return NextResponse.json({
    processed: results.length,
    results,
  });
}
