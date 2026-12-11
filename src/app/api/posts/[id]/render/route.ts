import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { ensurePostImageUploaded } from '@/lib/socialPublish';

export const maxDuration = 60;

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: post } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', user.id)
    .single();

  if (!post) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }

  try {
    const { imageUrl } = await ensurePostImageUploaded(post);
    return NextResponse.json({ image_url: imageUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image render failed' },
      { status: 500 }
    );
  }
}
