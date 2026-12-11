import { createServerSupabase } from '@/lib/supabase/server';
import NexusApp from '@/components/NexusApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <NexusApp initialUser={user} />;
}
