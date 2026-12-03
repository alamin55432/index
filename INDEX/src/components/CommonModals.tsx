import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, X } from 'lucide-react';
import type { NotificationItem, PopupConfig, Post, UserProfile, ViewType } from '../types';
import { bnNum, getAutoAvatar, safeUrl, timeAgo } from '../utils/bengali';
import { PostCard } from './PostCard';

interface PostModalProps {
  post: Post | null;
  currentUser: UserProfile;
  users: UserProfile[];
  isUserOnline: (u?: UserProfile) => boolean;
  onClose: () => void;
  onToggleSave: (postId: string) => void;
  onViewProfile: (phone: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenLink: (url: string) => void;
  onEditPost: (post: Post) => void;
  onDeletePost: (postId: string) => void;
  onToggleReaction: (postId: string, type: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onEditComment: (postId: string, commentId: string, currentText: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onAddReply: (postId: string, commentId: string, text: string) => Promise<void>;
  onEditReply: (postId: string, commentId: string, replyId: string, currentText: string) => void;
}

export const PostModal: React.FC<PostModalProps> = ({
  post,
  currentUser,
  users,
  isUserOnline,
  onClose,
  onToggleSave,
  onViewProfile,
  onOpenTag,
  onOpenLink,
  onEditPost,
  onDeletePost,
  onToggleReaction,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onAddReply,
  onEditReply,
}) => {
  if (!post) return null;

  return (
    <div
      className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-[60] flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-neutral-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 relative shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-500 hover:text-neutral-900 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center font-bold z-10"
          aria-label="বন্ধ করুন"
        >
          <X className="w-4 h-4" />
        </button>
        <h3 className="text-base font-bold text-neutral-900 mb-3">সম্পূর্ণ পোস্ট</h3>
        <PostCard
          post={post}
          currentUser={currentUser}
          users={users}
          isModal={true}
          isSaved={(currentUser.savedPosts || []).includes(post.id)}
          onToggleSave={onToggleSave}
          onViewProfile={(phone) => {
            onClose();
            onViewProfile(phone);
          }}
          onOpenTag={(tag) => {
            onClose();
            onOpenTag(tag);
          }}
          onOpenPostModal={() => {}}
          onOpenLink={onOpenLink}
          onEditPost={onEditPost}
          onDeletePost={onDeletePost}
          onToggleReaction={onToggleReaction}
          onAddComment={onAddComment}
          onEditComment={onEditComment}
          onDeleteComment={onDeleteComment}
          onAddReply={onAddReply}
          onEditReply={onEditReply}
          isUserOnline={isUserOnline}
        />
      </div>
    </div>
  );
};

interface EditPostModalProps {
  post: Post | null;
  onClose: () => void;
  onSave: (postId: string, content: string, image: string) => Promise<void>;
}

export const EditPostModal: React.FC<EditPostModalProps> = ({ post, onClose, onSave }) => {
  const [text, setText] = useState(post?.content || '');
  const [image, setImage] = useState(post?.image || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setText(post?.content || '');
    setImage(post?.image || '');
  }, [post]);

  if (!post) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(post.id, text.trim(), image.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-[75] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full p-6 shadow-xl">
        <h3 className="text-base font-bold text-neutral-900 mb-3">পোস্ট এডিট করুন</h3>
        <form onSubmit={handleSubmit}>
          <textarea
            rows={5}
            maxLength={5000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
          />
          <input
            type="text"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="ছবি, ভিডিও বা ওয়েবসাইট লিংক (ঐচ্ছিক)"
            className="w-full mt-3 px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:border-emerald-600 focus:outline-none"
          />
          <div className="flex justify-end gap-2 mt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-bold"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WelcomePopupProps {
  popupConfig: PopupConfig | null;
  currentView: ViewType;
  dismissedId: string | null;
  onDismiss: (popId: string) => void;
}

export const WelcomePopup: React.FC<WelcomePopupProps> = ({
  popupConfig,
  currentView,
  dismissedId,
  onDismiss,
}) => {
  const pop = popupConfig;
  const targetPage = pop?.targetPage || 'all';
  const popId = pop?.updatedAt || 'default_popup';
  const displayText = [pop?.title, pop?.text].filter(Boolean).join('\n').trim();
  const durationSec = Math.max(3, Math.min(60, Number(pop?.duration) || 8));

  const shouldShow =
    Boolean(pop?.active) &&
    (targetPage === 'all' || targetPage === currentView) &&
    dismissedId !== popId &&
    Boolean(pop?.image || displayText);

  useEffect(() => {
    if (!shouldShow) return;
    const t = setTimeout(() => onDismiss(popId), durationSec * 1000);
    return () => clearTimeout(t);
  }, [shouldShow, popId, durationSec, onDismiss]);

  if (!shouldShow || !pop) return null;

  return (
    <div
      className="fixed inset-0 bg-neutral-900/55 backdrop-blur-xs z-[80] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss(popId);
      }}
    >
      <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl relative">
        <button
          type="button"
          onClick={() => onDismiss(popId)}
          aria-label="বন্ধ করুন"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/95 hover:bg-neutral-100 text-neutral-900 border border-neutral-200 flex items-center justify-center shadow-sm transition"
        >
          <X className="w-4 h-4" />
        </button>
        {pop.image && safeUrl(pop.image) && (
          <div className="w-full max-h-72 bg-neutral-100 overflow-hidden">
            <img
              src={safeUrl(pop.image)}
              alt="Popup banner"
              referrerPolicy="no-referrer"
              className="w-full max-h-72 object-cover"
            />
          </div>
        )}
        {displayText && (
          <div className={`p-5 ${!pop.image ? 'pt-11' : ''}`}>
            <p className="text-sm text-neutral-900 leading-relaxed whitespace-pre-line">{displayText}</p>
          </div>
        )}
        <div className="h-1 bg-neutral-100 w-full overflow-hidden">
          <div
            className="h-full bg-emerald-600"
            style={{ animation: `popupShrink ${durationSec}s linear forwards` }}
          />
        </div>
      </div>
    </div>
  );
};

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onClearAll: () => void;
  onMarkAsRead: (id: string) => void;
  onMarkAsReadAndOpen: (id: string, postId: string) => void;
  onDeleteNotification: (id: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onClearAll,
  onMarkAsRead,
  onMarkAsReadAndOpen,
  onDeleteNotification,
}) => (
  <main className="max-w-2xl mx-auto px-4 py-6 flex-grow w-full">
    <div className="flex justify-between items-center mb-5">
      <h2 className="text-xl font-bold text-neutral-900">বিজ্ঞপ্তি</h2>
      {notifications.length > 0 && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs bg-neutral-900 text-white px-3 py-1.5 rounded-xl font-semibold hover:bg-neutral-800 transition"
        >
          সব মুছে ফেলুন
        </button>
      )}
    </div>

    <div className="space-y-2.5">
      {notifications.length === 0 ? (
        <div className="clean-card p-8 text-center text-neutral-500 text-sm">কোনো বিজ্ঞপ্তি নেই।</div>
      ) : (
        notifications.map((n) => (
          <div
            key={n.id}
            className={`p-4 rounded-2xl border ${
              n.isRead ? 'bg-white border-neutral-200 opacity-80' : 'bg-emerald-50/50 border-emerald-300'
            } flex justify-between items-center`}
          >
            <div
              className="flex items-center space-x-3 cursor-pointer flex-grow"
              onClick={() => (n.postId ? onMarkAsReadAndOpen(n.id, n.postId) : onMarkAsRead(n.id))}
            >
              <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-neutral-900">{n.text}</p>
                <span className="text-[10px] text-neutral-400">{timeAgo(n.createdAt, n.date)}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2 flex-shrink-0 ml-2">
              {!n.isRead ? (
                <button
                  type="button"
                  onClick={() => onMarkAsRead(n.id)}
                  className="text-[11px] bg-emerald-600 text-white px-2.5 py-1 rounded-lg font-semibold hover:bg-emerald-700 transition"
                >
                  পড়া হয়েছে
                </button>
              ) : (
                <span className="text-[10px] text-neutral-400">পঠিত</span>
              )}
              <button
                type="button"
                onClick={() => onDeleteNotification(n.id)}
                className="text-neutral-400 hover:text-neutral-900 p-1.5"
                title="মুছে ফেলুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  </main>
);

interface AllMembersViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  isUserOnline: (u?: UserProfile) => boolean;
  onViewProfile: (phone: string) => void;
  onStartChat: (phone: string) => void;
}

export const AllMembersView: React.FC<AllMembersViewProps> = ({
  currentUser,
  users,
  isUserOnline,
  onViewProfile,
  onStartChat,
}) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visibleUsers = users.filter(
    (u) => !q || [u.name, u.location, u.sscBatch, u.profession].join(' ').toLowerCase().includes(q)
  );

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 flex-grow w-full">
      <h2 className="text-xl font-bold mb-4 text-neutral-900">সকল সদস্য ({bnNum(visibleUsers.length)})</h2>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="নাম, ঠিকানা, পেশা বা ব্যাচ দিয়ে খুঁজুন"
        className="w-full mb-4 px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm bg-white"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {visibleUsers.map((u) => (
          <div key={u.uid} className="clean-card p-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onViewProfile(u.phone)}
              className="flex items-center space-x-3 cursor-pointer min-w-0 text-left"
            >
              <div className="relative flex-shrink-0">
                <img
                  src={safeUrl(u.profilePhoto) || getAutoAvatar()}
                  alt={u.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full border border-neutral-200 object-cover"
                />
                <span
                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ${
                    isUserOnline(u) ? 'bg-emerald-500' : 'bg-neutral-400'
                  } border-2 border-white`}
                />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-sm text-neutral-900 truncate">{u.name}</h4>
                <span className="text-[11px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-medium inline-block">
                  {u.profession}
                </span>
                <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                  ব্যাচ: {u.sscBatch} | {u.location}
                </p>
              </div>
            </button>
            <div className="flex flex-col gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => onViewProfile(u.phone)}
                className="bg-neutral-100 text-neutral-900 hover:bg-emerald-600 hover:text-white px-3 py-1 rounded-xl text-xs font-semibold transition"
              >
                প্রোফাইল
              </button>
              {u.phone !== currentUser.phone && (
                <button
                  type="button"
                  onClick={() => onStartChat(u.phone)}
                  className="bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white border border-emerald-200 px-3 py-1 rounded-xl text-xs font-semibold transition"
                >
                  কথোপকথন
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
};

interface TagViewProps {
  tag: string;
  posts: Post[];
  postsMore: boolean;
  onLoadMore: () => void;
  onBack: () => void;
  currentUser: UserProfile;
  users: UserProfile[];
  isUserOnline: (u?: UserProfile) => boolean;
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
}

export const TagView: React.FC<TagViewProps> = ({
  tag,
  posts,
  postsMore,
  onLoadMore,
  onBack,
  currentUser,
  users,
  isUserOnline,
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
}) => {
  const target = tag.toLowerCase();
  const filtered = posts.filter((p) =>
    (String(p.content || '').match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).some(
      (t) => t.toLowerCase() === target
    )
  );

  return (
    <main className="max-w-2xl mx-auto px-4 py-5 flex-grow w-full space-y-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="ফিরে যান"
          className="w-8 h-8 rounded-full bg-white border border-neutral-200 hover:bg-neutral-100 flex items-center justify-center text-neutral-700"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h2 className="text-lg font-bold text-emerald-800">{tag}</h2>
        <span className="text-xs text-neutral-500 tabular-nums">{bnNum(filtered.length)}টি পোস্ট</span>
      </div>
      {filtered.length > 0 ? (
        filtered.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            currentUser={currentUser}
            users={users}
            isSaved={(currentUser.savedPosts || []).includes(p.id)}
            onToggleSave={onToggleSave}
            onViewProfile={onViewProfile}
            onOpenTag={onOpenTag}
            onOpenPostModal={onOpenPostModal}
            onOpenLink={onOpenLink}
            onEditPost={onEditPost}
            onDeletePost={onDeletePost}
            onToggleReaction={onToggleReaction}
            onAddComment={onAddComment}
            onEditComment={onEditComment}
            onDeleteComment={onDeleteComment}
            onAddReply={onAddReply}
            onEditReply={onEditReply}
            isUserOnline={isUserOnline}
          />
        ))
      ) : (
        <div className="clean-card p-8 text-center text-neutral-500 text-sm">
          কোনো পোস্ট পাওয়া যায়নি।
        </div>
      )}
      {postsMore && (
        <button
          type="button"
          onClick={onLoadMore}
          className="w-full py-2.5 rounded-xl bg-white border border-neutral-200 text-neutral-800 text-xs font-bold hover:bg-emerald-50 transition"
        >
          আরও পুরনো পোস্ট দেখুন
        </button>
      )}
    </main>
  );
};
