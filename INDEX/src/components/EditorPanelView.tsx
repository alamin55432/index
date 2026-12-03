import React, { useState } from 'react';
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Download,
  Globe,
  Megaphone,
  Pencil,
  PlusCircle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  PopupConfig,
  Post,
  StoryCard,
  TvChannelItem,
  TvProgramItem,
  UsefulSiteItem,
  UserProfile,
} from '../types';
import {
  bnNum,
  formatTimeOfDayBD,
  getAutoAvatar,
  getTodayKeyBD,
  liveStory,
  PAGE_OPTIONS,
  safeUrl,
  timeAgo,
} from '../utils/bengali';
import {
  computeDayScheduleTimeline,
  extractEmbedSrcFromCode,
  fetchYouTubeMeta,
  formatTvDurationBn,
} from '../utils/media';

interface EditorPanelViewProps {
  users: UserProfile[];
  posts: Post[];
  stories: StoryCard[];
  newsUpdatedAt: number;
  otherUpdatedAt: number;
  popupConfig: PopupConfig | null;
  tvSchedulesByDate: Record<string, TvProgramItem[]>;
  tvStartByDate: Record<string, string>;
  tvChannels: TvChannelItem[];
  usefulSites: UsefulSiteItem[];
  isUserOnline: (u?: UserProfile) => boolean;
  onViewProfile: (phone: string) => void;
  onAdminDeleteUser: (phone: string) => void;
  onSaveTvSchedules: (byDate: Record<string, TvProgramItem[]>, startByDate: Record<string, string>) => Promise<void>;
  onSaveChannels: (channels: TvChannelItem[]) => Promise<void>;
  onSaveUsefulSites: (sites: UsefulSiteItem[]) => Promise<void>;
  onSavePopupConfig: (cfg: PopupConfig) => Promise<void>;
  onPreviewPopup: () => void;
  onBroadcastNotification: (target: string, text: string) => Promise<void>;
  onSaveStoryCard: (idx: number, card: StoryCard) => Promise<void>;
  onRefreshNews: () => Promise<void>;
  onRefreshQuranHadith: () => Promise<void>;
  onShowToast: (msg: string, err?: boolean) => void;
}

export const EditorPanelView: React.FC<EditorPanelViewProps> = ({
  users,
  posts,
  stories,
  newsUpdatedAt,
  otherUpdatedAt,
  popupConfig,
  tvSchedulesByDate,
  tvStartByDate,
  tvChannels,
  usefulSites,
  isUserOnline,
  onViewProfile,
  onAdminDeleteUser,
  onSaveTvSchedules,
  onSaveChannels,
  onSaveUsefulSites,
  onSavePopupConfig,
  onPreviewPopup,
  onBroadcastNotification,
  onSaveStoryCard,
  onRefreshNews,
  onRefreshQuranHadith,
  onShowToast,
}) => {
  const [selectedDate, setSelectedDate] = useState(getTodayKeyBD());
  const [startTimeInput, setStartTimeInput] = useState(tvStartByDate[getTodayKeyBD()] || '00:00');

  // Add / Edit TV program states
  const [editingVideoIdx, setEditingVideoIdx] = useState<number | null>(null);
  const [tvLink, setTvLink] = useState('');
  const [tvDesc, setTvDesc] = useState('');
  const [tvSubtitle, setTvSubtitle] = useState('');
  const [tvDurationMode, setTvDurationMode] = useState<'auto' | 'manual'>('auto');
  const [tvDurationMin, setTvDurationMin] = useState(15);
  const [tvDurationSec, setTvDurationSec] = useState(0);
  const [tvManualStart, setTvManualStart] = useState('');
  const [tvManualEnd, setTvManualEnd] = useState('');

  // Other Channels state
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [chName, setChName] = useState('');
  const [chLogo, setChLogo] = useState('');
  const [chUrl, setChUrl] = useState('');

  // Useful Sites state
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [siteDesc, setSiteDesc] = useState('');

  // Popup state
  const pop = popupConfig || { image: '', text: '', duration: 8, targetPage: 'all', active: false };
  const [popTarget, setPopTarget] = useState(pop.targetPage || 'all');
  const [popDuration, setPopDuration] = useState(pop.duration || 8);
  const [popImage, setPopImage] = useState(pop.image || '');
  const [popText, setPopText] = useState(pop.text || '');
  const [popActive, setPopActive] = useState(Boolean(pop.active));

  // Broadcast state
  const [broadcastTarget, setBroadcastTarget] = useState('ALL');
  const [broadcastText, setBroadcastText] = useState('');

  // Member search
  const [adminQuery, setAdminQuery] = useState('');

  // Story editor local drafts
  const [storyDrafts, setStoryDrafts] = useState(() =>
    stories.map((st, i) => {
      const ls = liveStory(st, stories);
      return {
        title: ls.title,
        text: ls.text,
        mode: st.mode === 'manual' ? 'manual' : 'auto',
        syncHours: st.syncHours || (i === 0 || i === 4 ? 1 : 6),
      };
    })
  );

  const dateVideos = tvSchedulesByDate[selectedDate] || [];
  const timeline = computeDayScheduleTimeline(
    selectedDate,
    dateVideos,
    tvStartByDate[selectedDate] || '00:00'
  );

  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    setStartTimeInput(tvStartByDate[newDate] || '00:00');
    setEditingVideoIdx(null);
  };

  const handleAutoDetectMeta = async (silent = false) => {
    if (!tvLink.trim()) return;
    if (!silent) onShowToast('YouTube থেকে Subtitle ও Duration খোঁজা হচ্ছে...');
    const meta = await fetchYouTubeMeta(tvLink);
    if (!meta) {
      if (!silent) onShowToast('সঠিক YouTube ভিডিও বা প্লেলিস্ট লিংক দিন।', true);
      return;
    }
    if (meta.title) setTvSubtitle(meta.title);
    if (tvDurationMode === 'auto' && meta.durationSec) {
      setTvDurationMin(Math.floor(meta.durationSec / 60));
      setTvDurationSec(meta.durationSec % 60);
    }
    if (!silent) onShowToast('ভিডিও তথ্য শনাক্ত হয়েছে!');
  };

  const resetVideoForm = () => {
    setEditingVideoIdx(null);
    setTvLink('');
    setTvDesc('');
    setTvSubtitle('');
    setTvDurationMode('auto');
    setTvDurationMin(15);
    setTvDurationSec(0);
    setTvManualStart('');
    setTvManualEnd('');
  };

  const startEditVideo = (idx: number) => {
    const item = dateVideos[idx];
    if (!item) return;
    setEditingVideoIdx(idx);
    setTvLink(item.link || '');
    setTvDesc(item.description || '');
    setTvSubtitle(item.subtitle || '');
    const total = item.durationSec || (item.duration || 15) * 60;
    setTvDurationMin(Math.floor(total / 60));
    setTvDurationSec(total % 60);
    setTvDurationMode('manual');
    setTvManualStart(item.manualStart || '');
    setTvManualEnd(item.manualEnd || '');
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawLink = tvLink.trim();
    const title = tvDesc.trim();
    if (!rawLink || !title) {
      onShowToast('ভিডিও লিংক এবং অনুষ্ঠানের Title আবশ্যক।', true);
      return;
    }

    let totalSec = tvDurationMin * 60 + tvDurationSec;
    let subtitle = tvSubtitle.trim();
    if (!subtitle || (tvDurationMode === 'auto' && editingVideoIdx === null)) {
      const meta = await fetchYouTubeMeta(rawLink);
      if (meta) {
        if (!subtitle && meta.title) subtitle = meta.title;
        if (tvDurationMode === 'auto' && meta.durationSec) totalSec = meta.durationSec;
      }
    }
    if (totalSec <= 0) totalSec = 15 * 60;

    const entry: TvProgramItem = {
      id: editingVideoIdx !== null && dateVideos[editingVideoIdx] ? dateVideos[editingVideoIdx].id : 'tv_' + Date.now(),
      dateKey: selectedDate,
      description: title,
      subtitle,
      duration: Math.max(1, Math.round(totalSec / 60)),
      durationSec: totalSec,
      link: extractEmbedSrcFromCode(rawLink),
      manualStart: tvManualStart.trim() || '',
      manualEnd: tvManualEnd.trim() || '',
    };

    const nextList = [...dateVideos];
    if (editingVideoIdx !== null && nextList[editingVideoIdx]) {
      nextList[editingVideoIdx] = entry;
    } else {
      nextList.push(entry);
    }

    await onSaveTvSchedules(
      { ...tvSchedulesByDate, [selectedDate]: nextList },
      tvStartByDate
    );
    resetVideoForm();
    onShowToast(editingVideoIdx !== null ? 'অনুষ্ঠান আপডেট হয়েছে!' : 'অনুষ্ঠান যোগ হয়েছে!');
  };

  const handleMoveVideo = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= dateVideos.length) return;
    const nextList = [...dateVideos];
    [nextList[idx], nextList[target]] = [nextList[target], nextList[idx]];
    await onSaveTvSchedules(
      { ...tvSchedulesByDate, [selectedDate]: nextList },
      tvStartByDate
    );
  };

  const handleDeleteVideo = async (idx: number) => {
    const nextList = dateVideos.filter((_, i) => i !== idx);
    await onSaveTvSchedules(
      { ...tvSchedulesByDate, [selectedDate]: nextList },
      tvStartByDate
    );
    if (editingVideoIdx === idx) resetVideoForm();
    onShowToast('অনুষ্ঠান মুছে ফেলা হয়েছে।');
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chName.trim() || !chUrl.trim()) return;
    let next: TvChannelItem[];
    if (editingChannelId) {
      next = tvChannels.map((c) =>
        c.id === editingChannelId
          ? { ...c, name: chName.trim(), logoUrl: chLogo.trim(), streamUrl: chUrl.trim() }
          : c
      );
    } else {
      next = [
        ...tvChannels,
        {
          id: 'ch_' + Date.now(),
          name: chName.trim(),
          logoUrl: chLogo.trim(),
          streamUrl: chUrl.trim(),
        },
      ];
    }
    await onSaveChannels(next);
    setEditingChannelId(null);
    setChName('');
    setChLogo('');
    setChUrl('');
    onShowToast(editingChannelId ? 'চ্যানেল আপডেট হয়েছে!' : 'চ্যানেল যুক্ত হয়েছে!');
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    let url = siteUrl.trim();
    if (!siteName.trim() || !url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    let next: UsefulSiteItem[];
    if (editingSiteId) {
      next = usefulSites.map((s) =>
        s.id === editingSiteId
          ? { ...s, name: siteName.trim(), url, description: siteDesc.trim() }
          : s
      );
    } else {
      next = [
        ...usefulSites,
        { id: 'site_' + Date.now(), name: siteName.trim(), url, description: siteDesc.trim() },
      ];
    }
    await onSaveUsefulSites(next);
    setEditingSiteId(null);
    setSiteName('');
    setSiteUrl('');
    setSiteDesc('');
    onShowToast(editingSiteId ? 'সাইট আপডেট হয়েছে!' : 'প্রয়োজনীয় সাইট যুক্ত হয়েছে!');
  };

  const reactCount = (p: Post) =>
    Object.values(p.reactions || {}).reduce((a, r) => a + r.length, 0);
  const q = adminQuery.trim().toLowerCase();
  const shownUsers = users.filter(
    (u) => !q || [u.name, u.phone, u.sscBatch, u.location].join(' ').toLowerCase().includes(q)
  );

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 flex-grow w-full space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-emerald-700" />
          <span>এডিটর ও অ্যাডমিন প্যানেল</span>
        </h2>
        <a
          href="/download-html"
          download="boithokkhana.html"
          className="inline-flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span>সম্পূর্ণ HTML ফাইল ডাউনলোড</span>
        </a>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="clean-card p-4 text-center">
          <div className="text-2xl font-bold text-neutral-900 tabular-nums">{bnNum(users.length)}</div>
          <div className="text-xs text-neutral-500">মোট সদস্য</div>
        </div>
        <div className="soft-green-box p-4 text-center">
          <div className="text-2xl font-bold text-emerald-800 tabular-nums">{bnNum(posts.length)}</div>
          <div className="text-xs text-emerald-700">মোট পোস্ট</div>
        </div>
        <div className="clean-card p-4 text-center">
          <div className="text-2xl font-bold text-neutral-900 tabular-nums">
            {bnNum(posts.reduce((a, p) => a + reactCount(p), 0))}
          </div>
          <div className="text-xs text-neutral-500">মোট প্রতিক্রিয়া</div>
        </div>
      </div>

      {/* ১. খোলা জানালা - টেলিভিশন ম্যানেজার */}
      <div className="clean-card p-5 space-y-4 border-emerald-200">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-emerald-600" />
            <span>খোলা জানালা — অনুষ্ঠানমালা ম্যানেজার</span>
          </h3>
          <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold tabular-nums">
            {selectedDate} · {bnNum(dateVideos.length)}টি
          </span>
        </div>

        <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200 flex items-end gap-3 flex-wrap">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">তারিখ নির্বাচন</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              প্রথম ভিডিও শুরুর সময় (বাংলাদেশ সময়)
            </label>
            <input
              type="time"
              value={startTimeInput}
              onChange={(e) => setStartTimeInput(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              await onSaveTvSchedules(tvSchedulesByDate, {
                ...tvStartByDate,
                [selectedDate]: startTimeInput,
              });
              onShowToast(`${selectedDate} তারিখের শুরুর সময় সেভ হয়েছে!`);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold"
          >
            সময় সেভ করুন
          </button>
        </div>

        {/* Add / Edit TV Program Form */}
        <form onSubmit={handleSaveVideo} className="space-y-3 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-800">
              {editingVideoIdx !== null ? `অনুষ্ঠান #${bnNum(editingVideoIdx + 1)} এডিট করুন` : 'নতুন অনুষ্ঠান যোগ করুন'}
            </span>
            {editingVideoIdx !== null && (
              <button
                type="button"
                onClick={resetVideoForm}
                className="text-xs text-rose-600 font-bold hover:underline"
              >
                এডিট বাতিল
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              YouTube Video / Playlist লিংক বা Embed Code
            </label>
            <div className="flex gap-2">
              <textarea
                rows={2}
                required
                value={tvLink}
                onChange={(e) => setTvLink(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... অথবা <iframe>"
                className="flex-grow px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleAutoDetectMeta(false)}
                className="bg-neutral-900 hover:bg-neutral-800 text-white px-3 py-2 rounded-xl text-xs font-bold flex-shrink-0"
              >
                Auto তথ্য আনুন
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                অনুষ্ঠানের Title (নিজে লিখুন)
              </label>
              <input
                type="text"
                required
                value={tvDesc}
                onChange={(e) => setTvDesc(e.target.value)}
                placeholder="অনুষ্ঠানের শিরোনাম"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">ভিডিওর Subtitle</label>
              <input
                type="text"
                value={tvSubtitle}
                onChange={(e) => setTvSubtitle(e.target.value)}
                placeholder="সাবটাইটেল (Auto / Manual)"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Duration মোড</label>
              <select
                value={tvDurationMode}
                onChange={(e) => setTvDurationMode(e.target.value as 'auto' | 'manual')}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              >
                <option value="auto">Auto</option>
                <option value="manual">Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Duration (মি. / সে.)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={tvDurationMin}
                  onChange={(e) => setTvDurationMin(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="মি."
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 text-sm bg-white tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={tvDurationSec}
                  onChange={(e) =>
                    setTvDurationSec(Math.max(0, Math.min(59, Number(e.target.value) || 0)))
                  }
                  placeholder="সে."
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 text-sm bg-white tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                ম্যানুয়াল Start Time (ঐচ্ছিক)
              </label>
              <input
                type="time"
                value={tvManualStart}
                onChange={(e) => setTvManualStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                ম্যানুয়াল End Time (ঐচ্ছিক)
              </label>
              <input
                type="time"
                value={tvManualEnd}
                onChange={(e) => setTvManualEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold"
          >
            {editingVideoIdx !== null ? 'আপডেট করুন' : 'সেভ করুন'}
          </button>
        </form>

        {/* Existing Videos with Reorder (Up/Down), Edit, Delete & Auto Start/End Time */}
        {timeline.length > 0 && (
          <div className="space-y-2 pt-1">
            {timeline.map((entry) => (
              <div
                key={entry.item.id || entry.idx}
                className="p-3 rounded-xl border border-neutral-200 bg-white flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    {bnNum(entry.idx + 1)}. {entry.item.description}{' '}
                    <span className="text-emerald-700 font-semibold">
                      ({formatTvDurationBn(entry.item)})
                    </span>
                  </p>
                  {entry.item.subtitle && (
                    <p className="text-[11px] text-emerald-800 truncate">
                      Subtitle: {entry.item.subtitle}
                    </p>
                  )}
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    শুরু: {formatTimeOfDayBD(entry.startMs)} · শেষ: {formatTimeOfDayBD(entry.endMs)}
                    {(entry.item.manualStart || entry.item.manualEnd) ? ' (ম্যানুয়াল সময়)' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    disabled={entry.idx === 0}
                    onClick={() => handleMoveVideo(entry.idx, -1)}
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 disabled:opacity-35"
                    title="উপরে নিন"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={entry.idx === timeline.length - 1}
                    onClick={() => handleMoveVideo(entry.idx, 1)}
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 disabled:opacity-35"
                    title="নিচে নিন"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditVideo(entry.idx)}
                    className="p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    title="এডিট করুন"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(entry.idx)}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="মুছুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ২. অন্যান্য টিভি চ্যানেল ম্যানেজার (Add / Edit / Remove) */}
      <div className="clean-card p-5 space-y-3 border-emerald-200">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <span>অন্যান্য টিভি চ্যানেল (সার্কেল লোগো)</span>
          </h3>
          <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold tabular-nums">
            {bnNum(tvChannels.length)}টি
          </span>
        </div>

        <form
          onSubmit={handleSaveChannel}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200"
        >
          <input
            type="text"
            required
            value={chName}
            onChange={(e) => setChName(e.target.value)}
            placeholder="চ্যানেলের নাম"
            className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="url"
            required
            value={chLogo}
            onChange={(e) => setChLogo(e.target.value)}
            placeholder="লোগো ছবির লিংক"
            className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={chUrl}
              onChange={(e) => setChUrl(e.target.value)}
              placeholder="YouTube / Stream লিংক"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex-shrink-0"
            >
              {editingChannelId ? 'আপডেট' : 'অ্যাড'}
            </button>
            {editingChannelId && (
              <button
                type="button"
                onClick={() => {
                  setEditingChannelId(null);
                  setChName('');
                  setChLogo('');
                  setChUrl('');
                }}
                className="bg-neutral-200 text-neutral-700 px-2.5 py-2 rounded-xl text-xs font-bold"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {tvChannels.length > 0 && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {tvChannels.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center gap-2 bg-white border border-neutral-200 px-3 py-1.5 rounded-full"
              >
                <img
                  src={safeUrl(ch.logoUrl) || getAutoAvatar()}
                  alt={ch.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-emerald-300"
                />
                <span className="text-xs font-bold text-neutral-900">{ch.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingChannelId(ch.id);
                    setChName(ch.name);
                    setChLogo(ch.logoUrl);
                    setChUrl(ch.streamUrl);
                  }}
                  className="text-emerald-700 hover:text-emerald-900 text-xs px-1"
                  title="এডিট"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveChannels(tvChannels.filter((c) => c.id !== ch.id));
                    onShowToast('চ্যানেল মুছে ফেলা হয়েছে।');
                  }}
                  className="text-rose-600 hover:text-rose-800 text-xs px-1"
                  title="মুছুন"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ৩. প্রয়োজনীয় সাইট ম্যানেজার (Add / Edit / Remove) */}
      <div className="clean-card p-5 space-y-3 border-emerald-200">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600" />
            <span>খোলা জানালা — প্রয়োজনীয় সাইট ম্যানেজার</span>
          </h3>
          <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold tabular-nums">
            {bnNum(usefulSites.length)}টি
          </span>
        </div>

        <form
          onSubmit={handleSaveSite}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200"
        >
          <input
            type="text"
            required
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="সাইটের নাম"
            className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="text"
            required
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="ওয়েবসাইট লিংক (https://...)"
            className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={siteDesc}
              onChange={(e) => setSiteDesc(e.target.value)}
              placeholder="বিবরণ (ঐচ্ছিক)"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex-shrink-0"
            >
              {editingSiteId ? 'আপডেট' : 'অ্যাড'}
            </button>
            {editingSiteId && (
              <button
                type="button"
                onClick={() => {
                  setEditingSiteId(null);
                  setSiteName('');
                  setSiteUrl('');
                  setSiteDesc('');
                }}
                className="bg-neutral-200 text-neutral-700 px-2.5 py-2 rounded-xl text-xs font-bold"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {usefulSites.length > 0 && (
          <div className="space-y-2 pt-1">
            {usefulSites.map((s) => (
              <div
                key={s.id}
                className="p-2.5 rounded-xl border border-neutral-200 bg-white flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-900 truncate">{s.name}</p>
                  <p className="text-[11px] text-neutral-500 truncate">
                    {s.url} {s.description ? `· ${s.description}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSiteId(s.id);
                      setSiteName(s.name);
                      setSiteUrl(s.url);
                      setSiteDesc(s.description || '');
                    }}
                    className="p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    title="এডিট"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveUsefulSites(usefulSites.filter((x) => x.id !== s.id));
                      onShowToast('সাইট মুছে ফেলা হয়েছে।');
                    }}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="মুছুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ৪. পেজ ভিত্তিক পপআপ সেটিংস */}
      <div className="clean-card p-5 space-y-3 border-emerald-200">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-emerald-600" />
            <span>পেজ ভিত্তিক পপআপ উইন্ডো</span>
          </h3>
          <span
            className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
              popActive ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-100 text-neutral-500'
            }`}
          >
            {popActive ? 'চালু আছে' : 'বন্ধ আছে'}
          </span>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (popActive && !popText.trim() && !popImage.trim()) {
              onShowToast('পপআপ চালু করতে ছবি অথবা বার্তা লিখুন!', true);
              return;
            }
            await onSavePopupConfig({
              title: '',
              targetPage: popTarget,
              image: popImage.trim(),
              text: popText.trim(),
              duration: Math.max(3, Math.min(60, Number(popDuration) || 8)),
              active: popActive,
              updatedAt: 'pop_' + Date.now(),
            });
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                কোন পেজে পপআপ দেখাবে?
              </label>
              <select
                value={popTarget}
                onChange={(e) => setPopTarget(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              >
                {PAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                কত সেকেন্ড পর বন্ধ হবে (৩–৬০ সেকেন্ড)
              </label>
              <input
                type="number"
                min={3}
                max={60}
                value={popDuration}
                onChange={(e) => setPopDuration(Number(e.target.value) || 8)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              ছবির লিংক (Image URL - ঐচ্ছিক)
            </label>
            <input
              type="url"
              value={popImage}
              onChange={(e) => setPopImage(e.target.value)}
              placeholder="https://example.com/banner.jpg"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              আপনার লেখা (পপআপে যা দেখাবে)
            </label>
            <textarea
              rows={3}
              value={popText}
              onChange={(e) => setPopText(e.target.value)}
              placeholder="পপআপে দেখানোর জন্য আপনার লেখা দিন..."
              className="w-full p-3 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-neutral-800">
              <input
                type="checkbox"
                checked={popActive}
                onChange={(e) => setPopActive(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded"
              />
              <span>পপআপ উইন্ডো চালু রাখুন</span>
            </label>
            <div className="flex gap-2">
              {popActive && (
                <button
                  type="button"
                  onClick={onPreviewPopup}
                  className="bg-neutral-100 hover:bg-neutral-200 text-neutral-800 px-3.5 py-2 rounded-xl text-xs font-bold"
                >
                  প্রিভিউ
                </button>
              )}
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold"
              >
                পপআপ সেভ করুন
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* ৫. বিজ্ঞপ্তি পাঠান */}
      <div className="clean-card p-5">
        <h3 className="font-bold text-neutral-900 text-sm mb-3 flex items-center gap-1.5">
          <Megaphone className="w-4 h-4 text-emerald-600" />
          <span>বিজ্ঞপ্তি পাঠান</span>
        </h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!broadcastText.trim()) return;
            await onBroadcastNotification(broadcastTarget, broadcastText.trim());
            setBroadcastText('');
          }}
          className="space-y-3"
        >
          <select
            value={broadcastTarget}
            onChange={(e) => setBroadcastTarget(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm bg-white"
          >
            <option value="ALL">সকল সদস্য</option>
            {users.map((u) => (
              <option key={u.uid} value={u.phone}>
                {u.name} ({u.phone})
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={broadcastText}
            onChange={(e) => setBroadcastText(e.target.value)}
            placeholder="বিজ্ঞপ্তির বার্তা লিখুন..."
            className="w-full p-3 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
          />
          <button
            type="submit"
            className="bg-neutral-900 hover:bg-neutral-800 text-white px-5 py-2 rounded-xl text-xs font-bold"
          >
            পাঠান
          </button>
        </form>
      </div>

      {/* ৬. Story Editor */}
      <div className="clean-card p-5 space-y-3">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Story Editor</span>
          </h3>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={onRefreshNews}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold"
            >
              সংবাদ রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={onRefreshQuranHadith}
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-3 py-1.5 rounded-xl text-xs font-bold"
            >
              কুরআন ও হাদিস রিফ্রেশ
            </button>
          </div>
        </div>
        <p className="text-xs text-neutral-500">
          সর্বশেষ সংবাদ Sync: {newsUpdatedAt ? timeAgo(newsUpdatedAt) : 'এখনো হয়নি'} · কুরআন ও হাদিস Sync:{' '}
          {otherUpdatedAt ? timeAgo(otherUpdatedAt) : 'এখনো হয়নি'}
        </p>

        {stories.map((st, i) => {
          const draft = storyDrafts[i] || {
            title: st.title,
            text: st.text,
            mode: st.mode || 'auto',
            syncHours: st.syncHours || 1,
          };
          const manual = draft.mode === 'manual';
          return (
            <div
              key={st.id}
              className={`rounded-xl border ${
                manual ? 'border-amber-300 bg-amber-50/50' : 'border-neutral-200 bg-neutral-50'
              } p-3.5 space-y-2.5`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-neutral-900">কার্ড {bnNum(i + 1)}</span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                    manual ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {manual ? 'ম্যানুয়াল' : 'অটো আপডেট'}
                </span>
              </div>
              <input
                maxLength={80}
                value={draft.title}
                onChange={(e) => {
                  const next = [...storyDrafts];
                  next[i] = { ...draft, title: e.target.value };
                  setStoryDrafts(next);
                }}
                placeholder="কার্ডের শিরোনাম"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              />
              <textarea
                rows={4}
                maxLength={2500}
                value={draft.text}
                onChange={(e) => {
                  const next = [...storyDrafts];
                  next[i] = { ...draft, text: e.target.value };
                  setStoryDrafts(next);
                }}
                placeholder="কার্ডের লেখা / বিবরণ"
                className="w-full p-3 rounded-xl border border-neutral-300 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={draft.mode}
                    onChange={(e) => {
                      const next = [...storyDrafts];
                      next[i] = { ...draft, mode: e.target.value };
                      setStoryDrafts(next);
                    }}
                    className="p-2 rounded-xl border border-neutral-300 text-xs bg-white font-semibold"
                  >
                    <option value="auto">অটো আপডেট</option>
                    <option value="manual">ম্যানুয়াল</option>
                  </select>
                  <label className="text-xs font-semibold text-neutral-700 flex items-center gap-1 bg-white px-2.5 py-1.5 rounded-xl border border-neutral-300">
                    <span>Sync (ঘণ্টা):</span>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="72"
                      value={draft.syncHours}
                      onChange={(e) => {
                        const next = [...storyDrafts];
                        next[i] = { ...draft, syncHours: Number(e.target.value) || 1 };
                        setStoryDrafts(next);
                      }}
                      className="w-16 font-bold text-emerald-800 focus:outline-none tabular-nums"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveStoryCard(i, {
                      id: st.id,
                      title: draft.title.trim(),
                      text: draft.text.trim(),
                      syncHours: Math.max(0.25, Number(draft.syncHours) || 1),
                      mode: draft.mode === 'manual' ? 'manual' : undefined,
                    })
                  }
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-xl text-xs font-bold"
                >
                  কার্ড সেভ করুন
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ৭. সদস্য তালিকা */}
      <div className="clean-card p-5 space-y-3">
        <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-1.5">
          <Users className="w-4 h-4 text-emerald-600" />
          <span>সদস্য তালিকা ({bnNum(shownUsers.length)})</span>
        </h3>
        <input
          type="search"
          value={adminQuery}
          onChange={(e) => setAdminQuery(e.target.value)}
          placeholder="নাম বা নম্বর দিয়ে খুঁজুন"
          className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
        />
        {shownUsers.map((u) => (
          <div
            key={u.uid}
            className="flex items-center justify-between gap-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100"
          >
            <button
              type="button"
              onClick={() => onViewProfile(u.phone)}
              className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
            >
              <div className="relative flex-shrink-0">
                <img
                  src={safeUrl(u.profilePhoto) || getAutoAvatar()}
                  alt={u.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover"
                />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
                    isUserOnline(u) ? 'bg-emerald-500' : 'bg-neutral-400'
                  } border-2 border-white`}
                />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-neutral-900 truncate">{u.name}</p>
                <p className="text-[11px] text-neutral-500 truncate">
                  {u.phone} · ব্যাচ {u.sscBatch}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onAdminDeleteUser(u.phone)}
              className="text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-200 flex-shrink-0"
            >
              ডিলিট
            </button>
          </div>
        ))}
      </div>
    </main>
  );
};
