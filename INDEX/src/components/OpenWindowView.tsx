import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Bookmark,
  ChevronDown,
  ExternalLink,
  Globe,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  OpenWindowTab,
  TvChannelItem,
  TvProgramItem,
  UsefulSiteItem,
  UserProfile,
} from '../types';
import {
  bnNum,
  formatCountdownBn,
  formatMediaSecBn,
  formatTimeOfDayBD,
  getAutoAvatar,
  getTodayKeyBD,
  MAX_BOOKMARKS,
  safeUrl,
} from '../utils/bengali';
import {
  bdKeyFromMs,
  computeDayScheduleTimeline,
  ensureYouTubeIframeAPI,
  formatTvDurationBn,
  formatTvDurationShortBn,
  parseMediaUrl,
  type TimelineEntry,
} from '../utils/media';

export interface ActiveTvContext {
  title: string;
  subtitle?: string;
  nextTitle?: string;
  nextSubtitle?: string;
  mediaUrl: string;
  startSec: number;
  programKey: string;
  onProgramEnded?: () => void;
}

export function resolveActiveScheduleState(
  tvSchedulesByDate: Record<string, TvProgramItem[]>,
  tvStartByDate: Record<string, string>,
  override: { idx: number; startedAt: number; until: number } | null,
  now = Date.now()
) {
  const TV_DAY_MS = 24 * 3600 * 1000;
  let activeKey: string | null = null;
  let timeline: TimelineEntry[] = [];
  let nextRun: { key: string; timeline: TimelineEntry[]; startMs: number } | null = null;

  for (const key of [bdKeyFromMs(now - TV_DAY_MS), bdKeyFromMs(now)]) {
    const list = tvSchedulesByDate[key];
    if (!Array.isArray(list) || !list.length) continue;
    const tl = computeDayScheduleTimeline(key, list, tvStartByDate[key] || '00:00');
    const firstStart = tl[0].startMs;
    if (now >= firstStart && now < firstStart + TV_DAY_MS) {
      activeKey = key;
      timeline = tl;
    } else if (firstStart > now && (!nextRun || firstStart < nextRun.startMs)) {
      nextRun = { key, timeline: tl, startMs: firstStart };
    }
  }

  if (!activeKey || !timeline.length) {
    if (nextRun) {
      return {
        mode: 'waiting' as const,
        key: nextRun.key,
        timeline: nextRun.timeline,
        startMs: nextRun.startMs,
        isPostScheduleLoop: false,
        playingIdx: -1,
        offsetMs: 0,
      };
    }
    return {
      mode: 'none' as const,
      key: '',
      timeline: [] as TimelineEntry[],
      startMs: 0,
      isPostScheduleLoop: false,
      playingIdx: -1,
      offsetMs: 0,
    };
  }

  const allEndMs = Math.max(...timeline.map((t) => t.endMs));
  const isPostScheduleLoop = now >= allEndMs;

  let playingIdx = -1;
  let offsetMs = 0;

  if (override && now < override.until && timeline[override.idx]) {
    const entry = timeline[override.idx];
    if (isPostScheduleLoop || now >= entry.startMs) {
      playingIdx = override.idx;
      offsetMs = Math.max(0, now - override.startedAt);
    }
  }

  if (playingIdx === -1) {
    if (!isPostScheduleLoop) {
      const currentEntry = timeline.find((t) => now >= t.startMs && now < t.endMs);
      if (currentEntry) {
        playingIdx = currentEntry.idx;
        offsetMs = Math.max(0, now - currentEntry.startMs);
      } else {
        const upcoming = timeline.find((t) => t.startMs > now);
        if (upcoming) {
          return {
            mode: 'waiting' as const,
            key: activeKey,
            timeline,
            startMs: upcoming.startMs,
            isPostScheduleLoop: false,
            playingIdx: -1,
            offsetMs: 0,
          };
        }
      }
    } else {
      const totalDur = timeline.reduce((a, t) => a + t.durMs, 0);
      let off = (now - allEndMs) % Math.max(1000, totalDur);
      for (let i = 0; i < timeline.length; i++) {
        if (off < timeline[i].durMs) {
          playingIdx = i;
          offsetMs = off;
          break;
        }
        off -= timeline[i].durMs;
      }
      if (playingIdx === -1) {
        playingIdx = 0;
        offsetMs = 0;
      }
    }
  }

  return {
    mode: 'playing' as const,
    key: activeKey,
    timeline,
    startMs: timeline[0].startMs,
    allEndMs,
    isPostScheduleLoop,
    playingIdx,
    offsetMs,
  };
}

interface CustomCleanVideoPlayerProps {
  mediaUrl: string;
  programKey: string;
  startSec: number;
  title: string;
  subtitle?: string;
  nextTitle?: string;
  nextSubtitle?: string;
  isMiniActive: boolean;
  onToggleMini: () => void;
  onEnded?: () => void;
}

export const CustomCleanVideoPlayer: React.FC<CustomCleanVideoPlayerProps> = ({
  mediaUrl,
  programKey,
  startSec,
  title,
  subtitle,
  nextTitle,
  nextSubtitle,
  isMiniActive,
  onToggleMini,
  onEnded,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(startSec || 0);
  const [duration, setDuration] = useState(0);
  const [isBigWindow, setIsBigWindow] = useState(false);
  const [upNextRemaining, setUpNextRemaining] = useState<number | null>(null);

  const parsed = useMemo(() => parseMediaUrl(mediaUrl), [mediaUrl]);

  useEffect(() => {
    if (!parsed || (parsed.type !== 'youtube' && parsed.type !== 'youtube_playlist')) return;
    let mounted = true;
    let pollTimer: number | null = null;

    ensureYouTubeIframeAPI().then(() => {
      if (!mounted || !hostRef.current || !window.YT?.Player) return;
      hostRef.current.innerHTML = '';
      const target = document.createElement('div');
      hostRef.current.appendChild(target);

      const opts: any = {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          fs: 0,
          disablekb: 1,
          playsinline: 1,
          start: Math.max(0, Math.floor(startSec)),
        },
        events: {
          onReady: (e: any) => {
            if (!mounted) return;
            const dur = e.target?.getDuration ? e.target.getDuration() : 0;
            if (dur > 0) setDuration(dur);
            if (startSec > 2 && e.target?.seekTo) {
              try {
                e.target.seekTo(Math.floor(startSec), true);
              } catch {
                // ignore
              }
            }
            try {
              e.target.playVideo();
            } catch {
              // ignore
            }
          },
          onStateChange: (e: any) => {
            if (!mounted) return;
            const st = e.data;
            if (st === window.YT.PlayerState.PLAYING) {
              setPlaying(true);
              const dur = e.target?.getDuration ? e.target.getDuration() : 0;
              if (dur > 0) setDuration(dur);
            } else if (st === window.YT.PlayerState.PAUSED) {
              setPlaying(false);
            } else if (st === window.YT.PlayerState.ENDED) {
              setUpNextRemaining(null);
              if (onEnded) onEnded();
            }
          },
        },
      };

      if (parsed.type === 'youtube_playlist' && parsed.playlistId) {
        opts.playerVars.listType = 'playlist';
        opts.playerVars.list = parsed.playlistId;
      } else if (parsed.id) {
        opts.videoId = parsed.id;
        if (parsed.playlistId) {
          opts.playerVars.listType = 'playlist';
          opts.playerVars.list = parsed.playlistId;
        }
      }

      playerRef.current = new window.YT.Player(target, opts);

      pollTimer = window.setInterval(() => {
        const p = playerRef.current;
        if (!p || typeof p.getCurrentTime !== 'function') return;
        const cur = Number(p.getCurrentTime() || 0);
        const dur = Number(p.getDuration ? p.getDuration() : 0);
        setCurrentTime(cur);
        if (dur > 0) {
          setDuration(dur);
          const rem = dur - cur;
          if (rem > 0 && rem <= 3.3 && nextTitle) {
            setUpNextRemaining(Math.max(1, Math.ceil(rem)));
          } else {
            setUpNextRemaining(null);
          }
        }
      }, 300);
    });

    return () => {
      mounted = false;
      if (pollTimer) clearInterval(pollTimer);
      try {
        if (playerRef.current?.destroy) playerRef.current.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [programKey, mediaUrl]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (playing) {
      p.pauseVideo?.();
      setPlaying(false);
    } else {
      p.playVideo?.();
      setPlaying(true);
    }
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    if (muted) {
      p.unMute?.();
      setMuted(false);
    } else {
      p.mute?.();
      setMuted(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    playerRef.current?.seekTo?.(val, true);
  };

  const toggleBigWindow = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!isBigWindow) {
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
      setIsBigWindow(true);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsBigWindow(false);
    }
  };

  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setIsBigWindow(false);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (!parsed || (parsed.type !== 'youtube' && parsed.type !== 'youtube_playlist')) {
    return (
      <div className="aspect-video w-full rounded-2xl bg-neutral-900 text-white flex flex-col items-center justify-center text-center p-4 gap-3">
        <p className="text-xs">এই চ্যানেলের সরাসরি স্ট্রিম লিংক নিচে দেওয়া হলো:</p>
        <a
          href={safeUrl(mediaUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>চ্যানেল ওপেন করুন</span>
        </a>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`rounded-2xl overflow-hidden border border-neutral-800 bg-black shadow-sm ${
        isBigWindow ? 'fixed inset-0 z-[95] rounded-none flex flex-col justify-center' : ''
      }`}
    >
      {/* Video Frame with zero YouTube branding / overlay */}
      <div className={`relative w-full bg-black overflow-hidden ${isBigWindow ? 'flex-grow' : 'aspect-video'}`}>
        <div
          ref={hostRef}
          className="w-full h-full pointer-events-none select-none scale-[1.01]"
        />

        {/* Transparent shield blocks YouTube top-title/watch-on-youtube clicks; clicking toggles play/pause */}
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'বিরতি' : 'চালান'}
          className="absolute inset-0 w-full h-full bg-transparent cursor-pointer focus:outline-none z-10"
        />

        {/* Subtle paused overlay without any YouTube text */}
        {!playing && !upNextRemaining && (
          <div className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none z-20">
            <div className="w-14 h-14 rounded-full bg-emerald-600/95 text-white flex items-center justify-center shadow-lg">
              <Play className="w-6 h-6 ml-0.5" />
            </div>
          </div>
        )}

        {/* 3-second Up Next Title & Subtitle overlay before next video */}
        {upNextRemaining !== null && nextTitle && (
          <div className="absolute inset-0 bg-neutral-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-center p-5 z-30 pointer-events-none">
            <span className="text-[11px] font-bold bg-emerald-600 text-white px-3 py-1 rounded-full mb-2.5 tabular-nums">
              পরবর্তী অনুষ্ঠান আসছে ({bnNum(upNextRemaining)} সেকেন্ড)
            </span>
            <h4 className="text-base sm:text-xl font-bold text-white max-w-md leading-snug">
              {nextTitle}
            </h4>
            {nextSubtitle && (
              <p className="text-xs sm:text-sm text-emerald-200 mt-1.5 max-w-md">{nextSubtitle}</p>
            )}
          </div>
        )}
      </div>

      {/* Custom Player Controls Bar below video */}
      <div className="bg-neutral-900 text-white px-3.5 py-2.5 flex items-center gap-2.5 sm:gap-3 border-t border-neutral-800">
        {/* Pause/Play */}
        <button
          type="button"
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 transition"
          title={playing ? 'বিরতি (Pause)' : 'চালান (Play)'}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        {/* Scrubber + Time */}
        <div className="flex-grow flex items-center gap-2 min-w-0">
          <span className="text-[11px] text-neutral-300 tabular-nums flex-shrink-0">
            {formatMediaSecBn(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration || 100))}
            value={Math.min(Math.floor(currentTime), Math.floor(duration || 100))}
            onChange={handleSeek}
            aria-label="ভিডিও স্ক্রাবার"
            className="w-full h-1.5 accent-emerald-500 cursor-pointer bg-neutral-700 rounded-lg"
          />
          <span className="text-[11px] text-neutral-400 tabular-nums flex-shrink-0">
            {formatMediaSecBn(duration)}
          </span>
        </div>

        {/* Sound */}
        <button
          type="button"
          onClick={toggleMute}
          className="w-8 h-8 rounded-lg hover:bg-neutral-800 text-neutral-200 flex items-center justify-center flex-shrink-0 transition"
          title={muted ? 'শব্দ চালু করুন' : 'নিঃশব্দ করুন'}
          aria-label="Sound"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {/* Big Window */}
        <button
          type="button"
          onClick={toggleBigWindow}
          className="w-8 h-8 rounded-lg hover:bg-neutral-800 text-neutral-200 flex items-center justify-center flex-shrink-0 transition"
          title={isBigWindow ? 'স্বাভাবিক উইন্ডো' : 'বড় উইন্ডো'}
          aria-label="Big Window"
        >
          {isBigWindow ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Pop-up Window */}
        <button
          type="button"
          onClick={() => {
            if (isBigWindow) toggleBigWindow();
            onToggleMini();
          }}
          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition ${
            isMiniActive
              ? 'bg-emerald-600 text-white'
              : 'hover:bg-neutral-800 text-neutral-200'
          }`}
          title="পপ-আপ উইন্ডো"
          aria-label="Pop-up Window"
        >
          <PictureInPicture2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface OpenWindowViewProps {
  currentUser: UserProfile;
  tvSchedulesByDate: Record<string, TvProgramItem[]>;
  tvStartByDate: Record<string, string>;
  tvChannels: TvChannelItem[];
  usefulSites: UsefulSiteItem[];
  activeChannelId: string | null;
  tvMini: boolean;
  onSelectChannel: (channelId: string | null) => void;
  onToggleMini: () => void;
  onOpenLink: (url: string) => void;
  onSaveBookmarks: (bookmarks: BookmarkItem[]) => Promise<void>;
  onShowToast: (msg: string, err?: boolean) => void;
}

export const OpenWindowView: React.FC<OpenWindowViewProps> = ({
  currentUser,
  tvSchedulesByDate,
  tvStartByDate,
  tvChannels,
  usefulSites,
  activeChannelId,
  tvMini,
  onSelectChannel,
  onToggleMini,
  onOpenLink,
  onSaveBookmarks,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<OpenWindowTab>('television');
  const [submenuOpen, setSubmenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tvOverride, setTvOverride] = useState<{ idx: number; startedAt: number; until: number } | null>(null);

  // Bookmark form
  const [bmName, setBmName] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [savingBm, setSavingBm] = useState(false);

  const submenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (submenuRef.current && !submenuRef.current.contains(e.target as Node)) {
        setSubmenuOpen(false);
      }
    };
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, []);

  const scheduleState = useMemo(
    () => resolveActiveScheduleState(tvSchedulesByDate, tvStartByDate, tvOverride, nowMs),
    [tvSchedulesByDate, tvStartByDate, tvOverride, nowMs]
  );

  const extraChannels = tvChannels.filter((ch) => (ch.name || '').trim() !== 'বৈঠকখানা');
  const totalChannelsCount = 1 + extraChannels.length;
  const selChannel = activeChannelId
    ? tvChannels.find((c) => c.id === activeChannelId) || null
    : null;

  const userBookmarks = (currentUser.bookmarks || []).slice(0, MAX_BOOKMARKS);

  const handlePlayProgram = (entry: TimelineEntry) => {
    const canPlay = scheduleState.isPostScheduleLoop || nowMs >= entry.startMs;
    if (!canPlay) {
      onShowToast(
        `নির্দিষ্ট সময়ের আগে এই অনুষ্ঠান দেখা যাবে না (শুরু: ${formatTimeOfDayBD(entry.startMs)})`,
        true
      );
      return;
    }
    setTvOverride({
      idx: entry.idx,
      startedAt: nowMs,
      until: nowMs + entry.durMs,
    });
  };

  const handleAdvanceNext = () => {
    if (scheduleState.mode !== 'playing' || !scheduleState.timeline.length) return;
    const nextIdx = (scheduleState.playingIdx + 1) % scheduleState.timeline.length;
    const nextEntry = scheduleState.timeline[nextIdx];
    if (scheduleState.isPostScheduleLoop || nowMs >= nextEntry.startMs) {
      setTvOverride({
        idx: nextIdx,
        startedAt: nowMs,
        until: nowMs + nextEntry.durMs,
      });
    } else {
      setTvOverride(null);
    }
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userBookmarks.length >= MAX_BOOKMARKS) {
      onShowToast('সর্বোচ্চ ৫টি বুকমার্ক যোগ করা যাবে! আগের একটি বাদ দিন।', true);
      return;
    }
    const name = bmName.trim();
    let url = bmUrl.trim();
    if (!name || !url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    if (!safeUrl(url)) {
      onShowToast('সঠিক ওয়েবসাইট লিংক দিন!', true);
      return;
    }
    setSavingBm(true);
    try {
      const next: BookmarkItem[] = [
        ...userBookmarks,
        { id: 'bm_' + Date.now(), name, url, createdAt: Date.now() },
      ];
      await onSaveBookmarks(next);
      setBmName('');
      setBmUrl('');
      onShowToast('বুকমার্ক সংরক্ষণ হয়েছে!');
    } finally {
      setSavingBm(false);
    }
  };

  const handleRemoveBookmark = async (id: string) => {
    const next = userBookmarks.filter((b) => b.id !== id);
    await onSaveBookmarks(next);
    onShowToast('বুকমার্ক মুছে ফেলা হয়েছে।');
  };

  const tabLabel: Record<OpenWindowTab, string> = {
    television: 'টেলিভিশন',
    sites: 'প্রয়োজনীয় সাইট',
    bookmarks: 'বুকমার্ক',
  };

  const currentPlayingEntry =
    scheduleState.mode === 'playing' && scheduleState.playingIdx >= 0
      ? scheduleState.timeline[scheduleState.playingIdx]
      : null;
  const nextPlayingEntry =
    currentPlayingEntry && scheduleState.timeline.length > 1
      ? scheduleState.timeline[(currentPlayingEntry.idx + 1) % scheduleState.timeline.length]
      : null;

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 flex-grow w-full space-y-5">
      {/* Top Bar: অন্যান্য টিভি চ্যানেল + ডানে সাবমেনু (টেলিভিশন / প্রয়োজনীয় সাইট / বুকমার্ক) */}
      <div className="soft-green-box p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-bold text-emerald-950">খোলা জানালা</h2>
            <span className="text-[11px] text-emerald-800 font-semibold">
              · {bnNum(totalChannelsCount)}টি চ্যানেল
            </span>
          </div>

          {/* Submenu on the right of অন্যান্য টিভি চ্যানেল */}
          <div className="relative" ref={submenuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSubmenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs transition"
            >
              <span>{tabLabel[activeTab]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
            </button>

            {submenuOpen && (
              <div className="absolute right-0 mt-1.5 w-44 bg-white border border-neutral-200 rounded-xl shadow-xl z-40 py-1 overflow-hidden text-xs">
                {(
                  [
                    { key: 'television', label: 'টেলিভিশন', icon: <Tv className="w-3.5 h-3.5" /> },
                    { key: 'sites', label: 'প্রয়োজনীয় সাইট', icon: <Globe className="w-3.5 h-3.5" /> },
                    { key: 'bookmarks', label: 'বুকমার্ক', icon: <Bookmark className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.key);
                      setSubmenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 flex items-center gap-2 font-semibold transition ${
                      activeTab === t.key
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Channel circles row (visible when on Television or quick switch) */}
        {activeTab === 'television' && (
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar py-1">
            <button
              type="button"
              onClick={() => onSelectChannel(null)}
              className="flex flex-col items-center gap-1.5 flex-shrink-0 max-w-[76px] group focus:outline-none"
            >
              <div
                className={`w-16 h-16 rounded-full border-2 ${
                  selChannel
                    ? 'border-emerald-300 bg-emerald-500'
                    : 'border-emerald-700 bg-emerald-600 ring-2 ring-emerald-300'
                } text-white overflow-hidden shadow-xs group-hover:scale-105 transition flex items-center justify-center font-bold text-xl`}
              >
                বৈ
              </div>
              <span className="text-[11px] font-bold text-emerald-950 truncate w-full text-center">
                বৈঠকখানা
              </span>
            </button>

            {extraChannels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChannel(ch.id)}
                className="flex flex-col items-center gap-1.5 flex-shrink-0 max-w-[76px] group focus:outline-none"
              >
                <div
                  className={`w-16 h-16 rounded-full border-2 ${
                    selChannel?.id === ch.id
                      ? 'border-emerald-700 ring-2 ring-emerald-300'
                      : 'border-emerald-500'
                  } bg-white overflow-hidden shadow-xs group-hover:scale-105 transition flex items-center justify-center`}
                >
                  <img
                    src={safeUrl(ch.logoUrl) || getAutoAvatar()}
                    alt={ch.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-[11px] font-bold text-neutral-900 truncate w-full text-center">
                  {ch.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: টেলিভিশন */}
      {activeTab === 'television' && (
        <>
          <div className="clean-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                <AppWindow className="w-5 h-5 text-emerald-600" />
                <span>{selChannel ? selChannel.name : 'বৈঠকখানা'}</span>
              </h3>
              <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                {selChannel ? 'সরাসরি চ্যানেল' : getTodayKeyBD()}
              </span>
            </div>

            {selChannel ? (
              <CustomCleanVideoPlayer
                mediaUrl={selChannel.streamUrl}
                programKey={`ch_${selChannel.id}_${selChannel.streamUrl}`}
                startSec={0}
                title={selChannel.name}
                isMiniActive={tvMini}
                onToggleMini={onToggleMini}
              />
            ) : currentPlayingEntry ? (
              <div className="space-y-3">
                <CustomCleanVideoPlayer
                  mediaUrl={currentPlayingEntry.item.link}
                  programKey={`prog_${scheduleState.key}_${currentPlayingEntry.idx}_${currentPlayingEntry.item.id}`}
                  startSec={Math.floor(scheduleState.offsetMs / 1000)}
                  title={currentPlayingEntry.item.description || 'বৈঠকখানা অনুষ্ঠান'}
                  subtitle={currentPlayingEntry.item.subtitle}
                  nextTitle={nextPlayingEntry?.item.description || nextPlayingEntry?.item.subtitle}
                  nextSubtitle={nextPlayingEntry?.item.subtitle}
                  isMiniActive={tvMini}
                  onToggleMini={onToggleMini}
                  onEnded={handleAdvanceNext}
                />
                <div className="soft-green-box p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-neutral-900 leading-snug">
                      {currentPlayingEntry.item.description || 'বৈঠকখানা অনুষ্ঠান'}
                    </p>
                    {currentPlayingEntry.item.subtitle && (
                      <p className="text-xs font-semibold text-emerald-800 leading-snug">
                        {currentPlayingEntry.item.subtitle}
                      </p>
                    )}
                    <p className="text-[11px] text-neutral-600 tabular-nums">
                      শুরু: {formatTimeOfDayBD(currentPlayingEntry.startMs)} · শেষ:{' '}
                      {formatTimeOfDayBD(currentPlayingEntry.endMs)}
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-white text-emerald-900 border border-emerald-200 px-3 py-1 rounded-full flex-shrink-0 tabular-nums">
                    {formatTvDurationBn(currentPlayingEntry.item)}
                  </span>
                </div>
              </div>
            ) : scheduleState.mode === 'waiting' ? (
              <div className="aspect-video w-full rounded-2xl bg-neutral-900 text-white flex flex-col items-center justify-center text-center p-4 gap-2">
                <Tv className="w-8 h-8 text-emerald-400" />
                <p className="text-xs">অনুষ্ঠান শুরু হতে বাকি</p>
                <p className="text-2xl font-bold tabular-nums">
                  {formatCountdownBn(scheduleState.startMs - nowMs)}
                </p>
              </div>
            ) : (
              <div className="py-10 text-center text-neutral-500 text-sm">
                এখন কোনো অনুষ্ঠান চালু নেই।
              </div>
            )}
          </div>

          {/* Program Schedule List with auto Start Time & End Time and Lock Rule */}
          {!selChannel && scheduleState.timeline.length > 0 && (
            <div className="clean-card p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-xs font-bold text-neutral-800">
                  অনুষ্ঠানমালা ({bnNum(scheduleState.timeline.length)})
                </h3>
                {scheduleState.isPostScheduleLoop && (
                  <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    সময়সূচি সম্পন্ন — সব অনুষ্ঠান উন্মুক্ত ও চলমান
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {scheduleState.timeline.map((entry) => {
                  const isPlaying =
                    scheduleState.mode === 'playing' && entry.idx === scheduleState.playingIdx;
                  const unlocked = scheduleState.isPostScheduleLoop || nowMs >= entry.startMs;
                  const titleLabel =
                    entry.item.description || entry.item.subtitle || 'অনুষ্ঠান';

                  return (
                    <button
                      key={entry.item.id || entry.idx}
                      type="button"
                      onClick={() => handlePlayProgram(entry)}
                      className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                        isPlaying
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold'
                          : unlocked
                          ? 'bg-white border-neutral-200 hover:border-emerald-400 text-neutral-800'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-500 opacity-85'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-bold truncate flex items-center gap-1.5">
                          {!unlocked && <Lock className="w-3 h-3 text-neutral-400 flex-shrink-0" />}
                          <span>
                            {bnNum(entry.idx + 1)}. {titleLabel}
                          </span>
                        </p>
                        <p className="text-[11px] text-neutral-500 font-medium tabular-nums">
                          শুরু: {formatTimeOfDayBD(entry.startMs)} · শেষ:{' '}
                          {formatTimeOfDayBD(entry.endMs)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold flex-shrink-0 tabular-nums px-2 py-0.5 rounded-full ${
                          isPlaying
                            ? 'bg-emerald-600 text-white'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {formatTvDurationShortBn(entry.item)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: প্রয়োজনীয় সাইট */}
      {activeTab === 'sites' && (
        <div className="clean-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-neutral-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600" />
              <span>প্রয়োজনীয় সাইট</span>
            </h3>
            <span className="text-xs font-semibold text-neutral-500 tabular-nums">
              {bnNum(usefulSites.length)}টি সাইট
            </span>
          </div>

          {usefulSites.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              এখনো কোনো প্রয়োজনীয় সাইট যোগ করা হয়নি। অ্যাডমিন এডিটর প্যানেল থেকে সাইট যোগ করতে পারবেন।
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {usefulSites.map((site) => {
                const firstChar = Array.from(site.name.trim())[0] || 'স';
                return (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => onOpenLink(site.url)}
                    className="p-3.5 rounded-xl border border-neutral-200 hover:border-emerald-400 bg-neutral-50/70 hover:bg-emerald-50/40 text-left flex items-center gap-3 transition"
                  >
                    <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold text-sm flex items-center justify-center flex-shrink-0">
                      {firstChar}
                    </div>
                    <div className="min-w-0 flex-grow">
                      <p className="text-sm font-bold text-neutral-900 truncate">{site.name}</p>
                      {site.description ? (
                        <p className="text-[11px] text-neutral-600 truncate">{site.description}</p>
                      ) : (
                        <p className="text-[11px] text-emerald-700 truncate">{site.url}</p>
                      )}
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: বুকমার্ক (Profile-owner private, max 5, first-letter avatar) */}
      {activeTab === 'bookmarks' && (
        <div className="clean-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-base font-bold text-neutral-900 flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-emerald-600" />
                <span>আমার বুকমার্ক ({bnNum(userBookmarks.length)}/৫)</span>
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                আপনার সংরক্ষিত ব্যক্তিগত লিংকসমূহ — কেবল আপনিই দেখতে পাবেন
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddBookmark}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200"
          >
            <input
              type="text"
              required
              maxLength={40}
              value={bmName}
              onChange={(e) => setBmName(e.target.value)}
              placeholder="সাইটের নাম (যেমন: প্রথম আলো)"
              disabled={userBookmarks.length >= MAX_BOOKMARKS}
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none disabled:opacity-50"
            />
            <input
              type="text"
              required
              value={bmUrl}
              onChange={(e) => setBmUrl(e.target.value)}
              placeholder="ওয়েবসাইট লিংক (https://...)"
              disabled={userBookmarks.length >= MAX_BOOKMARKS}
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={savingBm || userBookmarks.length >= MAX_BOOKMARKS}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{userBookmarks.length >= MAX_BOOKMARKS ? 'সর্বোচ্চ ৫টি পূর্ণ' : 'বুকমার্ক যোগ'}</span>
            </button>
          </form>

          {userBookmarks.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              কোনো বুকমার্ক নেই। সর্বোচ্চ ৫টি পছন্দের সাইট এখানে যোগ করুন।
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {userBookmarks.map((bm) => {
                const firstChar = Array.from(bm.name.trim())[0] || 'ব';
                return (
                  <div
                    key={bm.id}
                    className="p-3 rounded-xl border border-neutral-200 bg-white flex items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenLink(bm.url)}
                      className="flex items-center gap-3 min-w-0 flex-grow text-left"
                    >
                      <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold text-base flex items-center justify-center flex-shrink-0">
                        {firstChar}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-neutral-900 truncate hover:text-emerald-800">
                          {bm.name}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">{bm.url}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(bm.id)}
                      className="text-rose-600 hover:bg-rose-50 p-2 rounded-lg flex-shrink-0"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </main>
  );
};

interface FloatingMiniPlayerProps {
  visible: boolean;
  title: string;
  mediaUrl: string;
  programKey: string;
  startSec: number;
  onExpand: () => void;
  onClose: () => void;
}

export const FloatingMiniPlayer: React.FC<FloatingMiniPlayerProps> = ({
  visible,
  title,
  mediaUrl,
  programKey,
  startSec,
  onExpand,
  onClose,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const parsed = useMemo(() => parseMediaUrl(mediaUrl), [mediaUrl]);

  useEffect(() => {
    if (!visible || !parsed || (parsed.type !== 'youtube' && parsed.type !== 'youtube_playlist')) {
      return;
    }
    let mounted = true;
    ensureYouTubeIframeAPI().then(() => {
      if (!mounted || !hostRef.current || !window.YT?.Player) return;
      hostRef.current.innerHTML = '';
      const target = document.createElement('div');
      hostRef.current.appendChild(target);
      const opts: any = {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          fs: 0,
          playsinline: 1,
          start: Math.max(0, Math.floor(startSec)),
        },
      };
      if (parsed.type === 'youtube_playlist' && parsed.playlistId) {
        opts.playerVars.listType = 'playlist';
        opts.playerVars.list = parsed.playlistId;
      } else if (parsed.id) {
        opts.videoId = parsed.id;
      }
      playerRef.current = new window.YT.Player(target, opts);
    });
    return () => {
      mounted = false;
      try {
        if (playerRef.current?.destroy) playerRef.current.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [visible, programKey, mediaUrl]);

  if (!visible || !parsed || (parsed.type !== 'youtube' && parsed.type !== 'youtube_playlist')) {
    return null;
  }

  const w = Math.min(260, Math.round(window.innerWidth * 0.62));
  const h = Math.round((w * 9) / 16) + 28;
  const left = pos ? Math.max(0, Math.min(window.innerWidth - w, pos.left)) : 12;
  const top = pos ? Math.max(0, Math.min(window.innerHeight - h, pos.top)) : window.innerHeight - h - 16;

  return (
    <div
      style={{ position: 'fixed', left, top, width: w, height: h, zIndex: 60 }}
      className="rounded-2xl overflow-hidden bg-black shadow-2xl border border-emerald-800"
    >
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = { dx: e.clientX - left, dy: e.clientY - top };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({ left: e.clientX - dragRef.current.dx, top: e.clientY - dragRef.current.dy });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        className="h-7 px-2 bg-emerald-900 text-white flex items-center justify-between gap-2 text-[11px] font-bold cursor-move touch-none select-none"
      >
        <span className="truncate">{title}</span>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" onClick={onExpand} title="বড় করুন" className="hover:text-emerald-300">
            <Maximize2 className="w-3 h-3" />
          </button>
          <button type="button" onClick={onClose} title="বন্ধ করুন" className="hover:text-rose-300">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div ref={hostRef} className="w-full" style={{ height: h - 28 }} />
    </div>
  );
};
