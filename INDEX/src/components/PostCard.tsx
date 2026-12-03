import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Globe,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LinkPreviewData, Post, PostComment, PostReply, UserProfile } from '../types';
import {
  bnNum,
  extractFirstUrl,
  formatMediaSecBn,
  getAutoAvatar,
  safeUrl,
  timeAgo,
} from '../utils/bengali';
import { fetchLinkPreview, parseMediaUrl } from '../utils/media';

interface PostCardProps {
  post: Post;
  currentUser: UserProfile;
  users: UserProfile[];
  isModal?: boolean;
  isSaved: boolean;
  onToggleSave: (postId: string) => void;
  onViewProfile: (phone: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenPostModal: (postId: string) => void;
  onOpenLink: (url: string) => void;
  onEditPost: (post: Post) => void;
  onDeletePost: (postId: string) => void;
  onToggleReaction: (postId: string, type: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onEditComment: (postId: string, commentId: string, currentText: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onAddReply: (postId: string, commentId: string, text: string) => Promise<void>;
  onEditReply: (postId: string, commentId: string, replyId: string, currentText: string) => void;
  isUserOnline: (u?: UserProfile) => boolean;
}

const AudioMessagePlayer: React.FC<{ src: string }> = ({ src }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !el.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * el.duration;
    setCur(el.currentTime);
  };

  return (
    <div className="mb-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={() => setCur(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDur(audioRef.current?.duration || 0)}
        onEnded={() => setPlaying(false)}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center flex-shrink-0 shadow-xs transition"
          aria-label="Play/Pause"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>
        <div className="flex-grow min-w-0 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-900">অডিও বার্তা</span>
            <span className="text-neutral-600 font-semibold tabular-nums">
              {formatMediaSecBn(cur)} / {formatMediaSecBn(dur)}
            </span>
          </div>
          <div
            onClick={seek}
            className="w-full h-2 bg-emerald-200 rounded-full overflow-hidden cursor-pointer"
          >
            <div
              className="h-full bg-emerald-600 transition-all duration-75"
              style={{ width: dur > 0 ? `${Math.min(100, (cur / dur) * 100)}%` : '0%' }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={toggleMute}
          className="w-8 h-8 rounded-full bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0"
          aria-label="Mute/Unmute"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUser,
  users,
  isModal = false,
  isSaved,
  onToggleSave,
  onViewProfile,
  onOpenTag,
  onOpenPostModal,
  onOpenLink,
  onEditPost,
  onDeletePost,
  onToggleReaction,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onAddReply,
  onEditReply,
  isUserOnline,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [mentionMatches, setMentionMatches] = useState<UserProfile[]>([]);
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [resolvedPreview, setResolvedPreview] = useState<LinkPreviewData | null>(post.linkPreview || null);
  const [imgBroken, setImgBroken] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  const isAuthor = post.authorPhone === currentUser.phone;
  const isAdmin = Boolean(currentUser.isEditor);
  const isLong = (post.content || '').length > 220;
  const displayText = isLong && !isModal ? post.content.slice(0, 220) + '...' : post.content || '';
  const authorUser = users.find((u) => u.phone === post.authorPhone);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, []);

  const rawMediaInput = (post.image || '').trim();
  const parsedMedia = rawMediaInput ? parseMediaUrl(rawMediaInput) : null;
  const fallbackContentUrl = !parsedMedia ? extractFirstUrl(post.content || '') : '';
  const linkUrlToPreview =
    parsedMedia?.type === 'link'
      ? parsedMedia.url
      : fallbackContentUrl && parseMediaUrl(fallbackContentUrl)?.type === 'link'
      ? fallbackContentUrl
      : '';

  useEffect(() => {
    if (post.linkPreview) {
      setResolvedPreview(post.linkPreview);
      return;
    }
    if (!linkUrlToPreview) {
      setResolvedPreview(null);
      return;
    }
    let cancelled = false;
    fetchLinkPreview(linkUrlToPreview).then((res) => {
      if (!cancelled && res) setResolvedPreview(res);
    });
    return () => {
      cancelled = true;
    };
  }, [linkUrlToPreview, post.linkPreview]);

  const reactions = post.reactions || { Masaallah: [], 'Dua Roilo': [], Innalillah: [] };
  const mCount = reactions.Masaallah?.length || 0;
  const dCount = reactions['Dua Roilo']?.length || 0;
  const iCount = reactions.Innalillah?.length || 0;
  const totalReactions = mCount + dCount + iCount;
  const myReaction = Object.keys(reactions).find((k) =>
    (reactions[k] || []).includes(currentUser.phone)
  );

  const comments = post.comments || [];
  const commentsToShow = isModal ? comments : comments.slice(-2);

  const renderRichPostText = (text: string) => {
    const tokenRe = /(https?:\/\/[^\s<>"')]+|#[\p{L}\p{M}\p{N}_]+)/gu;
    const parts: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    let idx = 0;
    while ((m = tokenRe.exec(text)) !== null) {
      if (m.index > last) {
        parts.push(text.slice(last, m.index));
      }
      const token = m[0];
      if (token.startsWith('#')) {
        parts.push(
          <button
            key={idx++}
            type="button"
            onClick={() => onOpenTag(token)}
            className="text-[#4d6b5c] font-medium hover:underline cursor-pointer"
          >
            {token}
          </button>
        );
      } else {
        const cleanUrl = token.replace(/[.,;!?]+$/, '');
        parts.push(
          <button
            key={idx++}
            type="button"
            onClick={() => onOpenLink(cleanUrl)}
            className="text-emerald-700 font-medium hover:underline break-all text-left inline"
          >
            {token}
          </button>
        );
      }
      last = m.index + token.length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  };

  const renderMentionText = (text: string) => {
    const raw = String(text || '');
    if (!raw.includes('@')) return raw;
    const names = [...new Set(users.map((u) => String(u.name || '').trim()).filter(Boolean))].sort(
      (a, b) => b.length - a.length
    );
    if (!names.length) return raw;
    const re = new RegExp(
      '@(' + names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')',
      'g'
    );
    const out: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) out.push(raw.slice(last, m.index));
      const matchedUser = users.find((x) => String(x.name || '').trim() === m![1]);
      if (matchedUser) {
        out.push(
          <button
            key={k++}
            type="button"
            onClick={() => onViewProfile(matchedUser.phone)}
            className="text-[#4d6b5c] bg-[#eef2ef] rounded px-1 font-medium hover:underline"
          >
            {m[0]}
          </button>
        );
      } else {
        out.push(m[0]);
      }
      last = m.index + m[0].length;
    }
    if (last < raw.length) out.push(raw.slice(last));
    return out;
  };

  const handleCommentChange = (val: string) => {
    setCommentText(val);
    const m = val.match(/(?:^|\s)@([^\s@]*)$/);
    if (!m) {
      setMentionMatches([]);
      return;
    }
    const q = m[1].toLowerCase();
    setMentionMatches(
      users.filter((u) => u.name && (!q || u.name.toLowerCase().includes(q))).slice(0, 5)
    );
  };

  const pickMentionForComment = (u: UserProfile) => {
    const updated = commentText.replace(/@[^\s@]*$/, '@' + u.name.trim() + ' ');
    setCommentText(updated);
    setMentionMatches([]);
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = commentText.trim();
    if (!txt) return;
    setCommentText('');
    setMentionMatches([]);
    await onAddComment(post.id, txt);
  };

  const submitReply = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    const txt = replyText.trim();
    if (!txt) return;
    setReplyText('');
    setReplyOpenId(null);
    await onAddReply(post.id, commentId, txt);
  };

  const getCommentReplies = (c: PostComment): PostReply[] => {
    const list: PostReply[] = [];
    if (c.ownerReply && c.ownerReply.text) {
      list.push({
        id: 'legacy',
        authorPhone: post.authorPhone,
        authorName: post.authorName,
        text: c.ownerReply.text,
        legacy: true,
      });
    }
    return list.concat(Array.isArray(c.replies) ? c.replies : []);
  };

  const renderLinkPreviewCard = (lp: LinkPreviewData) => (
    <button
      type="button"
      onClick={() => onOpenLink(lp.url)}
      className="w-full text-left mb-3.5 rounded-xl border border-neutral-200 hover:border-emerald-400 bg-neutral-50 hover:bg-emerald-50/40 overflow-hidden transition group block"
    >
      {lp.image && safeUrl(lp.image) && (
        <div className="w-full max-h-56 bg-neutral-200 overflow-hidden">
          <img
            src={safeUrl(lp.image)}
            alt={lp.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-56 object-cover group-hover:scale-[1.01] transition"
          />
        </div>
      )}
      <div className="p-3.5 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
          <Globe className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">{lp.siteName || lp.domain}</span>
        </div>
        <h4 className="text-sm font-bold text-neutral-900 line-clamp-2 leading-snug group-hover:text-emerald-800">
          {lp.title}
        </h4>
        {lp.description && (
          <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">{lp.description}</p>
        )}
      </div>
    </button>
  );

  return (
    <div className="clean-card p-5 relative">
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <button
          type="button"
          onClick={() => onViewProfile(post.authorPhone)}
          className="flex items-center space-x-3 cursor-pointer text-left"
        >
          <div className="relative flex-shrink-0">
            <img
              src={safeUrl(post.authorAvatar) || getAutoAvatar()}
              alt={post.authorName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full border border-emerald-200 object-cover"
            />
            {authorUser && (
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
                  isUserOnline(authorUser) ? 'bg-emerald-500' : 'bg-neutral-400'
                } border-2 border-white`}
              />
            )}
          </div>
          <div>
            <h3 className="font-bold text-neutral-900 hover:text-emerald-700 text-sm">
              {post.authorName}
            </h3>
            <div className="flex items-center space-x-2 text-[11px] text-neutral-500 mt-0.5">
              <span className="text-neutral-700 font-medium">{post.authorProfession}</span>
              <span>•</span>
              <span>
                {timeAgo(post.createdAt, post.date)}
                {post.editedAt ? ' · সম্পাদিত' : ''}
              </span>
            </div>
          </div>
        </button>

        {/* Three-dot menu on EVERY post (including inside Post Modal) */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            className="text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 w-8 h-8 rounded-full flex items-center justify-center"
            aria-label="পোস্ট মেনু"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 mt-1 w-40 bg-white border border-neutral-200 rounded-xl shadow-lg z-30 py-1 text-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleSave(post.id);
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-emerald-800 font-semibold flex items-center gap-2"
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-emerald-700' : ''}`} />
                <span>{isSaved ? 'সংরক্ষণ বাদ দিন' : 'সংরক্ষণ'}</span>
              </button>
              {isAuthor && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEditPost(post);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 flex items-center gap-2"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>এডিট</span>
                </button>
              )}
              {(isAuthor || isAdmin) && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDeletePost(post.id);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ডিলিট</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Post Text */}
      {post.content && (
        <div className="text-neutral-800 text-sm leading-relaxed mb-3.5 whitespace-pre-line break-words">
          <span>{renderRichPostText(displayText)}</span>
          {isLong && !isModal && (
            <button
              type="button"
              onClick={() => onOpenPostModal(post.id)}
              className="text-emerald-700 font-bold ml-1 hover:underline focus:outline-none text-xs"
            >
              বিস্তারিত...
            </button>
          )}
        </div>
      )}

      {/* Media or Link Preview */}
      {parsedMedia && (parsedMedia.type === 'youtube' || parsedMedia.type === 'youtube_playlist') && (
        <div className="mb-3.5 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950 aspect-video">
          <iframe
            className="w-full h-full"
            src={parsedMedia.embedSrc}
            title="Video player"
            frameBorder={0}
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}

      {parsedMedia && parsedMedia.type === 'audio' && safeUrl(parsedMedia.url) && (
        <AudioMessagePlayer src={safeUrl(parsedMedia.url)} />
      )}

      {parsedMedia && parsedMedia.type === 'image' && safeUrl(parsedMedia.url) && !imgBroken && (
        <div className="mb-3.5 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 max-h-80 flex items-center justify-center">
          <img
            src={safeUrl(parsedMedia.url)}
            alt="Post media"
            referrerPolicy="no-referrer"
            onError={() => setImgBroken(true)}
            className="w-full object-cover max-h-80"
          />
        </div>
      )}

      {resolvedPreview && renderLinkPreviewCard(resolvedPreview)}

      {/* Reaction Summary */}
      <div className="flex items-center justify-between text-[11px] text-neutral-500 border-b border-neutral-100 pb-2 mb-2.5 min-h-[26px] tabular-nums">
        <div>
          {totalReactions > 0 ? (
            <span className="font-semibold text-emerald-700">
              🤲 {bnNum(totalReactions)}টি প্রতিক্রিয়া
            </span>
          ) : (
            <span>প্রতিক্রিয়া নেই</span>
          )}
        </div>
        <div className="space-x-2">
          {mCount > 0 && <span>মাশাআল্লাহ ({bnNum(mCount)})</span>}
          {dCount > 0 && <span>দোয়া রইলো ({bnNum(dCount)})</span>}
          {iCount > 0 && <span>ইন্নালিল্লাহ ({bnNum(iCount)})</span>}
        </div>
      </div>

      {/* Reaction Buttons */}
      <div className="grid grid-cols-3 gap-2 border-b border-neutral-100 pb-3 mb-3">
        {[
          { key: 'Masaallah', emoji: '🌿', label: 'মাশাআল্লাহ' },
          { key: 'Dua Roilo', emoji: '🤲', label: 'দোয়া রইলো' },
          { key: 'Innalillah', emoji: '🕊️', label: 'ইন্নালিল্লাহ' },
        ].map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => onToggleReaction(post.id, btn.key)}
            className={`h-9 px-2 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 border select-none transition ${
              myReaction === btn.key
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
            }`}
          >
            <span>{btn.emoji}</span>
            <span>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Comments */}
      <div className="space-y-2.5">
        <form onSubmit={submitComment} className="relative">
          <div className="flex space-x-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => handleCommentChange(e.target.value)}
              autoComplete="off"
              placeholder="মন্তব্য লিখুন... (@ দিয়ে ট্যাগ)"
              className="flex-grow px-3 py-1.5 rounded-xl border border-neutral-200 focus:border-emerald-600 focus:outline-none text-xs"
            />
            <button
              type="submit"
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
            >
              কমেন্ট
            </button>
          </div>
          {mentionMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg z-30 overflow-hidden">
              {mentionMatches.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickMentionForComment(u);
                  }}
                  className="block w-full text-left px-3 py-2 text-xs text-neutral-800 hover:bg-neutral-50"
                >
                  {u.name} <span className="text-[10px] text-neutral-400">{u.profession}</span>
                </button>
              ))}
            </div>
          )}
        </form>

        <div className="space-y-2 mt-2">
          {commentsToShow.map((c) => {
            const replies = getCommentReplies(c);
            return (
              <div
                key={c.id}
                className="bg-neutral-50 px-3 py-2 rounded-xl border border-neutral-100 text-xs space-y-1.5"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0 break-words">
                    <button
                      type="button"
                      onClick={() => onViewProfile(c.authorPhone)}
                      className="font-bold text-neutral-900 mr-1.5 cursor-pointer hover:text-emerald-700 hover:underline"
                    >
                      {c.authorName}
                    </button>
                    <span className="text-neutral-700">{renderMentionText(c.text)}</span>
                    {c.editedAt && <span className="text-[10px] text-neutral-400 ml-1">(সম্পাদিত)</span>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setReplyOpenId((prev) => (prev === c.id ? null : c.id))}
                      className="text-[11px] text-neutral-600 hover:underline font-semibold"
                    >
                      রিপ্লাই
                    </button>
                    {currentUser.isEditor && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(post.id, c.id)}
                        className="text-neutral-400 hover:text-rose-600 px-0.5"
                        title="মন্তব্য মুছুন"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {c.authorPhone === currentUser.phone && (
                      <button
                        type="button"
                        onClick={() => onEditComment(post.id, c.id, c.text)}
                        className="text-neutral-400 hover:text-neutral-800 px-0.5"
                        title="মন্তব্য এডিট করুন"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {replies.length > 0 && (
                  <div className="ml-3 space-y-1">
                    {replies.map((r) => (
                      <div
                        key={r.id}
                        className="pl-2.5 border-l border-neutral-300 text-[11px] flex justify-between items-start gap-2"
                      >
                        <div className="min-w-0 break-words">
                          <button
                            type="button"
                            onClick={() => onViewProfile(r.authorPhone)}
                            className="font-semibold text-neutral-800 hover:underline"
                          >
                            {r.authorName}
                          </button>
                          :{' '}
                          <span className="text-neutral-700">{renderMentionText(r.text)}</span>
                          {r.editedAt && (
                            <span className="text-[10px] text-neutral-400 ml-1">(সম্পাদিত)</span>
                          )}
                        </div>
                        {!r.legacy && r.authorPhone === currentUser.phone && (
                          <button
                            type="button"
                            onClick={() => onEditReply(post.id, c.id, r.id, r.text)}
                            className="text-neutral-400 hover:text-neutral-800 px-0.5 flex-shrink-0"
                            title="রিপ্লাই এডিট করুন"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {replyOpenId === c.id && (
                  <form onSubmit={(e) => submitReply(e, c.id)} className="ml-3 pt-1 flex gap-1.5">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      autoFocus
                      placeholder="রিপ্লাই লিখুন..."
                      className="flex-grow px-2.5 py-1 rounded-lg border border-neutral-300 text-xs bg-white focus:outline-none focus:border-neutral-500"
                    />
                    <button
                      type="submit"
                      className="bg-neutral-800 hover:bg-neutral-700 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold"
                    >
                      পাঠান
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        {!isModal && comments.length > 2 && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => onOpenPostModal(post.id)}
              className="text-emerald-700 font-bold text-xs hover:underline"
            >
              সব কমেন্ট দেখুন ({bnNum(comments.length)}টি) →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
