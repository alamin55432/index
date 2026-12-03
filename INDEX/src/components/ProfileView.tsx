import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  KeyRound,
  MessageCircle,
  PencilLine,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { LinkPreviewData, Post, UserProfile } from '../types';
import { bnNum, getAutoAvatar, MAX_SAVED_POSTS, safeUrl } from '../utils/bengali';
import { compressImageFileToDataUrl } from '../utils/crypto';
import { CreatePostBox } from './CreatePostBox';
import { PostCard } from './PostCard';

interface ProfileViewProps {
  targetPhone: string | null;
  currentUser: UserProfile;
  users: UserProfile[];
  posts: Post[];
  isUserOnline: (u?: UserProfile) => boolean;
  onStartChat: (phone: string) => void;
  onOpenChatPage: () => void;
  onCreatePost: (content: string, linkOrMedia: string, linkPreview: LinkPreviewData | null) => Promise<void>;
  onUpdateProfile: (payload: {
    name: string;
    profession: string;
    location: string;
    sscBatch: string;
    profilePhoto: string;
    newEmail?: string;
    currentPasswordForEmail?: string;
  }) => Promise<boolean>;
  onChangePassword: () => void;
  onAdminDeleteUser: (phone: string) => void;
  onToggleSavePost: (postId: string) => void;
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

export const ProfileView: React.FC<ProfileViewProps> = ({
  targetPhone,
  currentUser,
  users,
  posts,
  isUserOnline,
  onStartChat,
  onOpenChatPage,
  onCreatePost,
  onUpdateProfile,
  onChangePassword,
  onAdminDeleteUser,
  onToggleSavePost,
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
  const user = users.find((u) => u.phone === (targetPhone || currentUser.phone)) || currentUser;
  const isOwnProfile = user.phone === currentUser.phone;
  const userPosts = posts.filter((p) => p.authorPhone === user.phone);
  const savedPostIds = (currentUser.savedPosts || []).slice(0, MAX_SAVED_POSTS);
  const savedPostsList = savedPostIds
    .map((id) => posts.find((p) => p.id === id))
    .filter((p): p is Post => Boolean(p));

  const [profileQuery, setProfileQuery] = useState('');
  const [gearOpen, setGearOpen] = useState(false);
  const [showSavedSection, setShowSavedSection] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Edit form states
  const [editName, setEditName] = useState(currentUser.name);
  const [editProfession, setEditProfession] = useState(currentUser.profession);
  const [editLocation, setEditLocation] = useState(currentUser.location);
  const [editBatch, setEditBatch] = useState(currentUser.sscBatch);
  const [editPhoto, setEditPhoto] = useState(currentUser.profilePhoto);
  const [editEmail, setEditEmail] = useState(currentUser.email || '');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const gearRef = useRef<HTMLDivElement>(null);
  const savedSectionRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShowSavedSection(false);
    setProfileQuery('');
  }, [user.phone]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (gearRef.current && !gearRef.current.contains(e.target as Node)) {
        setGearOpen(false);
      }
    };
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, []);

  const openEditModal = () => {
    setEditName(currentUser.name);
    setEditProfession(currentUser.profession);
    setEditLocation(currentUser.location);
    setEditBatch(currentUser.sscBatch);
    setEditPhoto(currentUser.profilePhoto);
    setEditEmail(currentUser.email || '');
    setEmailConfirmPassword('');
    setEditOpen(true);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 260);
      setEditPhoto(dataUrl);
    } catch {
      // handled gracefully
    }
  };

  const emailChanged =
    editEmail.trim().toLowerCase() !== (currentUser.email || '').trim().toLowerCase();

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const ok = await onUpdateProfile({
        name: editName.trim(),
        profession: editProfession.trim(),
        location: editLocation.trim(),
        sscBatch: editBatch.trim(),
        profilePhoto: editPhoto,
        newEmail: emailChanged ? editEmail.trim().toLowerCase() : undefined,
        currentPasswordForEmail: emailChanged ? emailConfirmPassword : undefined,
      });
      if (ok) setEditOpen(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const pq = profileQuery.trim().toLowerCase();
  const shownPosts = pq
    ? userPosts.filter((p) => String(p.content || '').toLowerCase().includes(pq))
    : userPosts;

  const meOnline = isUserOnline(isOwnProfile ? currentUser : user);

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 flex-grow w-full space-y-5">
      {/* Profile Header Card */}
      <div className="clean-card p-6 text-center relative">
        <div className="relative inline-block">
          <img
            src={safeUrl(user.profilePhoto) || getAutoAvatar()}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-full mx-auto border-2 border-emerald-600 object-cover mb-3 bg-neutral-100"
          />
          <span
            className={`absolute bottom-3.5 right-1 w-4 h-4 rounded-full ${
              meOnline ? 'bg-emerald-500' : 'bg-neutral-400'
            } border-2 border-white`}
          />
        </div>

        <h2 className="text-xl font-bold text-neutral-900">{user.name}</h2>
        <p className="text-xs text-neutral-500 mt-1">মোবাইল: {user.phone}</p>
        {isOwnProfile && currentUser.email && (
          <p className="text-xs text-neutral-700 mt-1 font-medium">
            ইমেইল: <span className="text-emerald-800 font-semibold">{currentUser.email}</span>
          </p>
        )}

        {/* Profession + কথোপকথন (exact same size side by side) + Gear menu */}
        <div className="flex items-center justify-center gap-1.5 mt-2.5 flex-wrap">
          <span className="inline-flex items-center bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs px-3 py-0.5 rounded-full font-semibold">
            {user.profession}
          </span>

          <button
            type="button"
            onClick={() => (isOwnProfile ? onOpenChatPage() : onStartChat(user.phone))}
            className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600 text-xs px-3 py-0.5 rounded-full font-semibold transition"
          >
            <MessageCircle className="w-3 h-3" />
            <span>কথোপকথন</span>
          </button>

          {isOwnProfile && (
            <div className="relative" ref={gearRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setGearOpen((v) => !v);
                }}
                aria-label="প্রোফাইল সেটিংস"
                title="প্রোফাইল সেটিংস"
                className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center transition"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              {gearOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white border border-neutral-200 rounded-xl shadow-lg z-30 py-1 text-xs text-left overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setGearOpen(false);
                      openEditModal();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 flex items-center gap-2 font-medium"
                  >
                    <PencilLine className="w-3.5 h-3.5 text-emerald-600" />
                    <span>প্রোফাইল এডিট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGearOpen(false);
                      setShowSavedSection(true);
                      setTimeout(() => {
                        savedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 50);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 flex items-center justify-between gap-2 font-medium"
                  >
                    <span className="flex items-center gap-2">
                      <Bookmark className="w-3.5 h-3.5 text-emerald-600" />
                      <span>সংরক্ষিত</span>
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                      {bnNum(savedPostsList.length)}/৩
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGearOpen(false);
                      onChangePassword();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 flex items-center gap-2 font-medium"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-neutral-600" />
                    <span>পাসওয়ার্ড পরিবর্তন</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-neutral-100 text-center text-xs">
          <div className="bg-neutral-50 p-2.5 rounded-xl">
            <span className="block text-[10px] text-neutral-400 font-semibold">ঠিকানা</span>
            <span className="font-bold text-neutral-900">{user.location}</span>
          </div>
          <div className="bg-neutral-50 p-2.5 rounded-xl">
            <span className="block text-[10px] text-neutral-400 font-semibold">এসএসসি ব্যাচ</span>
            <span className="font-bold text-neutral-900 tabular-nums">{user.sscBatch}</span>
          </div>
          <div className="bg-neutral-50 p-2.5 rounded-xl">
            <span className="block text-[10px] text-neutral-400 font-semibold">পোস্ট</span>
            <span className="font-bold text-neutral-900 tabular-nums">{bnNum(userPosts.length)}টি</span>
          </div>
        </div>

        {currentUser.isEditor && !isOwnProfile && (
          <div className="mt-4 pt-4 border-t border-neutral-100 bg-neutral-100 p-3 rounded-xl text-xs text-neutral-800 flex justify-between items-center">
            <span>
              <strong>অ্যাডমিন নিয়ন্ত্রণ</strong>
            </span>
            <button
              type="button"
              onClick={() => onAdminDeleteUser(user.phone)}
              className="bg-neutral-900 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-rose-600 transition"
            >
              ইউজার ডিলিট
            </button>
          </div>
        )}
      </div>

      {/* Create Post Box on own Profile */}
      {isOwnProfile && (
        <CreatePostBox
          currentUser={currentUser}
          isMeOnline={isUserOnline(currentUser)}
          onCreatePost={onCreatePost}
        />
      )}

      {/* সংরক্ষিত পোস্ট Section (on own profile) */}
      {isOwnProfile && (
        <div ref={savedSectionRef} className="clean-card p-4 space-y-3 border-emerald-200">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSavedSection((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              <Bookmark className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-neutral-900">
                সংরক্ষিত পোস্ট ({bnNum(savedPostsList.length)}/৩)
              </h3>
            </button>
            <button
              type="button"
              onClick={() => setShowSavedSection((v) => !v)}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              {showSavedSection ? 'লুকান' : 'দেখুন'}
            </button>
          </div>

          {showSavedSection && (
            <div className="space-y-2.5 pt-1">
              {savedPostsList.length === 0 ? (
                <p className="text-xs text-neutral-500 py-3 text-center">
                  কোনো সংরক্ষিত পোস্ট নেই। যেকোনো পোস্টের (⋮) মেনু থেকে সর্বোচ্চ ৩টি পোস্ট সংরক্ষণ করতে পারবেন।
                </p>
              ) : (
                savedPostsList.map((sp) => (
                  <div
                    key={sp.id}
                    className="p-3 rounded-xl border border-neutral-200 bg-neutral-50 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPostModal(sp.id)}
                      className="text-left min-w-0 flex-grow space-y-1"
                    >
                      <p className="text-xs font-bold text-neutral-900 truncate">
                        {sp.authorName} · {sp.authorProfession}
                      </p>
                      <p className="text-xs text-neutral-700 line-clamp-2">
                        {sp.content || sp.linkPreview?.title || sp.image || 'মিডিয়া পোস্ট'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSavePost(sp.id)}
                      title="সংরক্ষণ থেকে বাদ দিন"
                      className="text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-rose-200 flex items-center gap-1 flex-shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>বাদ</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* User's Posts */}
      <h3 className="text-base font-bold text-neutral-900">
        {isOwnProfile ? 'আপনার পোস্টসমূহ' : `${user.name}-এর পোস্টসমূহ`} ({bnNum(userPosts.length)})
      </h3>
      <input
        type="search"
        value={profileQuery}
        onChange={(e) => setProfileQuery(e.target.value)}
        placeholder="এই প্রোফাইলের পোস্টে খুঁজুন"
        className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm bg-white"
      />
      <div className="space-y-4">
        {shownPosts.length === 0 ? (
          <p className="text-center text-neutral-500 py-6 clean-card text-sm">
            {pq ? 'কোনো পোস্ট মেলেনি।' : 'কোনো পোস্ট নেই।'}
          </p>
        ) : (
          shownPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              users={users}
              isSaved={(currentUser.savedPosts || []).includes(post.id)}
              onToggleSave={onToggleSavePost}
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
        )}
      </div>

      {/* Edit Profile Modal (Photo Upload from Device/Gallery + Email + Profile Details) */}
      {editOpen && (
        <div
          className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-[70] flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditOpen(false);
          }}
        >
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 relative shadow-xl my-auto max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="absolute top-4 right-4 text-neutral-500 hover:text-neutral-900 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-neutral-900 mb-4">প্রোফাইল এডিট করুন</h3>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {/* Direct Device/Gallery Photo Upload */}
              <div className="flex flex-col items-center gap-2 pb-2 border-b border-neutral-100">
                <div className="relative">
                  <img
                    src={safeUrl(editPhoto) || getAutoAvatar()}
                    alt="Profile preview"
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-full object-cover border-2 border-emerald-600 bg-neutral-100"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow"
                    title="ডিভাইস থেকে ছবি নির্বাচন করুন"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  ডিভাইস বা গ্যালারি থেকে ছবি আপলোড করুন
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">পূর্ণ নাম</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">পেশা</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={editProfession}
                  onChange={(e) => setEditProfession(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">ঠিকানা</label>
                  <input
                    type="text"
                    required
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">এসএসসি ব্যাচ</label>
                  <input
                    type="text"
                    required
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={editBatch}
                    onChange={(e) => setEditBatch(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">ইমেইল (Email)</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {emailChanged && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <label className="block text-xs font-bold text-amber-900">
                    ইমেইল পরিবর্তনের জন্য বর্তমান পাসওয়ার্ড দিন
                  </label>
                  <input
                    type="password"
                    required
                    value={emailConfirmPassword}
                    onChange={(e) => setEmailConfirmPassword(e.target.value)}
                    placeholder="বর্তমান পাসওয়ার্ড"
                    className="w-full p-2 rounded-lg border border-amber-300 bg-white text-sm focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-bold text-sm"
              >
                {savingEdit ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
