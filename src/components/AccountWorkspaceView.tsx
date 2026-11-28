import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Loader2,
  LogOut,
  Plus,
  Save,
  Trash2,
  UserCircle2,
  Volume2,
} from 'lucide-react';
import {
  BGM_MOODS,
  COLOR_GRADES,
  SUBTITLE_MODES,
  SUBTITLE_STYLES,
  VIDEO_TYPES,
  VISUAL_STYLES,
} from '../constants/studioData';
import { useAuth } from '../context/AuthContext';
import type { BrandPresetDoc } from '../lib/cloudStore';
import type {
  AspectRatio,
  BgmMood,
  ColorGradePreset,
  SubtitleLanguageMode,
  SubtitleStyle,
  VideoType,
  VisualStyle,
  VoiceInfo,
} from '../types';

interface AccountWorkspaceViewProps {
  voices: VoiceInfo[];
  onApplyPresetToStudio: (preset: BrandPresetDoc) => void;
  onNotify: (message: string) => void;
}

export function AccountWorkspaceView({
  voices,
  onApplyPresetToStudio,
  onNotify,
}: AccountWorkspaceViewProps) {
  const {
    user,
    authReady,
    authBusy,
    authError,
    profile,
    presets,
    cloudProjects,
    signInWithGoogle,
    signOutUser,
    saveProfile,
    createPreset,
    removePreset,
  } = useAuth();

  // Profile form state
  const [displayName, setDisplayName] = useState('');
  const [channelName, setChannelName] = useState('');
  const [defaultVoice, setDefaultVoice] = useState('te-IN-MohanNeural');
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<AspectRatio>('16:9');
  const [defaultVisualStyle, setDefaultVisualStyle] = useState<VisualStyle>('cinematic');
  const [savingProfile, setSavingProfile] = useState(false);

  // Voice audition state
  const [auditioning, setAuditioning] = useState(false);

  // New preset composer state
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetType, setPresetType] = useState<VideoType>('documentary');
  const [presetVoice, setPresetVoice] = useState('te-IN-MohanNeural');
  const [presetAspect, setPresetAspect] = useState<AspectRatio>('16:9');
  const [presetStyle, setPresetStyle] = useState<VisualStyle>('cinematic');
  const [presetSubLang, setPresetSubLang] = useState<SubtitleLanguageMode>('native');
  const [presetSubStyle, setPresetSubStyle] = useState<SubtitleStyle>('cinematic');
  const [presetGrade, setPresetGrade] = useState<ColorGradePreset>('cinematic');
  const [presetBgm, setPresetBgm] = useState<BgmMood>('documentary_warm');
  const [savingPreset, setSavingPreset] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setChannelName(profile.channelName || '');
      setDefaultVoice(profile.defaultVoice || 'te-IN-MohanNeural');
      setDefaultAspectRatio(profile.defaultAspectRatio || '16:9');
      setDefaultVisualStyle(profile.defaultVisualStyle || 'cinematic');
    }
  }, [profile]);

  const handleAuditionVoice = async (voiceShortName: string) => {
    setAuditioning(true);
    try {
      const resp = await fetch('/api/voices/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: voiceShortName }),
      });
      if (!resp.ok) throw new Error('Voice preview unavailable');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      onNotify('Could not play voice preview right now.');
    } finally {
      setAuditioning(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const matchedVoice = voices.find((v) => v.shortName === defaultVoice);
      await saveProfile({
        displayName: displayName.trim() || 'Creator',
        channelName: channelName.trim(),
        defaultLanguage: matchedVoice?.languageName || 'Telugu',
        defaultVoice,
        defaultAspectRatio,
        defaultVisualStyle,
      });
      onNotify('Creator profile and studio defaults saved.');
    } catch {
      onNotify('Could not save profile changes.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreatePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSavingPreset(true);
    try {
      await createPreset({
        name: presetName.trim(),
        videoType: presetType,
        voice: presetVoice,
        aspectRatio: presetAspect,
        visualStyle: presetStyle,
        subtitleLanguage: presetSubLang,
        subtitleStyle: presetSubStyle,
        colorGrade: presetGrade,
        bgmMood: presetBgm,
      });
      setPresetName('');
      setShowPresetForm(false);
      onNotify('Brand preset saved to your cloud workspace.');
    } catch {
      onNotify('Could not save brand preset.');
    } finally {
      setSavingPreset(false);
    }
  };

  if (!authReady) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-xl border border-[#1C2433] bg-[#10151E]" />
        <div className="h-64 animate-pulse rounded-xl border border-[#1C2433] bg-[#10151E]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-6 sm:p-8">
          <div className="text-xs font-medium text-[#E5A93C]">
            Creator Account & Cloud Workspace
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#F3F6FB]">
            Sign in to sync your studio across devices
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#9AA6BA]">
            Use your Google account to save reusable Brand Presets, set your default Telugu or global narrator voice, star favorite videos, and access your workspace history from any phone, tablet, or desktop.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 border-y border-[#1C2433] py-5 text-xs">
            <div>
              <div className="font-semibold text-[#EDF1F7]">Brand Presets</div>
              <p className="mt-1 text-[#8E9BB0]">
                Save one-click channel setups for Shorts, Documentaries, and Stories.
              </p>
            </div>
            <div>
              <div className="font-semibold text-[#EDF1F7]">Default Preferences</div>
              <p className="mt-1 text-[#8E9BB0]">
                Auto-load your favorite voice, aspect ratio, and visual direction.
              </p>
            </div>
            <div>
              <div className="font-semibold text-[#EDF1F7]">Private Cloud Sync</div>
              <p className="mt-1 text-[#8E9BB0]">
                Starred projects and channel settings stay strictly private to your account.
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#7F1D1D] bg-[#281115] px-4 py-3 text-xs text-[#FCA5A5]"
            >
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={async () => {
                const ok = await signInWithGoogle();
                if (ok) onNotify('Signed in to your KathaCut workspace.');
              }}
              className="inline-flex min-h-[46px] items-center gap-2.5 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#090C11] transition-colors hover:bg-[#F0BC5E] disabled:opacity-60"
            >
              {authBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserCircle2 className="h-4 w-4" />
              )}
              Continue with Google
            </button>
          </div>
        </section>
      </div>
    );
  }

  const favoriteCount = cloudProjects.filter((p) => p.isFavorite).length;

  return (
    <div className="space-y-8">
      {/* Creator Account Header */}
      <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            {user.photoURL && !avatarFailed ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || 'Creator avatar'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-14 w-14 rounded-full object-cover border border-[#2A3548] shrink-0"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1C2433] text-lg font-semibold text-[#E5A93C] shrink-0">
                {(profile?.displayName || user.email || 'C').slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#F3F6FB] truncate">
                {profile?.displayName || user.displayName || 'Creator'}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9BB0]">
                <span className="truncate">{user.email}</span>
                {profile?.channelName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C5D0E2]">{profile.channelName}</span>
                  </>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7D8A9F] font-mono tabular-nums">
                <span>{cloudProjects.length} synced projects</span>
                <span aria-hidden="true">·</span>
                <span>{favoriteCount} favorites</span>
                <span aria-hidden="true">·</span>
                <span>{presets.length} brand presets</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              await signOutUser();
              onNotify('Signed out cleanly.');
            }}
            className="inline-flex min-h-[42px] items-center gap-2 self-start sm:self-center rounded-lg border border-[#2B364B] bg-[#161D29] px-4 py-2 text-xs font-medium text-[#DCE3F0] transition-colors hover:border-[#465775] whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Creator Profile & Studio Defaults */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-[#F3F6FB]">
              01. Studio Defaults & Channel Identity
            </h2>
            <p className="mt-1 text-xs text-[#8E9BB0]">
              New videos automatically start with these defaults.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
              Creator Display Name
            </label>
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3.5 text-sm text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
              Channel / Studio Name
            </label>
            <input
              type="text"
              maxLength={80}
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="e.g., Telugu Kathalu Studio"
              className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3.5 text-sm text-[#F3F6FB] placeholder-[#5B677C] focus:border-[#E5A93C] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#B8C4D8]">
                Default Neural Voice
              </label>
              <button
                type="button"
                disabled={auditioning}
                onClick={() => handleAuditionVoice(defaultVoice)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C] hover:text-[#F0BC5E] disabled:opacity-50"
              >
                {auditioning ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                Audition Voice
              </button>
            </div>
            <select
              value={defaultVoice}
              onChange={(e) => setDefaultVoice(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
            >
              {voices.map((v) => (
                <option key={v.shortName} value={v.shortName}>
                  {v.languageName} ({v.nativeName}) — {v.friendlyName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
                Default Aspect
              </label>
              <select
                value={defaultAspectRatio}
                onChange={(e) =>
                  setDefaultAspectRatio(e.target.value as AspectRatio)
                }
                className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs font-mono text-[#F3F6FB]"
              >
                <option value="16:9">16:9 YouTube</option>
                <option value="9:16">9:16 Shorts</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
                Default Visual Look
              </label>
              <select
                value={defaultVisualStyle}
                onChange={(e) =>
                  setDefaultVisualStyle(e.target.value as VisualStyle)
                }
                className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB]"
              >
                {VISUAL_STYLES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#090C11] transition-colors hover:bg-[#F0BC5E] disabled:opacity-60"
          >
            {savingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Studio Defaults
          </button>
        </form>

        {/* Right: Reusable Brand Presets Library */}
        <section className="lg:col-span-7 rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F3F6FB]">
                02. Saved Brand Presets
              </h2>
              <p className="mt-1 text-xs text-[#8E9BB0]">
                Standardize voice, framing, captions, and grading across series.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowPresetForm((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 self-start sm:self-center rounded-lg border border-[#2B364B] bg-[#161D29] px-3.5 py-2 text-xs font-medium text-[#F3F6FB] hover:border-[#465775] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-[#E5A93C]" />
              {showPresetForm ? 'Cancel' : 'New Preset'}
            </button>
          </div>

          {showPresetForm && (
            <form
              onSubmit={handleCreatePreset}
              className="rounded-lg border border-[#252F42] bg-[#0B0F17] p-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-[#B8C4D8] mb-1">
                  Preset Name
                </label>
                <input
                  type="text"
                  minLength={2}
                  maxLength={60}
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g., Telugu History 16:9 — Mohan Cinematic"
                  className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-sm text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={presetType}
                  onChange={(e) => setPresetType(e.target.value as VideoType)}
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {VIDEO_TYPES.map((vt) => (
                    <option key={vt.id} value={vt.id}>
                      {vt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={presetAspect}
                  onChange={(e) => setPresetAspect(e.target.value as AspectRatio)}
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs font-mono text-[#F3F6FB]"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
                <select
                  value={presetStyle}
                  onChange={(e) => setPresetStyle(e.target.value as VisualStyle)}
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {VISUAL_STYLES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={presetVoice}
                  onChange={(e) => setPresetVoice(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {voices.map((v) => (
                    <option key={v.shortName} value={v.shortName}>
                      {v.languageName} — {v.friendlyName}
                    </option>
                  ))}
                </select>
                <select
                  value={presetSubLang}
                  onChange={(e) =>
                    setPresetSubLang(e.target.value as SubtitleLanguageMode)
                  }
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {SUBTITLE_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      Captions: {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={presetSubStyle}
                  onChange={(e) =>
                    setPresetSubStyle(e.target.value as SubtitleStyle)
                  }
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {SUBTITLE_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      Style: {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value={presetGrade}
                  onChange={(e) =>
                    setPresetGrade(e.target.value as ColorGradePreset)
                  }
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {COLOR_GRADES.map((cg) => (
                    <option key={cg.id} value={cg.id}>
                      Grade: {cg.label}
                    </option>
                  ))}
                </select>
                <select
                  value={presetBgm}
                  onChange={(e) => setPresetBgm(e.target.value as BgmMood)}
                  className="min-h-[38px] rounded-lg border border-[#252F42] bg-[#090C11] px-2.5 text-xs text-[#F3F6FB]"
                >
                  {BGM_MOODS.map((bg) => (
                    <option key={bg.id} value={bg.id}>
                      BGM: {bg.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPreset}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#090C11] hover:bg-[#F0BC5E] disabled:opacity-60"
                >
                  {savingPreset ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Save Preset
                </button>
              </div>
            </form>
          )}

          {presets.length === 0 ? (
            <div className="rounded-lg border border-[#1C2433] bg-[#0B0F17] p-8 text-center">
              <div className="text-sm font-medium text-[#DCE3F0]">
                No saved brand presets yet
              </div>
              <p className="mt-1 text-xs text-[#7D8A9F]">
                Save your favorite Telugu or multilingual format combination once and apply it to any new video in one click.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#1C2433] rounded-lg border border-[#1C2433] bg-[#0B0F17]">
              {presets.map((preset) => (
                <div
                  key={preset.presetId}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F3F6FB] truncate">
                      {preset.name}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9BB0]">
                      <span className="capitalize">{preset.videoType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {preset.aspectRatio}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{preset.voice}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{preset.visualStyle}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onApplyPresetToStudio(preset)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1A2231] px-3 py-1.5 text-xs font-medium text-[#F3F6FB] hover:bg-[#253045] whitespace-nowrap"
                    >
                      Load in Studio
                      <ArrowRight className="h-3.5 w-3.5 text-[#E5A93C]" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await removePreset(preset.presetId);
                        onNotify('Brand preset removed.');
                      }}
                      aria-label={`Delete preset ${preset.name}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2A2026] bg-[#191217] text-[#F87171] hover:bg-[#2A171C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
