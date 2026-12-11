import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function PATCH(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { accountId, platform } = await request.json();

  await supabase
    .from('social_accounts')
    .update({ is_active: false })
    .eq('user_id', user.id)
    .eq('platform', platform);

  await supabase
    .from('social_accounts')
    .update({ is_active: true })
    .eq('user_id', user.id)
    .eq('id', accountId);

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const platform = searchParams.get('platform');

  if (!platform) return NextResponse.json({ error: 'Missing platform' }, { status: 400 });

  await supabase
    .from('social_accounts')
    .delete()
    .eq('user_id', user.id)
    .eq('platform', platform);

  return NextResponse.json({ ok: true });
}
