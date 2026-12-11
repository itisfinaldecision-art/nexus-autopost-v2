import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET() {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [{ data: accounts }, { data: missions }] = await Promise.all([
    supabase
      .from('social_accounts')
      .select('id, platform, account_id, account_name, avatar_url, is_active')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('missions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1),
  ]);

  const activeMission = missions?.[0] || null;
  let posts: unknown[] = [];

  if (activeMission) {
    const { data: postRows } = await supabase
      .from('scheduled_posts')
      .select('*')
      .eq('mission_id', activeMission.id)
      .order('day_number', { ascending: true });
    posts = postRows || [];
  }

  return NextResponse.json({
    accounts: accounts || [],
    mission: activeMission,
    posts,
  });
}
