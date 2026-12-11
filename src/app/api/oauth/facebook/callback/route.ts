import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error || !code) {
    return NextResponse.redirect(`${appUrl}/?error=fb_cancelled`);
  }

  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${appUrl}/?error=login_required`);
  }

  try {
    const redirectUri = `${appUrl}/api/oauth/facebook/callback`;

    // 1. Exchange code for short-lived User Token
    const tokenRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?client_id=${process.env.FACEBOOK_APP_ID}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&client_secret=${process.env.FACEBOOK_APP_SECRET}&code=${encodeURIComponent(code)}`
    );
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      throw new Error(tokenData?.error?.message || 'Failed to get Facebook token');
    }

    // 2. Exchange for Long-Lived User Token (~60 days)
    const longRes = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${process.env.FACEBOOK_APP_ID}&client_secret=${process.env.FACEBOOK_APP_SECRET}&fb_exchange_token=${encodeURIComponent(
        tokenData.access_token
      )}`
    );
    const longData = await longRes.json();
    const userAccessToken = longData.access_token || tokenData.access_token;

    // 3. Fetch User's Facebook Pages (Pages tokens derived from Long-Lived User Token do NOT expire!)
    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,picture{url}&access_token=${encodeURIComponent(
        userAccessToken
      )}`
    );
    const pagesData = await pagesRes.json();
    const pages = pagesData.data || [];

    if (pages.length === 0) {
      return NextResponse.redirect(`${appUrl}/?error=no_facebook_pages_found`);
    }

    const admin = createAdminSupabase();

    // Save all accessible pages; activate the first one by default
    await admin
      .from('social_accounts')
      .update({ is_active: false })
      .eq('user_id', user.id)
      .eq('platform', 'facebook');

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      await admin.from('social_accounts').upsert(
        {
          user_id: user.id,
          platform: 'facebook',
          account_id: p.id,
          account_name: p.name,
          avatar_url: p.picture?.data?.url || null,
          access_token: p.access_token,
          is_active: i === 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,platform,account_id' }
      );
    }

    return NextResponse.redirect(`${appUrl}/?connected=facebook`);
  } catch (err) {
    console.error('Facebook OAuth callback error:', err);
    return NextResponse.redirect(`${appUrl}/?error=fb_oauth_failed`);
  }
}
