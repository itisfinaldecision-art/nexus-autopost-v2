'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';
import {
  Sparkles,
  CheckCircle2,
  Calendar,
  Send,
  LogOut,
  Loader2,
  Link2,
  Image as ImageIcon,
  AlertCircle,
  ChevronRight,
  X,
  RefreshCw,
} from 'lucide-react';

interface SocialAccount {
  id: string;
  platform: 'facebook' | 'linkedin';
  account_id: string;
  account_name: string;
  avatar_url: string | null;
  is_active: boolean;
}

interface Mission {
  id: string;
  topic: string;
  post_to_facebook: boolean;
  post_to_linkedin: boolean;
  status: string;
}

interface ScheduledPost {
  id: string;
  day_number: number;
  scheduled_for: string;
  angle: string;
  headline: string;
  subtext: string;
  ai_tone: string;
  ai_accent_hex: string;
  ai_template: string;
  fb_caption: string;
  li_caption: string;
  image_url: string | null;
  status: 'scheduled' | 'published' | 'failed';
  error_message: string | null;
}

type TabKey = 'accounts' | 'topic' | 'plan';

const QUICK_TOPICS = [
  'Amazon PPC optimization, cutting wasted ad spend, and scaling e-commerce brands',
  'Daily AI tools, automation workflows, and digital business growth tips',
  'Product sourcing from China, private label branding, and online store profits',
  'Personal branding, high-converting LinkedIn content, and client acquisition',
];

export default function NexusApp({ initialUser }: { initialUser: User | null }) {
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(initialUser);
  const [tab, setTab] = useState<TabKey>('accounts');
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [mission, setMission] = useState<Mission | null>(null);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Mission Form
  const [topic, setTopic] = useState('');
  const [postToFb, setPostToFb] = useState(true);
  const [postToLi, setPostToLi] = useState(true);
  const [creatingPlan, setCreatingPlan] = useState(false);

  // Preview Modal
  const [selectedPost, setSelectedPost] = useState<ScheduledPost | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<'facebook' | 'linkedin'>('facebook');
  const [renderingId, setRenderingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const showToast = (type: 'success' | 'error', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const res = await fetch('/api/dashboard');
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts || []);
        setMission(data.mission || null);
        setPosts(data.posts || []);
        if (data.mission && (data.posts?.length || 0) > 0) {
          setTab('plan');
        } else if ((data.accounts?.length || 0) > 0) {
          setTab('topic');
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Read OAuth redirect messages from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('connected');
    const error = params.get('error');
    if (connected === 'facebook') {
      showToast('success', 'Facebook Page successfully connected!');
      window.history.replaceState({}, '', '/');
    } else if (connected === 'linkedin') {
      showToast('success', 'LinkedIn account successfully connected!');
      window.history.replaceState({}, '', '/');
    } else if (error) {
      showToast('error', `Connection note: ${error.replace(/_/g, ' ')}`);
      window.history.replaceState({}, '', '/');
    }
  }, []);

  // 100% Genuine Google OAuth via Supabase Auth
  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAccounts([]);
    setMission(null);
    setPosts([]);
  };

  const handleDisconnect = async (platform: 'facebook' | 'linkedin') => {
    await fetch(`/api/accounts?platform=${platform}`, { method: 'DELETE' });
    showToast('success', `${platform === 'facebook' ? 'Facebook Page' : 'LinkedIn'} disconnected.`);
    loadDashboard();
  };

  const handleSelectFbPage = async (accountId: string) => {
    await fetch('/api/accounts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, platform: 'facebook' }),
    });
    loadDashboard();
  };

  const handleFinalizePlan = async () => {
    if (!topic.trim()) {
      showToast('error', 'Pehle apna 30-day topic likhein.');
      return;
    }
    setCreatingPlan(true);
    try {
      const res = await fetch('/api/missions/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          postToFacebook: postToFb,
          postToLinkedIn: postToLi,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Plan creation failed');
      setMission(data.mission);
      setPosts(data.posts || []);
      setTab('plan');
      showToast('success', '30-Day Plan finalized! Daily automatic posting is now active.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleRenderPreview = async (post: ScheduledPost) => {
    setRenderingId(post.id);
    try {
      const res = await fetch(`/api/posts/${post.id}/render`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate image');
      const updated = { ...post, image_url: data.image_url };
      setSelectedPost(updated);
      setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Image generation failed');
    } finally {
      setRenderingId(null);
    }
  };

  const handlePublishNow = async (post: ScheduledPost) => {
    setPublishingId(post.id);
    try {
      const res = await fetch(`/api/posts/${post.id}/publish`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Publish failed');

      if (data.errors?.length && !data.fbPostId && !data.liPostId) {
        showToast('error', data.errors[0]);
      } else {
        showToast('success', `Day ${post.day_number} live publish ho gayi!`);
      }
      await loadDashboard();
      setSelectedPost(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setPublishingId(null);
    }
  };

  const fbAccounts = accounts.filter((a) => a.platform === 'facebook');
  const activeFb = fbAccounts.find((a) => a.is_active) || fbAccounts[0];
  const activeLi = accounts.find((a) => a.platform === 'linkedin' && a.is_active);

  // ---------------- LOGIN SCREEN (Genuine Google OAuth) ----------------
  if (!user) {
    return (
      <div className="min-h-screen bg-[#09090B] flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md bg-[#111113] border border-zinc-800/80 rounded-3xl p-8 sm:p-10 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-white text-black flex items-center justify-center font-black text-xl">
              N
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">NEXUS</h1>
              <p className="text-xs text-zinc-400">30-Day Autonomous Social Agent</p>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
            Ek topic dein. Baqi 30 din AI khud post karega.
          </h2>
          <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
            Genuine Google login karein, apna Facebook Page aur LinkedIn connect karein — roz unique AI graphic + caption automatically publish hogi.
          </p>

          <button
            onClick={handleGoogleLogin}
            className="mt-8 w-full flex items-center justify-center gap-3 bg-white hover:bg-zinc-200 active:scale-[0.99] text-black font-semibold py-4 px-5 rounded-2xl transition shadow-lg"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="mt-6 pt-6 border-t border-zinc-800/80 grid grid-cols-3 gap-2 text-center text-[11px] text-zinc-500">
            <div>100% Real OAuth</div>
            <div>Zero Watermarks</div>
            <div>24/7 Cloud Post</div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- MAIN VIP DASHBOARD (Mobile + Laptop Responsive) ----------------
  return (
    <div className="min-h-screen bg-[#09090B] pb-24 md:pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl border text-sm font-medium shadow-2xl flex items-center gap-2.5 ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-700/60 text-emerald-200'
              : 'bg-red-950/90 border-red-700/60 text-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center font-black">
              N
            </div>
            <span className="font-bold tracking-tight text-white text-lg">NEXUS</span>
          </div>

          {/* Desktop 3-Step Nav */}
          <nav className="hidden md:flex items-center gap-1 bg-[#111113] p-1 rounded-xl border border-zinc-800">
            {[
              { key: 'accounts', label: '1. Accounts' },
              { key: 'topic', label: '2. Topic' },
              { key: 'plan', label: `3. 30-Day Plan${posts.length ? ` (${posts.length})` : ''}` },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key as TabKey)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  tab === item.key
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Genuine Google User Profile */}
          <div className="flex items-center gap-3">
            {user.user_metadata?.avatar_url && (
              <img
                src={user.user_metadata.avatar_url}
                alt="User"
                className="w-8 h-8 rounded-full border border-zinc-700"
              />
            )}
            <span className="hidden sm:inline text-sm text-zinc-300 font-medium max-w-[140px] truncate">
              {user.user_metadata?.full_name || user.email}
            </span>
            <button
              onClick={handleSignOut}
              title="Sign Out"
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8">
        {loadingData ? (
          <div className="py-24 flex flex-col items-center justify-center text-zinc-400 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-white" />
            <p className="text-sm">Loading your workspace...</p>
          </div>
        ) : null}

        {/* STEP 1: ACCOUNTS (100% Genuine OAuth Connect) */}
        {!loadingData && tab === 'accounts' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-500 font-semibold">
                Step 1 of 3
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                Apne Accounts Connect Karein
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                Official Facebook aur LinkedIn login se connect karein — koi token ya ID copy-paste karne ki zaroorat nahi.
              </p>
            </div>

            {/* Facebook Page Card */}
            <div className="bg-[#111113] border border-zinc-800/90 rounded-3xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#1877F2]/15 border border-[#1877F2]/30 flex items-center justify-center text-[#1877F2] font-black text-xl">
                    f
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">Facebook Page</h3>
                    {activeFb ? (
                      <p className="text-xs text-emerald-400 flex items-center gap-1.5 mt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Connected: {activeFb.account_name}
                      </p>
                    ) : (
                      <p className="text-xs text-zinc-400 mt-0.5">Not connected yet</p>
                    )}
                  </div>
                </div>

                {activeFb ? (
                  <button
                    onClick={() => handleDisconnect('facebook')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 text-zinc-300 hover:text-red-300 transition"
                  >
                    Disconnect
                  </button>
                ) : (
                  <a
                    href="/api/oauth/facebook/start"
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#1877F2] hover:bg-[#166FE5] text-white transition"
                  >
                    Connect Facebook
                  </a>
                )}
              </div>

              {/* Page Selector if user manages multiple Facebook Pages */}
              {fbAccounts.length > 1 && (
                <div className="pt-3 border-t border-zinc-800/80">
                  <label className="text-xs text-zinc-400 block mb-2">
                    Select Active Facebook Page:
                  </label>
                  <select
                    value={activeFb?.id || ''}
                    onChange={(e) => handleSelectFbPage(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  >
                    {fbAccounts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.account_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* LinkedIn Card */}
            <div className="bg-[#111113] border border-zinc-800/90 rounded-3xl p-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#0A66C2]/15 border border-[#0A66C2]/30 flex items-center justify-center text-[#0A66C2] font-black text-lg">
                  in
                </div>
                <div>
                  <h3 className="font-semibold text-white">LinkedIn</h3>
                  {activeLi ? (
                    <p className="text-xs text-emerald-400 flex items-center gap-1.5 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Connected: {activeLi.account_name}
                    </p>
                  ) : (
                    <p className="text-xs text-zinc-400 mt-0.5">Not connected yet</p>
                  )}
                </div>
              </div>

              {activeLi ? (
                <button
                  onClick={() => handleDisconnect('linkedin')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 text-zinc-300 hover:text-red-300 transition"
                >
                  Disconnect
                </button>
              ) : (
                <a
                  href="/api/oauth/linkedin/start"
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#0A66C2] hover:bg-[#0958A8] text-white transition"
                >
                  Connect LinkedIn
                </a>
              )}
            </div>

            <button
              onClick={() => setTab('topic')}
              className="w-full py-4 rounded-2xl bg-white hover:bg-zinc-200 text-black font-semibold flex items-center justify-center gap-2 transition"
            >
              Next: 30-Day Topic Likhein
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: TOPIC (Single Box, Zero Manual Pickers, No Autopilot Switch) */}
        {!loadingData && tab === 'topic' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-500 font-semibold">
                Step 2 of 3
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                Apna 30 Din Ka Topic Likhein
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                AI khud 30 bilkul alag topics, captions, colors, layouts, aur watermark-free graphics bana kar roz automatically post karega.
              </p>
            </div>

            <div className="bg-[#111113] border border-zinc-800/90 rounded-3xl p-6 space-y-5">
              <textarea
                rows={4}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Misal: 30 din tak Amazon PPC, e-commerce scaling, aur profitable ad strategies par roz unique value posts karo..."
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-zinc-500 rounded-2xl p-4 text-sm sm:text-base text-white placeholder:text-zinc-500 outline-none resize-none"
              />

              {/* Quick Suggestions */}
              <div className="space-y-2">
                <p className="text-xs text-zinc-500 font-medium">Quick Ideas (Tap to use):</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TOPICS.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTopic(item)}
                      className="text-xs text-left px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition"
                    >
                      {item.slice(0, 52)}...
                    </button>
                  ))}
                </div>
              </div>

              {/* Simple Channel Checkboxes */}
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPostToFb(!postToFb)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition flex items-center gap-2 ${
                    postToFb
                      ? 'bg-[#1877F2]/15 border-[#1877F2]/50 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Facebook Page {activeFb ? `(${activeFb.account_name})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setPostToLi(!postToLi)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition flex items-center gap-2 ${
                    postToLi
                      ? 'bg-[#0A66C2]/15 border-[#0A66C2]/50 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  LinkedIn {activeLi ? `(${activeLi.account_name})` : ''}
                </button>
              </div>

              <button
                onClick={handleFinalizePlan}
                disabled={creatingPlan}
                className="w-full py-4 rounded-2xl bg-white hover:bg-zinc-200 disabled:opacity-60 text-black font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition shadow-xl"
              >
                {creatingPlan ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    AI 30 Unique Posts Plan Kar Raha Hai...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Finalize 30-Day Plan
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: 30-DAY PLAN & LIVE PREVIEW */}
        {!loadingData && tab === 'plan' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  30-Day Daily Schedule Active
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                  Aapka 30-Day Plan
                </h1>
                {mission && (
                  <p className="text-sm text-zinc-400 mt-1 line-clamp-2 max-w-2xl">
                    {mission.topic}
                  </p>
                )}
              </div>

              <button
                onClick={() => setTab('topic')}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-white self-start sm:self-auto"
              >
                + New 30-Day Topic
              </button>
            </div>

            {posts.length === 0 ? (
              <div className="bg-[#111113] border border-zinc-800 rounded-3xl p-12 text-center">
                <p className="text-zinc-400 text-sm">Abhi koi 30-day plan active nahi hai.</p>
                <button
                  onClick={() => setTab('topic')}
                  className="mt-4 px-6 py-3 rounded-xl bg-white text-black font-semibold text-sm"
                >
                  Create 30-Day Plan
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {posts.map((post) => (
                  <button
                    key={post.id}
                    onClick={() => setSelectedPost(post)}
                    className="text-left bg-[#111113] hover:bg-[#161619] border border-zinc-800/90 hover:border-zinc-700 rounded-3xl p-5 flex flex-col justify-between gap-4 transition group"
                  >
                    <div className="space-y-3 w-full">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200">
                          Day {post.day_number}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                            post.status === 'published'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : post.status === 'failed'
                              ? 'bg-red-500/15 text-red-400'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          {post.status === 'published'
                            ? 'Published'
                            : post.status === 'failed'
                            ? 'Failed'
                            : new Date(post.scheduled_for).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })}
                        </span>
                      </div>

                      <h3 className="font-bold text-white text-base leading-snug line-clamp-2">
                        {post.headline}
                      </h3>
                      <p className="text-xs text-zinc-400 line-clamp-2">{post.angle}</p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-zinc-500 pt-3 border-t border-zinc-800/70 w-full">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: post.ai_accent_hex }}
                        />
                        {post.ai_tone}
                      </span>
                      <span className="text-zinc-300 group-hover:translate-x-0.5 transition">
                        Open →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MOBILE BOTTOM NAV BAR (3 Big Easy Buttons) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111113]/95 backdrop-blur-xl border-t border-zinc-800 px-3 py-2 grid grid-cols-3 gap-2">
        {[
          { key: 'accounts', label: 'Accounts', icon: Link2 },
          { key: 'topic', label: 'Topic', icon: Sparkles },
          { key: 'plan', label: '30-Day Plan', icon: Calendar },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key as TabKey)}
              className={`flex flex-col items-center justify-center py-2 rounded-2xl text-[11px] font-semibold gap-1 transition ${
                active ? 'bg-white text-black' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* POST PREVIEW & INSTANT PUBLISH MODAL */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#111113] border border-zinc-800 w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-zinc-400">
                  Day {selectedPost.day_number} • {selectedPost.angle}
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                  {selectedPost.headline}
                </h2>
              </div>
              <button
                onClick={() => setSelectedPost(null)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Watermark-Free 1080x1080 Graphic */}
              <div className="space-y-3">
                <div className="aspect-square rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
                  {selectedPost.image_url ? (
                    <img
                      src={selectedPost.image_url}
                      alt={selectedPost.headline}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-3">
                      <ImageIcon className="w-8 h-8 text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-400">
                        Graphic auto-publish ke waqt khud ban jayegi, ya abhi preview karein:
                      </p>
                      <button
                        onClick={() => handleRenderPreview(selectedPost)}
                        disabled={renderingId === selectedPost.id}
                        className="px-4 py-2.5 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-2"
                      >
                        {renderingId === selectedPost.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        Generate Preview Graphic
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Captions Switcher */}
              <div className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex gap-2 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                    <button
                      onClick={() => setPreviewPlatform('facebook')}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold transition ${
                        previewPlatform === 'facebook'
                          ? 'bg-white text-black'
                          : 'text-zinc-400'
                      }`}
                    >
                      Facebook Caption
                    </button>
                    <button
                      onClick={() => setPreviewPlatform('linkedin')}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold transition ${
                        previewPlatform === 'linkedin'
                          ? 'bg-white text-black'
                          : 'text-zinc-400'
                      }`}
                    >
                      LinkedIn Caption
                    </button>
                  </div>

                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-xs sm:text-sm text-zinc-200 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                    {previewPlatform === 'facebook'
                      ? selectedPost.fb_caption
                      : selectedPost.li_caption}
                  </div>

                  {selectedPost.error_message && (
                    <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/50 text-xs text-red-300">
                      {selectedPost.error_message}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => handlePublishNow(selectedPost)}
                  disabled={publishingId === selectedPost.id}
                  className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 disabled:opacity-60 text-black font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  {publishingId === selectedPost.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Publishing Live...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Post Now (Live)
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
