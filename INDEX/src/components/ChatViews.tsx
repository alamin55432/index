import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatSession, UserProfile } from '../types';
import { bnNum, getAutoAvatar, safeUrl, timeAgo } from '../utils/bengali';
import { decryptChatText } from '../utils/crypto';

interface ChatWorkspaceProps {
  currentUser: UserProfile;
  users: UserProfile[];
  chats: ChatSession[];
  activeChatId: string | null;
  manualOffline: boolean;
  isUserOnline: (u?: UserProfile) => boolean;
  onToggleManualOffline: () => void;
  onSelectChat: (chatId: string) => void;
  onStartOrOpenChat: (phone: string) => Promise<void>;
  onSendMessage: (chatId: string, text: string) => Promise<void>;
  onEndChat: (chatId: string) => Promise<void>;
  onOpenAddPicker: () => void;
}

function useDecryptedMessages(chat: ChatSession | null) {
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!chat) {
      setDecryptedMap({});
      return;
    }
    let cancelled = false;
    Promise.all(
      (chat.messages || []).map(async (m) => {
        const plain = await decryptChatText(chat.id, chat.participants, m);
        return [m.id, plain] as const;
      })
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      pairs.forEach(([id, txt]) => {
        next[id] = txt;
      });
      setDecryptedMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [chat]);

  return decryptedMap;
}

function renderTick(chat: ChatSession, m: ChatMessage, me: string) {
  if (m.senderPhone !== me) return null;
  const other = (chat.participants || []).find((p) => p !== me) || '';
  const seen = Number((chat.seenAt || {})[other] || 0) >= Number(m.createdAt || 0);
  return (
    <span
      className={`${seen ? 'text-sky-300' : 'text-emerald-100'} font-bold ml-1`}
      aria-label={seen ? 'দেখেছে' : 'পাঠানো হয়েছে'}
    >
      {seen ? '✓✓' : '✓'}
    </span>
  );
}

export const ChatFullView: React.FC<ChatWorkspaceProps> = ({
  currentUser,
  users,
  chats,
  activeChatId,
  manualOffline,
  isUserOnline,
  onToggleManualOffline,
  onSelectChat,
  onSendMessage,
  onEndChat,
  onOpenAddPicker,
}) => {
  const me = currentUser.phone;
  const activeChats = chats.filter((c) => c.status === 'active');
  const activeChat = activeChats.find((c) => c.id === activeChatId) || activeChats[0] || null;

  const [msgInput, setMsgInput] = useState('');
  const [privateShield, setPrivateShield] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const decryptedMap = useDecryptedMessages(activeChat);

  let activePartner: UserProfile | null = null;
  if (activeChat) {
    const partnerPhone = activeChat.participants.find((p) => p !== me) || '';
    activePartner =
      users.find((u) => u.phone === partnerPhone) || {
        uid: partnerPhone,
        name: partnerPhone,
        phone: partnerPhone,
        profession: '',
        location: '',
        sscBatch: '',
        profilePhoto: getAutoAvatar(),
      };
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat) return;
    const text = msgInput.trim();
    if (!text) return;
    setMsgInput('');
    await onSendMessage(activeChat.id, text);
  };

  return (
    <main className="max-w-2xl mx-auto px-4 py-5 flex-grow w-full space-y-4">
      <div className="clean-card p-4">
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-neutral-900">কথোপকথন</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <Lock className="w-3 h-3" /> AES-256 এনক্রিপ্টেড
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPrivateShield((v) => !v);
                setRevealedIds({});
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold transition ${
                privateShield
                  ? 'bg-neutral-900 border-neutral-900 text-white'
                  : 'bg-neutral-50 border-neutral-300 text-neutral-700 hover:bg-neutral-100'
              }`}
              title="প্রাইভেসি শিল্ড: মেসেজ স্ক্রিনে আড়াল থাকবে"
            >
              {privateShield ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{privateShield ? 'গোপন মোড চালু' : 'গোপন মোড'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleManualOffline}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold transition ${
                !manualOffline
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-neutral-100 border-neutral-300 text-neutral-600'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  !manualOffline ? 'bg-emerald-500' : 'bg-neutral-400'
                }`}
              />
              <span>{!manualOffline ? 'অনলাইন' : 'অফলাইন'}</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mb-3">
          বার্তাগুলো এনক্রিপ্টেড অবস্থায় সুরক্ষিত থাকে। নিষ্ক্রিয় থাকার ৩০ মিনিট পর কথোপকথন স্বয়ংক্রিয়ভাবে মুছে যাবে (শেষ ৩টি বার্তা থাকবে)।
        </p>

        <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={onOpenAddPicker}
            className="flex flex-col items-center gap-1.5 flex-shrink-0 group focus:outline-none"
          >
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-emerald-400 bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100 flex items-center justify-center transition">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-neutral-800">নতুন চ্যাট</span>
          </button>

          {activeChats.map((c) => {
            const pPhone = c.participants.find((p) => p !== me) || '';
            const pUser =
              users.find((u) => u.phone === pPhone) ||
              ({
                uid: pPhone,
                name: pPhone,
                phone: pPhone,
                profilePhoto: getAutoAvatar(),
              } as UserProfile);
            const isSelected = activeChat?.id === c.id;
            const hasUnread = c.unreadFor === me;
            const partnerLive = isUserOnline(pUser);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectChat(c.id)}
                className="flex flex-col items-center gap-1 flex-shrink-0 max-w-[74px] focus:outline-none"
              >
                <div className="relative">
                  <img
                    src={safeUrl(pUser.profilePhoto) || getAutoAvatar()}
                    alt={pUser.name}
                    referrerPolicy="no-referrer"
                    className={`w-14 h-14 rounded-full object-cover ${
                      isSelected
                        ? 'ring-2 ring-emerald-600 ring-offset-2'
                        : 'border-2 border-emerald-400'
                    }`}
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full ${
                      hasUnread ? 'bg-rose-500' : partnerLive ? 'bg-emerald-500' : 'bg-neutral-400'
                    } border-2 border-white`}
                  />
                </div>
                <span className="text-[11px] font-semibold text-neutral-800 truncate w-full text-center">
                  {pUser.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeChat && activePartner ? (
        <div className="clean-card overflow-hidden border-emerald-200">
          <div className="bg-emerald-50/80 px-4 py-3 border-b border-emerald-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex-shrink-0">
                <img
                  src={safeUrl(activePartner.profilePhoto) || getAutoAvatar()}
                  alt={activePartner.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-emerald-300"
                />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
                    isUserOnline(activePartner) ? 'bg-emerald-500' : 'bg-neutral-400'
                  } border-2 border-white`}
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-neutral-900 truncate flex items-center gap-1.5">
                  <span>{activePartner.name}</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0" />
                </h3>
                <p className="text-[11px] text-neutral-600 truncate">
                  {activePartner.profession}
                  {activePartner.location ? ` · ${activePartner.location}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onEndChat(activeChat.id)}
              className="bg-neutral-900 hover:bg-rose-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition"
            >
              End
            </button>
          </div>

          <div className="p-4 space-y-2.5 max-h-80 overflow-y-auto bg-neutral-50">
            {(activeChat.messages || []).length === 0 && (
              <p className="text-center text-xs text-neutral-400 py-8">
                বার্তা লিখে সুরক্ষিত কথোপকথন শুরু করুন...
              </p>
            )}
            {(activeChat.messages || []).map((m) => {
              const isMe = m.senderPhone === me;
              const plain = decryptedMap[m.id] ?? m.text ?? '...';
              const blurred = privateShield && !revealedIds[m.id];
              return (
                <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    onClick={() => {
                      if (privateShield) {
                        setRevealedIds((prev) => ({ ...prev, [m.id]: !prev[m.id] }));
                      }
                    }}
                    className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                      privateShield ? 'cursor-pointer' : ''
                    } ${
                      isMe
                        ? 'bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-white border border-neutral-200 text-neutral-900 rounded-bl-sm'
                    }`}
                  >
                    <p
                      className={`whitespace-pre-line break-words transition ${
                        blurred ? 'blur-sm select-none' : ''
                      }`}
                    >
                      {plain}
                    </p>
                    <span
                      className={`block text-[9px] mt-1 ${
                        isMe ? 'text-emerald-100 text-right' : 'text-neutral-400'
                      }`}
                    >
                      {timeAgo(m.createdAt)}
                      {renderTick(activeChat, m, me)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-neutral-200 flex gap-2">
            <input
              type="text"
              maxLength={1000}
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              placeholder="এনক্রিপ্টেড বার্তা লিখুন..."
              className="flex-grow px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-xs"
            />
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1"
            >
              <span>পাঠান</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <div className="clean-card p-8 text-center text-neutral-500 text-xs space-y-2">
          <p className="font-semibold text-neutral-700">
            উপরের বৃত্ত থেকে অ্যাক্টিভ কথোপকথন নির্বাচন করুন অথবা <strong>নতুন চ্যাট (+)</strong> চেপে শুরু করুন।
          </p>
        </div>
      )}
    </main>
  );
};

interface FloatingChatPopupProps {
  currentUser: UserProfile;
  users: UserProfile[];
  chats: ChatSession[];
  activeChatId: string | null;
  chatPopupOpen: boolean;
  manualOffline: boolean;
  isUserOnline: (u?: UserProfile) => boolean;
  onTogglePopup: () => void;
  onToggleManualOffline: () => void;
  onExpandFull: () => void;
  onSelectChat: (chatId: string) => void;
  onOpenAddPicker: () => void;
  onSendMessage: (chatId: string, text: string) => Promise<void>;
  onEndChat: (chatId: string) => Promise<void>;
}

export const FloatingChatPopup: React.FC<FloatingChatPopupProps> = ({
  currentUser,
  users,
  chats,
  activeChatId,
  chatPopupOpen,
  manualOffline,
  isUserOnline,
  onTogglePopup,
  onToggleManualOffline,
  onExpandFull,
  onSelectChat,
  onOpenAddPicker,
  onSendMessage,
  onEndChat,
}) => {
  const me = currentUser.phone;
  const activeChats = chats.filter((c) => c.status === 'active');
  const unreadChats = activeChats.filter((c) => c.unreadFor === me).length;
  const activeChat = activeChats.find((c) => c.id === activeChatId) || activeChats[0] || null;
  const [msgInput, setMsgInput] = useState('');
  const [privateShield, setPrivateShield] = useState(false);
  const decryptedMap = useDecryptedMessages(activeChat);

  if (!activeChats.length && !chatPopupOpen) return null;

  let activePartner: UserProfile | null = null;
  if (activeChat) {
    const pPhone = activeChat.participants.find((p) => p !== me) || '';
    activePartner =
      users.find((u) => u.phone === pPhone) || {
        uid: pPhone,
        name: pPhone,
        phone: pPhone,
        profession: '',
        location: '',
        sscBatch: '',
        profilePhoto: getAutoAvatar(),
      };
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat) return;
    const text = msgInput.trim();
    if (!text) return;
    setMsgInput('');
    await onSendMessage(activeChat.id, text);
  };

  return (
    <>
      {chatPopupOpen && (
        <div className="fixed bottom-20 right-4 sm:right-5 z-50 w-[340px] sm:w-[370px] max-w-[calc(100vw-2rem)] bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          <div className="bg-emerald-600 text-white px-3.5 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              <span className="font-bold text-xs">সুরক্ষিত কথোপকথন</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPrivateShield((v) => !v)}
                className="text-[10px] bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-lg font-bold"
                title="গোপন মোড"
              >
                {privateShield ? 'গোপন' : 'স্বাভাবিক'}
              </button>
              <button
                type="button"
                onClick={onToggleManualOffline}
                className="inline-flex items-center gap-1 text-[10px] bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-lg font-bold"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    manualOffline ? 'bg-neutral-400' : 'bg-emerald-300'
                  }`}
                />
                {manualOffline ? 'অফলাইন' : 'অনলাইন'}
              </button>
              <button
                type="button"
                onClick={onExpandFull}
                className="text-[11px] bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-lg font-semibold"
                title="পূর্ণ পেজে দেখুন"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onTogglePopup}
                className="w-6 h-6 rounded-full hover:bg-white/20 flex items-center justify-center"
                aria-label="বন্ধ করুন"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="px-3 py-2 bg-neutral-50 border-b border-neutral-200 flex items-center gap-2.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={onOpenAddPicker}
              className="flex flex-col items-center gap-0.5 flex-shrink-0"
            >
              <div className="w-10 h-10 rounded-full border-2 border-dashed border-emerald-500 bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-bold text-neutral-700">নতুন</span>
            </button>
            {activeChats.map((c) => {
              const pPhone = c.participants.find((p) => p !== me) || '';
              const pUser =
                users.find((u) => u.phone === pPhone) ||
                ({
                  uid: pPhone,
                  name: pPhone,
                  phone: pPhone,
                  profilePhoto: getAutoAvatar(),
                } as UserProfile);
              const isSelected = activeChat?.id === c.id;
              const hasUnread = c.unreadFor === me;
              const partnerLive = isUserOnline(pUser);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectChat(c.id)}
                  className="flex flex-col items-center gap-0.5 flex-shrink-0 max-w-[58px]"
                >
                  <div className="relative">
                    <img
                      src={safeUrl(pUser.profilePhoto) || getAutoAvatar()}
                      alt={pUser.name}
                      referrerPolicy="no-referrer"
                      className={`w-10 h-10 rounded-full object-cover ${
                        isSelected ? 'ring-2 ring-emerald-600' : 'border border-neutral-300'
                      }`}
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
                        hasUnread
                          ? 'bg-rose-500'
                          : partnerLive
                          ? 'bg-emerald-500'
                          : 'bg-neutral-400'
                      } border-2 border-white`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-neutral-800 truncate w-full text-center">
                    {pUser.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {activeChat && activePartner ? (
            <>
              <div className="px-3 py-2 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative flex-shrink-0">
                    <img
                      src={safeUrl(activePartner.profilePhoto) || getAutoAvatar()}
                      alt={activePartner.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-emerald-300"
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ${
                        isUserOnline(activePartner) ? 'bg-emerald-500' : 'bg-neutral-400'
                      } border border-white`}
                    />
                  </div>
                  <span className="text-xs font-bold text-neutral-900 truncate">
                    {activePartner.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onEndChat(activeChat.id)}
                  className="bg-neutral-900 hover:bg-rose-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold"
                >
                  End
                </button>
              </div>

              <div className="p-3 space-y-2 h-60 overflow-y-auto bg-neutral-50">
                {(activeChat.messages || []).length === 0 && (
                  <p className="text-center text-[11px] text-neutral-400 py-8">
                    বার্তা লিখে কথোপকথন শুরু করুন...
                  </p>
                )}
                {(activeChat.messages || []).map((m) => {
                  const isMe = m.senderPhone === me;
                  const plain = decryptedMap[m.id] ?? m.text ?? '...';
                  return (
                    <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] px-3 py-1.5 rounded-2xl text-xs leading-relaxed ${
                          isMe
                            ? 'bg-emerald-600 text-white rounded-br-sm'
                            : 'bg-white border border-neutral-200 text-neutral-900 rounded-bl-sm'
                        }`}
                      >
                        <p className={`whitespace-pre-line break-words ${privateShield ? 'blur-xs hover:blur-none transition' : ''}`}>
                          {plain}
                        </p>
                        <span
                          className={`block text-[9px] mt-0.5 ${
                            isMe ? 'text-emerald-100 text-right' : 'text-neutral-400'
                          }`}
                        >
                          {timeAgo(m.createdAt)}
                          {renderTick(activeChat, m, me)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="p-2.5 bg-white border-t border-neutral-200 flex gap-1.5">
                <input
                  type="text"
                  maxLength={1000}
                  value={msgInput}
                  onChange={(e) => setMsgInput(e.target.value)}
                  placeholder="এনক্রিপ্টেড বার্তা লিখুন..."
                  className="flex-grow px-3 py-1.5 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-xs"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold"
                >
                  পাঠান
                </button>
              </form>
            </>
          ) : (
            <div className="p-6 text-center text-xs text-neutral-500">
              কোনো অ্যাক্টিভ চ্যাট নেই। উপরে <strong>নতুন (+)</strong> চেপে চ্যাট শুরু করুন।
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onTogglePopup}
        aria-label="কথোপকথন খুলুন"
        title="কথোপকথন"
        className="fixed bottom-5 right-5 z-50 w-[52px] h-[52px] rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center transition active:scale-95"
      >
        {chatPopupOpen ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
        {!chatPopupOpen && unreadChats > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-neutral-900 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
            {bnNum(unreadChats)}
          </span>
        )}
      </button>
    </>
  );
};

interface AddChatPickerModalProps {
  open: boolean;
  currentUser: UserProfile;
  users: UserProfile[];
  isUserOnline: (u?: UserProfile) => boolean;
  onSelectUser: (phone: string) => void;
  onClose: () => void;
}

export const AddChatPickerModal: React.FC<AddChatPickerModalProps> = ({
  open,
  currentUser,
  users,
  isUserOnline,
  onSelectUser,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const q = query.trim().toLowerCase();
  const candidates = users.filter(
    (u) =>
      u.phone !== currentUser.phone &&
      (!q || [u.name, u.phone, u.location, u.profession].join(' ').toLowerCase().includes(q))
  );

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-emerald-200 w-full max-w-sm p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-emerald-900">নতুন চ্যাটের জন্য সদস্য নির্বাচন করুন</h3>
          <button type="button" onClick={onClose} className="text-neutral-500 hover:text-neutral-900">
            <X className="w-4 h-4" />
          </button>
        </div>
        <input
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="নাম বা নম্বর লিখে খুঁজুন..."
          className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 bg-white focus:border-emerald-600 focus:outline-none text-xs"
        />
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {candidates.length === 0 ? (
            <p className="text-center text-xs text-neutral-500 py-3">কোনো সদস্য পাওয়া যায়নি।</p>
          ) : (
            candidates.map((u) => (
              <div
                key={u.uid}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-neutral-200"
              >
                <div className="flex items-center gap-2.5 min-w-0">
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
                    <p className="font-bold text-xs text-neutral-900 truncate">{u.name}</p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {u.profession} · {u.location}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectUser(u.phone)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex-shrink-0"
                >
                  কথোপকথন
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
