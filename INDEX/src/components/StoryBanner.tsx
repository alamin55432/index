import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Feather, Landmark, Newspaper, Sparkles, X } from 'lucide-react';
import type { StoryCard } from '../types';
import { bnNum, getStandardTimeBD, isHttpLink, liveStory, safeUrl, timeAgo } from '../utils/bengali';

interface StoryBannerProps {
  stories: StoryCard[];
  newsUpdatedAt: number;
  onOpenLink: (url: string) => void;
}

export const StoryBanner: React.FC<StoryBannerProps> = ({
  stories,
  newsUpdatedAt,
  onOpenLink,
}) => {
  const [storyIndex, setStoryIndex] = useState(0);
  const [clockText, setClockText] = useState(() => getStandardTimeBD());
  const [popupStory, setPopupStory] = useState<StoryCard | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setClockText(getStandardTimeBD());
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentStory = liveStory(stories[storyIndex % stories.length], stories);

  const renderIcon = (id: string) => {
    switch (id) {
      case 'st1':
        return <Landmark className="w-5 h-5" />;
      case 'st2':
        return <BookOpen className="w-5 h-5" />;
      case 'st3':
        return <Sparkles className="w-5 h-5" />;
      case 'st4':
        return <Feather className="w-5 h-5" />;
      default:
        return <Newspaper className="w-5 h-5" />;
    }
  };

  const renderStoryBody = (st: StoryCard, inModal: boolean) => {
    if (st.id === 'st5' && st.mode !== 'manual' && Array.isArray(st.news) && st.news.length > 0) {
      const list = inModal ? st.news.slice(0, 7) : st.news.slice(0, 3);
      return (
        <>
          <ul className="mt-2 space-y-2 list-disc list-inside text-xs sm:text-sm text-neutral-800">
            {list.map((n, i) => {
              const u = isHttpLink(n.u) ? safeUrl(n.u) : '';
              return (
                <li key={i} className="leading-snug break-words">
                  {u ? (
                    <button
                      type="button"
                      onClick={() => onOpenLink(u)}
                      className="font-semibold text-neutral-900 hover:text-emerald-800 hover:underline text-left inline"
                    >
                      {n.t}
                    </button>
                  ) : (
                    <span className="font-semibold text-neutral-900">{n.t}</span>
                  )}
                  <span className="text-[11px] text-neutral-500">
                    {' '}
                    ({n.s}
                    {n.d ? ` · ${timeAgo(n.d)}` : ''})
                  </span>
                </li>
              );
            })}
          </ul>
          {!inModal && st.news.length > 3 && (
            <button
              type="button"
              onClick={() => setPopupStory(st)}
              className="mt-2.5 text-xs font-bold text-emerald-800 hover:underline"
            >
              আরও {bnNum(Math.min(7, st.news.length) - 3)}টি সংবাদ দেখুন
            </button>
          )}
        </>
      );
    }

    const txt = String(st.text || '');
    const isBig = txt.length > 260 || txt.split('\n').length > 7;
    return (
      <>
        <p
          className={`text-sm font-medium text-neutral-800 leading-relaxed mt-1.5 whitespace-pre-line break-words ${
            isBig && !inModal ? 'story-clamp' : ''
          }`}
        >
          {txt}
        </p>
        {!inModal && isBig && (
          <button
            type="button"
            onClick={() => setPopupStory(st)}
            className="mt-2 text-xs font-bold text-emerald-800 hover:underline"
          >
            বিস্তারিত পড়ুন
          </button>
        )}
      </>
    );
  };

  return (
    <>
      <div className="soft-green-box p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
            {renderIcon(currentStory.id)}
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-bold text-emerald-900">
                {currentStory.title}
                {currentStory.id === 'st5' && currentStory.mode !== 'manual' && newsUpdatedAt
                  ? ` · ${timeAgo(newsUpdatedAt)}`
                  : ''}
              </span>
              {currentStory.id === 'st1' && currentStory.mode !== 'manual' && (
                <span className="text-[11px] font-bold bg-white text-neutral-900 border border-emerald-200 px-2.5 py-0.5 rounded-full tabular-nums">
                  {clockText}
                </span>
              )}
            </div>
            {renderStoryBody(currentStory, false)}
          </div>
        </div>

        <div className="flex items-center justify-between mt-3.5 pt-2.5 border-t border-emerald-200/70">
          <div className="flex gap-1.5">
            {stories.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStoryIndex(i)}
                aria-label={`কার্ড ${bnNum(i + 1)}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === storyIndex % stories.length ? 'w-6 bg-emerald-700' : 'w-2 bg-emerald-300'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStoryIndex((prev) => (prev + 1) % stories.length)}
            className="bg-white hover:bg-emerald-100 text-neutral-900 border border-emerald-200 px-3.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition"
          >
            <span>পরবর্তী</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Story Pop-up Window: clicking empty backdrop closes */}
      {popupStory && (
        <div
          className="fixed inset-0 bg-neutral-900/55 backdrop-blur-xs z-[65] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPopupStory(null);
          }}
        >
          <div className="bg-white border border-emerald-200 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-5 shadow-2xl relative">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-neutral-100 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  {renderIcon(popupStory.id)}
                </div>
                <h3 className="text-sm font-bold text-emerald-950">{popupStory.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPopupStory(null)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 flex items-center justify-center flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderStoryBody(liveStory(popupStory, stories), true)}
          </div>
        </div>
      )}
    </>
  );
};
