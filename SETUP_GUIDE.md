# NEXUS AutoPost — 100% Genuine Deployment Guide (Free Hosting)

Ye asli production Next.js + Supabase + Vercel software hai jisme:
- **Genuine Continue with Google** (Supabase Auth)
- **Genuine Connect Facebook Page** (Meta Official OAuth — bina token copy-paste kiye)
- **Genuine Connect LinkedIn** (LinkedIn Official OAuth)
- **Zero Gemini Watermark** (16% automatic edge-crop + crisp 1080x1080 graphic text)
- **24/7 Daily Auto-Posting** (Vercel Cron Job — laptop/mobile band ho tab bhi roz post hogi)

---

## Step 1: Supabase Setup (Free Database + Genuine Google Login)
1. [supabase.com](https://supabase.com) par free account bana kar **New Project** banayein.
2. Left menu se **SQL Editor** kholein, `supabase/schema.sql` ka poora code paste kar ke **Run** dabaein.
3. **Settings → API** se ye 3 keys copy kar lein:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. **Google Login Enable Karein:**
   - [console.cloud.google.com](https://console.cloud.google.com) → APIs & Services → Credentials → **Create OAuth Client ID (Web Application)**.
   - Authorized Redirect URI mein Supabase ka callback URL dalein (jo Supabase → Authentication → Providers → Google mein likha hota hai: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`).
   - Client ID aur Secret copy kar ke Supabase → Authentication → Providers → **Google** mein paste kar ke ON kar dein.

---

## Step 2: Gemini API Key (Free)
1. [aistudio.google.com/apikey](https://aistudio.google.com/apikey) par jayein.
2. **Create API Key** dabaein aur `GEMINI_API_KEY` save kar lein.

---

## Step 3: Facebook Page Official OAuth (Free)
1. [developers.facebook.com](https://developers.facebook.com) par **Create App** → *Other* → *Business* select karein.
2. **Facebook Login for Business** product add karein.
3. Valid OAuth Redirect URIs mein apna live domain dalein:
   `https://YOUR-APP.vercel.app/api/oauth/facebook/callback`
4. App Settings → Basic se `FACEBOOK_APP_ID` aur `FACEBOOK_APP_SECRET` copy karein.
*(Note: Testing/Development mode mein aap apne Facebook Pages par foran auto-post kar sakte hain. Doosre public users ke liye Meta App Review se `pages_manage_posts` approve karwana hota hai.)*

---

## Step 4: LinkedIn Official OAuth (Free)
1. [linkedin.com/developers/apps](https://www.linkedin.com/developers/apps) par **Create App** banayein.
2. **Products** tab mein ye dono products **Request Access** (instant approve hote hain) kar lein:
   - **Sign In with LinkedIn using OpenID Connect**
   - **Share on LinkedIn**
3. **Auth** tab mein Authorized Redirect URL dalein:
   `https://YOUR-APP.vercel.app/api/oauth/linkedin/callback`
4. `LINKEDIN_CLIENT_ID` aur `LINKEDIN_CLIENT_SECRET` copy kar lein.

---

## Step 5: Vercel par 2-Minute Free Deploy
1. Is folder ko GitHub par upload karein (private repo bhi chalega).
2. [vercel.com](https://vercel.com) par GitHub se login kar ke **Add New Project** → apna repo import karein.
3. **Environment Variables** mein `.env.example` wali saari keys paste karein (`NEXT_PUBLIC_APP_URL` mein apna Vercel URL dalein, e.g. `https://nexus-autopost.vercel.app`).
4. **Deploy** dabaein!
5. Supabase → Authentication → URL Configuration → **Site URL** aur **Redirect URLs** mein apna Vercel URL (`https://nexus-autopost.vercel.app/**`) add kar dein.

**Done!** Ab aapka 100% genuine mobile + laptop VIP software live hai. Daily 10:00 AM PKT (`05:00 UTC`) par Vercel Cron khud aapke Facebook Page aur LinkedIn par post karta rahega.
