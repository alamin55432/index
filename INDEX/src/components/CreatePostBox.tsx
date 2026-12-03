import React, { useEffect, useState } from 'react';
import { Globe, Link2 } from 'lucide-react';
import type { LinkPreviewData, UserProfile } from '../types';
import { extractFirstUrl, getAutoAvatar, safeUrl } from '../utils/bengali';
import { fetchLinkPreview, parseMediaUrl } from '../utils/media';

interface CreatePostBoxProps {
  currentUser: UserProfile;
  isMeOnline: boolean;
  onCreatePost: (content: string, linkOrMedia: string, linkPreview: LinkPreviewData | null) => Promise<void>;
}

export const CreatePostBox: React.FC<CreatePostBoxProps> = ({
  currentUser,
  isMeOnline,
  onCreatePost,
}) => {
  const [content, setContent] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [preview, setPreview] = useState<LinkPreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const detectedUrl = linkInput.trim() || extractFirstUrl(content);

  useEffect(() => {
    const u = detectedUrl.trim();
    if (!u || !/^https?:\/\//i.test(u)) {
      setPreview(null);
      return;
    }
    const parsed = parseMediaUrl(u);
    if (!parsed || parsed.type !== 'link') {
      setPreview(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingPreview(true);
      const data = await fetchLinkPreview(u);
      if (!cancelled) {
        setPreview(data);
        setLoadingPreview(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [detectedUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContent = content.trim();
    const trimmedMedia = linkInput.trim();
    if (!trimmedContent && !trimmedMedia) return;

    setSubmitting(true);
    try {
      let finalPreview = preview;
      if (!finalPreview && detectedUrl) {
        const parsed = parseMediaUrl(detectedUrl);
        if (parsed && parsed.type === 'link') {
          finalPreview = await fetchLinkPreview(detectedUrl);
        }
      }
      await onCreatePost(trimmedContent, trimmedMedia, finalPreview);
      setContent('');
      setLinkInput('');
      setPreview(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="clean-card p-4">
      <div className="flex items-center space-x-3 mb-3">
        <div className="relative flex-shrink-0">
          <img
            src={safeUrl(currentUser.profilePhoto) || getAutoAvatar()}
            alt={currentUser.name}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full border border-neutral-200 object-cover"
          />
          <span
            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
              isMeOnline ? 'bg-emerald-500' : 'bg-neutral-400'
            } border-2 border-white`}
          />
        </div>
        <div>
          <h4 className="font-bold text-sm text-neutral-900">{currentUser.name}</h4>
          <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-medium">
            {currentUser.profession}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <textarea
          rows={3}
          maxLength={5000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="আপনি আজ কোন বিষয়টি নিয়ে আলোচনা করতে চাচ্ছেন? (যেকোনো ওয়েবসাইট বা আর্টিকেল লিংকও দিতে পারেন)"
          className="w-full p-3 rounded-xl border border-neutral-200 focus:border-emerald-600 focus:outline-none text-sm resize-none"
        />

        {loadingPreview && (
          <div className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-500 flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 animate-pulse text-emerald-600" />
            <span>লিংকের প্রিভিউ তৈরি হচ্ছে...</span>
          </div>
        )}

        {preview && !loadingPreview && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden flex items-center gap-3 p-2.5">
            {preview.image && safeUrl(preview.image) ? (
              <img
                src={safeUrl(preview.image)}
                alt={preview.title}
                referrerPolicy="no-referrer"
                className="w-16 h-14 rounded-lg object-cover flex-shrink-0 bg-neutral-200"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Globe className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0 flex-grow">
              <p className="text-[11px] text-emerald-700 font-semibold truncate">{preview.domain}</p>
              <p className="text-xs font-bold text-neutral-900 truncate">{preview.title}</p>
              {preview.description && (
                <p className="text-[11px] text-neutral-500 truncate">{preview.description}</p>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="ছবি, ভিডিও বা যেকোনো ওয়েবসাইট লিংক (ঐচ্ছিক)"
            className="w-2/3 px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:border-emerald-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0"
          >
            {submitting ? 'পোস্ট হচ্ছে...' : 'পোস্ট করুন'}
          </button>
        </div>
      </form>
    </div>
  );
};
