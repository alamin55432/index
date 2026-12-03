import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth, db, serverTimestamp } from './firebase';
import type {
  BookmarkItem,
  ChatSession,
  LinkPreviewData,
  NotificationItem,
  PopupConfig,
  Post,
  StoryCard,
  TvChannelItem,
  TvProgramItem,
  UsefulSiteItem,
  UserProfile,
  ViewType,
} from './types';
import {
  bnNum,
  CACHE_KEY,
  EDITOR_EMAIL,
  getAutoAvatar,
  getCardSyncMs,
  getTodayKeyBD,
  MAX_ACTIVE_CHATS,
  MAX_SAVED_POSTS,
  STORY_DEFAULTS,
  validStory,
} from './utils/bengali';
import { encryptChatText } from './utils/crypto';
import { fetchLatestNewsStory, fetchQuranAndHadithUpdates } from './utils/stories';
import { Navbar } from './components/Navbar';
import { LoginView, SignupView } from './components/AuthViews';
import { StoryBanner } from './components/StoryBanner';
import { CreatePostBox } from './components/CreatePostBox';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { AddChatPickerModal, ChatFullView, FloatingChatPopup } from './components/ChatViews';
import {
  FloatingMiniPlayer,
  OpenWindowView,
  resolveActiveScheduleState,
} from './components/OpenWindowView';
import { EditorPanelView } from './components/EditorPanelView';
import { AdFreeLinkModal } from './components/AdFreeLinkModal';
import {
  AllMembersView,
  EditPostModal,
  NotificationsView,
  PostModal,
  TagView,
  WelcomePopup,
} from './components/CommonModals';

const OFFLINE_KEY = 'boithokkhana_manual_offline';
const UI_KEY = 'boithokkhana_ui_state';
const RESTORABLE_VIEWS: ViewType[] = [
  'feed',
  'chat',
  'open_window',
  'notifications',
  'profile',
  'all_members',
  'editor_panel',
];

const CHAT_IDLE_MS = 30 * 60 * 1000;
const CHAT_KEEP_LAST = 3;

function parseLoginId(v: string): { email?: string; phone?: string } | null {
  const s = v.trim().replace(/\s+/g, '');
  if (s.includes('@')) return { email: s.toLowerCase() };
  const m = s.match(/^(?:\+?880|0)?(1[0-9]{9})$/);
  return m ? { phone: m[1] } : null;
}

async function lookupEmailByPhone(rawPhone: string): Promise<string | null> {
  try {
    const d = await db.collection('phones').doc('880' + rawPhone).get();
    return d.exists ? (d.data()?.email as string) || null : null;
  } catch {
    return null;
  }
}

function getChatIdForPair(p1: string, p2: string): string {
  return 'chat_' + [p1, p2].sort().map((p) => p.replace('+', '')).join('_');
}

function chatLastActivity(c: ChatSession): number {
  const m = c.messages || [];
  const last = m[m.length - 1];
  return Number((last && last.createdAt) || c.updatedAt || c.createdAt || 0);
}

interface PromptState {
  title: string;
  placeholder?: string;
  type?: string;
  defaultValue?: string;
  confirmLabel?: string;
  resolve: (val: string | null) => void;
}

interface ConfirmState {
  message: string;
  confirmLabel?: string;
  resolve: (val: boolean) => void;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [adminIds, setAdminIds] = useState<Set<string>>(new Set());
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [postLimit, setPostLimit] = useState(15);
  const [postsMore, setPostsMore] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [chatPopupOpen, setChatPopupOpen] = useState(false);
  const [showAddChatPicker, setShowAddChatPicker] = useState(false);

  const [stories, setStories] = useState<StoryCard[]>(() => {
    const base = STORY_DEFAULTS.map((x) => ({ ...x }));
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.items) && cached.items.length === 5) {
        cached.items.forEach((item: StoryCard, idx: number) => {
          if (validStory(item, idx)) {
            base[idx] = { ...STORY_DEFAULTS[idx], ...item };
          }
        });
      }
    } catch {
      // ignore
    }
    return base;
  });
  const [otherUpdatedAt, setOtherUpdatedAt] = useState<number>(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return cached?.otherUpdatedAt || 0;
    } catch {
      return 0;
    }
  });
  const [newsUpdatedAt, setNewsUpdatedAt] = useState<number>(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return cached?.newsUpdatedAt || 0;
    } catch {
      return 0;
    }
  });

  const [popupConfig, setPopupConfig] = useState<PopupConfig | null>(null);
  const [popupDismissedId, setPopupDismissedId] = useState<string | null>(null);

  const [tvSchedulesByDate, setTvSchedulesByDate] = useState<Record<string, TvProgramItem[]>>({});
  const [tvStartByDate, setTvStartByDate] = useState<Record<string, string>>({});
  const [tvChannels, setTvChannels] = useState<TvChannelItem[]>([]);
  const [usefulSites, setUsefulSites] = useState<UsefulSiteItem[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [tvMini, setTvMini] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tvMini') === '1';
    } catch {
      return false;
    }
  });

  const [currentView, setCurrentView] = useState<ViewType>('login');
  const [viewingProfilePhone, setViewingProfilePhone] = useState<string | null>(null);
  const [viewTag, setViewTag] = useState('');
  const [activeModalPostId, setActiveModalPostId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [activeLinkModalUrl, setActiveLinkModalUrl] = useState<string | null>(null);

  const [manualOffline, setManualOffline] = useState<boolean>(() => {
    try {
      return localStorage.getItem(OFFLINE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const [promptState, setPromptState] = useState<PromptState | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const signingUpRef = useRef(false);
  const storyBusyRef = useRef(false);
  const newsBusyRef = useRef(false);
  const chatTrimBusyRef = useRef(false);
  const manualOfflineRef = useRef(manualOffline);
  manualOfflineRef.current = manualOffline;

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const showPromptModal = useCallback(
    (opts: {
      title: string;
      placeholder?: string;
      type?: string;
      defaultValue?: string;
      confirmLabel?: string;
    }): Promise<string | null> => {
      return new Promise((resolve) => {
        setPromptInput(opts.defaultValue || '');
        setPromptState({ ...opts, resolve });
      });
    },
    []
  );

  const showConfirmModal = useCallback(
    (message: string, confirmLabel = 'হ্যাঁ, নিশ্চিত'): Promise<boolean> => {
      return new Promise((resolve) => {
        setConfirmState({ message, confirmLabel, resolve });
      });
    },
    []
  );

  const isUserOnline = useCallback(
    (u?: UserProfile) => {
      if (!u) return false;
      if (currentUser && u.phone === currentUser.phone) return !manualOffline;
      const lastSeen = Number(u.lastSeen || 0);
      return Boolean(u.isOnline) && Date.now() - lastSeen < 3 * 60 * 1000;
    },
    [currentUser, manualOffline]
  );

  const updateMyPresence = useCallback(
    async (online = true) => {
      if (!auth.currentUser) return;
      const effectiveOnline = manualOfflineRef.current ? false : online;
      await db
        .collection('users')
        .doc(auth.currentUser.uid)
        .set(
          {
            isOnline: effectiveOnline,
            lastSeen: Date.now(),
          },
          { merge: true }
        )
        .catch(() => {});
    },
    []
  );

  const toggleManualOffline = useCallback(() => {
    setManualOffline((prev) => {
      const next = !prev;
      manualOfflineRef.current = next;
      try {
        localStorage.setItem(OFFLINE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      updateMyPresence(true);
      showToast(next ? 'আপনি এখন অফলাইন (ধূসর)' : 'আপনি এখন অনলাইন (সবুজ)');
      return next;
    });
  }, [showToast, updateMyPresence]);

  // Save UI view state in sessionStorage
  useEffect(() => {
    if (!currentUser || !RESTORABLE_VIEWS.includes(currentView)) return;
    try {
      sessionStorage.setItem(
        UI_KEY,
        JSON.stringify({
          v: currentView,
          p: currentView === 'profile' ? viewingProfilePhone : null,
          c: activeChatId,
          ch: activeChannelId,
        })
      );
    } catch {
      // ignore
    }
  }, [currentUser, currentView, viewingProfilePhone, activeChatId, activeChannelId]);

  // Sync local stories cache
  useEffect(() => {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          items: stories,
          otherUpdatedAt,
          newsUpdatedAt,
        })
      );
    } catch {
      // ignore
    }
  }, [stories, otherUpdatedAt, newsUpdatedAt]);

  // Presence heartbeat & visibility
  useEffect(() => {
    if (!currentUser) return;
    const iv = setInterval(() => {
      if (document.visibilityState === 'visible' && !manualOfflineRef.current) {
        updateMyPresence(true);
      }
    }, 60 * 1000);
    const onVis = () => {
      updateMyPresence(document.visibilityState === 'visible');
    };
    const onUnload = () => {
      if (auth.currentUser) {
        db.collection('users')
          .doc(auth.currentUser.uid)
          .set({ isOnline: false, lastSeen: Date.now() }, { merge: true })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [currentUser?.uid, updateMyPresence]);

  // News & Quran/Hadith auto-refresh
  const refreshNewsEveryHour = useCallback(
    async (force = false) => {
      if (!auth.currentUser || newsBusyRef.current) return;
      if (stories[4]?.mode === 'manual') {
        if (force) showToast('সংবাদ কার্ড এখন ম্যানুয়াল মোডে আছে।', true);
        return;
      }
      if (!force && Date.now() - newsUpdatedAt < getCardSyncMs(stories, 4)) return;
      newsBusyRef.current = true;
      try {
        const res = await fetchLatestNewsStory();
        if (!res) {
          if (force) showToast('এই মুহূর্তে কোনো সোর্স থেকে সংবাদ আনা যায়নি।', true);
          return;
        }
        const now = Date.now();
        setStories((prev) => {
          const next = [...prev];
          next[4] = { ...prev[4], ...res.card };
          if (currentUser?.isEditor) {
            db.collection('config')
              .doc('stories')
              .set(
                {
                  items: next,
                  newsUpdatedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              )
              .catch(() => {});
          }
          return next;
        });
        setNewsUpdatedAt(now);
        if (force) showToast('সর্বশেষ সংবাদ আপডেট হয়েছে!');
      } finally {
        newsBusyRef.current = false;
      }
    },
    [stories, newsUpdatedAt, currentUser?.isEditor, showToast]
  );

  const refreshOtherStories = useCallback(
    async (force = false) => {
      if (!auth.currentUser || storyBusyRef.current) return;
      const skipAyah = stories[1]?.mode === 'manual';
      const skipHadith = stories[2]?.mode === 'manual';
      if (skipAyah && skipHadith) {
        if (force) showToast('কুরআন ও হাদিস কার্ড এখন ম্যানুয়াল মোডে আছে।', true);
        return;
      }
      const minSyncMs = Math.min(getCardSyncMs(stories, 1), getCardSyncMs(stories, 2));
      if (!force && Date.now() - otherUpdatedAt < minSyncMs) return;
      storyBusyRef.current = true;
      try {
        const slot = force ? Math.floor(Date.now() / 1000) : Math.floor(Date.now() / minSyncMs);
        const res = await fetchQuranAndHadithUpdates(slot, skipAyah, skipHadith);
        if (!res.ayahText && !res.hadithText) {
          if (force) showToast('এই মুহূর্তে কুরআন/হাদিস আনা যায়নি।', true);
          return;
        }
        const now = Date.now();
        setStories((prev) => {
          const next = prev.map((x) => ({ ...x }));
          if (res.ayahText) next[1] = { ...next[1], id: 'st2', title: 'আজকের কুরআন আয়াত', text: res.ayahText };
          if (res.hadithText) next[2] = { ...next[2], id: 'st3', title: 'আজকের হাদিস', text: res.hadithText };
          if (currentUser?.isEditor) {
            db.collection('config')
              .doc('stories')
              .set(
                {
                  items: next,
                  otherUpdatedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              )
              .catch(() => {});
          }
          return next;
        });
        setOtherUpdatedAt(now);
        if (force) showToast('কুরআন ও হাদিস আপডেট হয়েছে!');
      } finally {
        storyBusyRef.current = false;
      }
    },
    [stories, otherUpdatedAt, currentUser?.isEditor, showToast]
  );

  // Firebase Auth & Firestore listeners
  useEffect(() => {
    let unsubs: Array<() => void> = [];
    let postsUnsub: (() => void) | null = null;
    let notifUnsub: (() => void) | null = null;
    let chatsUnsub: (() => void) | null = null;

    const clearAllListeners = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
      if (postsUnsub) {
        postsUnsub();
        postsUnsub = null;
      }
      if (notifUnsub) {
        notifUnsub();
        notifUnsub = null;
      }
      if (chatsUnsub) {
        chatsUnsub();
        chatsUnsub = null;
      }
    };

    const authUnsub = auth.onAuthStateChanged(async (fbUser) => {
      clearAllListeners();
      if (!fbUser) {
        setCurrentUser(null);
        setNotifications([]);
        setChats([]);
        setPopupDismissedId(null);
        setAuthReady(true);
        setCurrentView((prev) => (prev === 'signup' ? 'signup' : 'login'));
        return;
      }

      try {
        const pd = await db.collection('pending').doc(fbUser.uid).get();
        if (pd.exists) {
          const d = pd.data() as any;
          const b = db.batch();
          b.set(db.collection('phones').doc(d.phone.replace('+', '')), {
            uid: fbUser.uid,
            email: fbUser.email,
          });
          b.set(db.collection('users').doc(fbUser.uid), d.profile);
          b.delete(db.collection('pending').doc(fbUser.uid));
          await b.commit();
        }
      } catch {
        // ignore
      }

      setPopupDismissedId(null);

      unsubs.push(
        db.collection('admins').onSnapshot((snap) => {
          setAdminIds(new Set(snap.docs.map((d) => d.id)));
        })
      );

      unsubs.push(
        db.collection('users').onSnapshot((snap) => {
          const list = snap.docs.map((d) => d.data() as UserProfile);
          setUsers(list);
          const meDoc = list.find((u) => u.uid === fbUser.uid);
          if (!meDoc && !signingUpRef.current && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
            const emailMatch = (fbUser.email || '').toLowerCase() === EDITOR_EMAIL;
            if (emailMatch) {
              const editorProfile: UserProfile = {
                uid: fbUser.uid,
                name: 'প্রধান সম্পাদক',
                phone: '+8801700000000',
                profession: 'সম্পাদক',
                location: 'ঢাকা',
                sscBatch: '2015',
                profilePhoto: getAutoAvatar(),
                isOnline: true,
                lastSeen: Date.now(),
                isEditor: true,
              };
              db.collection('users').doc(fbUser.uid).set(editorProfile, { merge: true }).catch(() => {});
              db.collection('admins')
                .doc(fbUser.uid)
                .set({ email: EDITOR_EMAIL, role: 'editor' }, { merge: true })
                .catch(() => {});
            } else {
              auth.signOut().catch(() => {});
            }
          }
        })
      );

      unsubs.push(
        db
          .collection('config')
          .doc('stories')
          .onSnapshot((d) => {
            if (d.exists && Array.isArray(d.data()?.items)) {
              const cloudItems = d.data()!.items as StoryCard[];
              setStories((prev) => {
                const next = prev.map((x) => ({ ...x }));
                cloudItems.forEach((item, idx) => {
                  if (idx < 5 && validStory(item, idx)) {
                    next[idx] = { ...STORY_DEFAULTS[idx], ...item };
                  }
                });
                return next;
              });
              const nTs = d.data()?.newsUpdatedAt || d.data()?.updatedAt;
              const oTs = d.data()?.otherUpdatedAt || d.data()?.updatedAt;
              if (nTs?.toMillis) setNewsUpdatedAt(nTs.toMillis());
              if (oTs?.toMillis) setOtherUpdatedAt(oTs.toMillis());
            }
          })
      );

      unsubs.push(
        db
          .collection('config')
          .doc('popup')
          .onSnapshot((d) => {
            setPopupConfig(d.exists ? (d.data() as PopupConfig) : null);
          })
      );

      unsubs.push(
        db
          .collection('config')
          .doc('television')
          .onSnapshot((d) => {
            const raw = d.exists ? (d.data() as any) : {};
            const byDate: Record<string, TvProgramItem[]> =
              raw && typeof raw.byDate === 'object' && raw.byDate !== null ? { ...raw.byDate } : {};
            const dayKey = getTodayKeyBD();
            if (Array.isArray(raw.items) && raw.items.length > 0 && !Array.isArray(byDate[dayKey])) {
              byDate[dayKey] = raw.items;
            }
            setTvSchedulesByDate(byDate);
            setTvStartByDate(
              raw && typeof raw.startByDate === 'object' && raw.startByDate !== null
                ? { ...raw.startByDate }
                : {}
            );
            setTvChannels(Array.isArray(raw.channels) ? raw.channels : []);
            setUsefulSites(Array.isArray(raw.usefulSites) ? raw.usefulSites : []);
          })
      );

      return () => {
        clearAllListeners();
      };
    });

    return () => {
      authUnsub();
      clearAllListeners();
    };
  }, []);

  // Derive currentUser whenever users or adminIds updates
  useEffect(() => {
    const fbUser = auth.currentUser;
    if (!fbUser || users.length === 0) return;
    const me = users.find((u) => u.uid === fbUser.uid);
    if (!me) return;
    const emailMatchEditor = (fbUser.email || '').toLowerCase() === EDITOR_EMAIL;
    const isEditor = adminIds.has(fbUser.uid) || emailMatchEditor;
    const firstAuth = !currentUser;
    setCurrentUser({
      ...me,
      email: fbUser.email || undefined,
      isEditor,
    });
    if (firstAuth) {
      setAuthReady(true);
      if (currentView === 'login' || currentView === 'signup') {
        try {
          const ui = JSON.parse(sessionStorage.getItem(UI_KEY) || 'null') || {};
          let v: ViewType = RESTORABLE_VIEWS.includes(ui.v) ? ui.v : 'feed';
          if (v === 'profile' && !ui.p) v = 'feed';
          setCurrentView(v);
          if (v === 'profile') setViewingProfilePhone(ui.p);
          if (ui.c) setActiveChatId(ui.c);
          if (ui.ch) setActiveChannelId(ui.ch);
        } catch {
          setCurrentView('feed');
        }
      }
      updateMyPresence(true);
    }
  }, [users, adminIds]);

  // Posts listener (depends on postLimit and auth)
  useEffect(() => {
    if (!currentUser) return;
    const unsub = db
      .collection('posts')
      .orderBy('createdAt', 'desc')
      .limit(postLimit)
      .onSnapshot((snap) => {
        setPostsMore(snap.docs.length >= postLimit);
        setPosts(snap.docs.map((d) => d.data() as Post));
      });
    return () => unsub();
  }, [currentUser?.uid, postLimit]);

  // Notifications & Chats listeners
  useEffect(() => {
    if (!currentUser?.phone) return;
    const phone = currentUser.phone;
    const nUnsub = db
      .collection('notifications')
      .where('recipientPhone', '==', phone)
      .onSnapshot((snap) => {
        setNotifications(
          snap.docs
            .map((d) => d.data() as NotificationItem)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        );
      });
    const cUnsub = db
      .collection('chats')
      .where('participants', 'array-contains', phone)
      .onSnapshot((snap) => {
        setChats(
          snap.docs
            .map((d) => d.data() as ChatSession)
            .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
        );
      });
    return () => {
      nUnsub();
      cUnsub();
    };
  }, [currentUser?.phone]);

  // Initial story auto-refresh check
  useEffect(() => {
    if (!currentUser) return;
    refreshNewsEveryHour(false);
    refreshOtherStories(false);
  }, [currentUser?.uid]);

  // Chat idle 30-min cleanup & seen tracking
  const markActiveChatSeen = useCallback(
    async (chatId: string) => {
      if (!currentUser || !chatId || document.visibilityState !== 'visible') return;
      const c = chats.find((x) => x.id === chatId);
      if (!c || c.status !== 'active') return;
      const me = currentUser.phone;
      const msgs = c.messages || [];
      const last = msgs[msgs.length - 1];
      const upd: Record<string, any> = {};
      if (c.unreadFor === me) upd.unreadFor = '';
      if (
        last &&
        last.senderPhone !== me &&
        Number((c.seenAt || {})[me] || 0) < Number(last.createdAt || 0)
      ) {
        upd.seenAt = { [me]: Date.now() };
      }
      if (Object.keys(upd).length) {
        await db.collection('chats').doc(chatId).set(upd, { merge: true }).catch(() => {});
      }
    },
    [currentUser, chats]
  );

  useEffect(() => {
    if ((currentView === 'chat' || chatPopupOpen) && activeChatId) {
      markActiveChatSeen(activeChatId);
    }
  }, [currentView, chatPopupOpen, activeChatId, chats, markActiveChatSeen]);

  useEffect(() => {
    if (!currentUser) return;
    const trimChats = async () => {
      if (chatTrimBusyRef.current) return;
      const now = Date.now();
      const due = chats.filter((c) => {
        const isIdle = now - chatLastActivity(c) >= CHAT_IDLE_MS;
        const hasMoreThanThree = (c.messages || []).length > CHAT_KEEP_LAST;
        return isIdle && (c.status === 'active' || hasMoreThanThree);
      });
      if (!due.length) return;
      chatTrimBusyRef.current = true;
      try {
        for (const c of due) {
          const ref = db.collection('chats').doc(c.id);
          await db
            .runTransaction(async (tx) => {
              const snap = await tx.get(ref);
              if (!snap.exists) return;
              const d = snap.data() as ChatSession;
              const msgs = d.messages || [];
              if (Date.now() - chatLastActivity(d) < CHAT_IDLE_MS) return;
              tx.update(ref, {
                messages: msgs.slice(-CHAT_KEEP_LAST),
                status: 'expired',
                unreadFor: '',
              });
            })
            .catch(() => {});
        }
      } finally {
        chatTrimBusyRef.current = false;
      }
    };
    trimChats();
    const iv = setInterval(trimChats, 30 * 1000);
    return () => clearInterval(iv);
  }, [currentUser, chats]);

  // Auth Handlers
  const handleLogin = async (identifier: string, password: string) => {
    const id = parseLoginId(identifier);
    if (!id) {
      showToast('সঠিক ইমেইল বা মোবাইল নম্বর দিন!', true);
      return;
    }
    try {
      const email = id.email || (id.phone ? await lookupEmailByPhone(id.phone) : null);
      if (!email) {
        showToast('এই মোবাইল নম্বরে কোনো একাউন্ট পাওয়া যায়নি!', true);
        return;
      }
      await auth.signInWithEmailAndPassword(email, password);
    } catch (e: any) {
      const code = e?.code;
      const msgMap: Record<string, string> = {
        'auth/too-many-requests': 'অনেকবার ভুল চেষ্টা হয়েছে, কিছুক্ষণ পরে আবার চেষ্টা করুন।',
        'auth/network-request-failed': 'ইন্টারনেট সংযোগ পরীক্ষা করুন।',
        'auth/user-disabled': 'এই একাউন্টটি বন্ধ করা আছে।',
      };
      showToast(msgMap[code] || 'ইমেইল/মোবাইল অথবা পাসওয়ার্ড ভুল হয়েছে!', true);
    }
  };

  const handleSignup = async (payload: {
    name: string;
    email: string;
    password: string;
    rawPhone: string;
    profession: string;
    sscBatch: string;
    location: string;
  }) => {
    const email = payload.email.trim().toLowerCase();
    const rawPhone = payload.rawPhone.trim();
    const sscBatch = payload.sscBatch.trim();
    if (!email) {
      showToast('ইমেইল আবশ্যক!', true);
      return;
    }
    if (payload.password.length < 6) {
      showToast('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে!', true);
      return;
    }
    if (!/^1[0-9]{9}$/.test(rawPhone)) {
      showToast('মোবাইল নম্বর 1 দিয়ে শুরু ১০ ডিজিটের হতে হবে!', true);
      return;
    }
    if (!/^[0-9]{4}$/.test(sscBatch)) {
      showToast('এসএসসি ব্যাচ ৪ ডিজিটের হতে হবে!', true);
      return;
    }
    signingUpRef.current = true;
    try {
      if (await lookupEmailByPhone(rawPhone)) {
        showToast('এই মোবাইল নম্বরে ইতিমধ্যে একটি আইডি আছে!', true);
        return;
      }
      const phone = '+880' + rawPhone;
      const cred = await auth.createUserWithEmailAndPassword(email, payload.password);
      const uid = cred.user!.uid;
      const profile: UserProfile = {
        uid,
        name: payload.name.trim(),
        phone,
        profession: payload.profession.trim(),
        location: payload.location.trim(),
        sscBatch,
        profilePhoto: getAutoAvatar(),
        isOnline: true,
        lastSeen: Date.now(),
        savedPosts: [],
        bookmarks: [],
      };
      const batch = db.batch();
      batch.set(db.collection('phones').doc(phone.replace('+', '')), { uid, email });
      batch.set(db.collection('users').doc(uid), profile);
      await batch.commit();

      const nid = 'n_' + Date.now();
      await db
        .collection('notifications')
        .doc(nid)
        .set({
          id: nid,
          recipientPhone: phone,
          text: 'বৈঠকখানা পরিবারে আপনাকে স্বাগতম!',
          isRead: false,
          isEditorBroadcast: false,
          date: 'এইমাত্র',
          createdAt: Date.now(),
        })
        .catch(() => {});

      showToast('একাউন্ট তৈরি সফল হয়েছে!');
    } catch (e: any) {
      const msgMap: Record<string, string> = {
        'auth/email-already-in-use': 'এই ইমেইল ইতিমধ্যে ব্যবহৃত হয়েছে!',
        'auth/invalid-email': 'সঠিক ইমেইল ঠিকানা দিন!',
        'auth/weak-password': 'পাসওয়ার্ড আরও শক্তিশালী দিন!',
      };
      showToast(msgMap[e?.code] || 'একাউন্ট তৈরি করা যায়নি, আবার চেষ্টা করুন।', true);
    } finally {
      signingUpRef.current = false;
    }
  };

  const handleForgotPassword = async () => {
    const raw = await showPromptModal({
      title: 'পাসওয়ার্ড রিসেট',
      placeholder: 'আপনার ইমেইল বা মোবাইল নম্বর দিন',
      confirmLabel: 'লিংক পাঠান',
    });
    if (!raw) return;
    const id = parseLoginId(raw);
    if (!id) {
      showToast('সঠিক ইমেইল বা মোবাইল নম্বর দিন!', true);
      return;
    }
    const email = id.email || (id.phone ? await lookupEmailByPhone(id.phone) : null);
    if (email) {
      await auth.sendPasswordResetEmail(email).catch(() => {});
    }
    showToast('একাউন্ট থাকলে ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।');
  };

  const handleLogout = async () => {
    if (auth.currentUser) {
      await db
        .collection('users')
        .doc(auth.currentUser.uid)
        .set({ isOnline: false, lastSeen: Date.now() }, { merge: true })
        .catch(() => {});
    }
    await auth.signOut().catch(() => {});
    setCurrentUser(null);
    setCurrentView('login');
  };

  // Post CRUD & Save Handlers
  const handleCreatePost = async (
    content: string,
    linkOrMedia: string,
    linkPreview: LinkPreviewData | null
  ) => {
    if (!currentUser) return;
    const newPost: Post = {
      id: 'p_' + Date.now(),
      authorPhone: currentUser.phone,
      authorName: currentUser.name,
      authorProfession: currentUser.profession,
      authorAvatar: currentUser.profilePhoto,
      content,
      image: linkOrMedia,
      linkPreview: linkPreview || null,
      date: 'এইমাত্র',
      createdAt: Date.now(),
      reactions: { Masaallah: [], 'Dua Roilo': [], Innalillah: [] },
      comments: [],
    };
    await db.collection('posts').doc(newPost.id).set(newPost);
    showToast('পোস্ট প্রকাশিত হয়েছে!');
  };

  const handleSaveEditedPost = async (postId: string, content: string, image: string) => {
    if (!content && !image) {
      showToast('পোস্ট ফাঁকা রাখা যাবে না!', true);
      return;
    }
    await db
      .collection('posts')
      .doc(postId)
      .set({ content, image, editedAt: Date.now() }, { merge: true });
    setEditingPost(null);
    showToast('পোস্ট আপডেট হয়েছে!');
  };

  const handleDeletePost = async (postId: string) => {
    if (!(await showConfirmModal('আপনি কি নিশ্চিত এই পোস্টটি ডিলিট করতে চান?', 'ডিলিট করুন'))) return;
    if (activeModalPostId === postId) setActiveModalPostId(null);
    await db.collection('posts').doc(postId).delete();
    showToast('পোস্ট ডিলিট করা হয়েছে।');
  };

  const handleToggleSavePost = async (postId: string) => {
    if (!currentUser) return;
    const existing = currentUser.savedPosts || [];
    let next: string[];
    if (existing.includes(postId)) {
      next = existing.filter((id) => id !== postId);
      showToast('সংরক্ষিত পোস্ট থেকে বাদ দেওয়া হয়েছে।');
    } else {
      if (existing.length >= MAX_SAVED_POSTS) {
        showToast('সর্বোচ্চ ৩টি পোস্ট সংরক্ষণ করা যাবে! নতুন পোস্ট সেভ করতে আগের একটি বাদ দিন।', true);
        return;
      }
      next = [postId, ...existing];
      showToast(`পোস্ট সংরক্ষণ করা হয়েছে (${bnNum(next.length)}/৩)!`);
    }
    await db.collection('users').doc(currentUser.uid).set({ savedPosts: next }, { merge: true });
  };

  const handleToggleReaction = async (postId: string, reactionType: string) => {
    if (!currentUser) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const reactions: Record<string, string[]> = {
      Masaallah: [...(post.reactions?.Masaallah || [])],
      'Dua Roilo': [...(post.reactions?.['Dua Roilo'] || [])],
      Innalillah: [...(post.reactions?.Innalillah || [])],
    };
    const already = (reactions[reactionType] || []).includes(currentUser.phone);
    Object.keys(reactions).forEach((k) => {
      reactions[k] = reactions[k].filter((ph) => ph !== currentUser.phone);
    });
    if (!already) reactions[reactionType].push(currentUser.phone);
    await db.collection('posts').doc(postId).set({ reactions }, { merge: true });
  };

  const pushMentionNotifications = async (post: Post, text: string, skipPhones: string[]) => {
    if (!currentUser || !text.includes('@')) return;
    const now = Date.now();
    const batch = db.batch();
    let i = 0;
    users.forEach((u) => {
      if (
        u.name &&
        text.includes('@' + u.name.trim()) &&
        u.phone !== currentUser.phone &&
        !skipPhones.includes(u.phone)
      ) {
        const nid = `n_${now}_m${i++}`;
        batch.set(db.collection('notifications').doc(nid), {
          id: nid,
          recipientPhone: u.phone,
          postId: post.id,
          text: `${currentUser.name} আপনাকে মন্তব্যে ট্যাগ করেছেন।`,
          isRead: false,
          isEditorBroadcast: false,
          date: 'এইমাত্র',
          createdAt: now,
        });
      }
    });
    if (i > 0) await batch.commit().catch(() => {});
  };

  const handleAddComment = async (postId: string, text: string) => {
    if (!currentUser) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const nextComments = [
      ...(post.comments || []),
      {
        id: 'c_' + Date.now(),
        authorPhone: currentUser.phone,
        authorName: currentUser.name,
        text,
        createdAt: Date.now(),
      },
    ];
    await db.collection('posts').doc(postId).set({ comments: nextComments }, { merge: true });

    const skip: string[] = [];
    if (post.authorPhone !== currentUser.phone) {
      skip.push(post.authorPhone);
      const nid = 'n_' + Date.now();
      await db
        .collection('notifications')
        .doc(nid)
        .set({
          id: nid,
          recipientPhone: post.authorPhone,
          postId: post.id,
          text: `${currentUser.name} আপনার পোস্টে মন্তব্য করেছেন।`,
          isRead: false,
          isEditorBroadcast: false,
          date: 'এইমাত্র',
          createdAt: Date.now(),
        })
        .catch(() => {});
    }
    await pushMentionNotifications(post, text, skip);
  };

  const handleEditComment = async (postId: string, commentId: string, currentText: string) => {
    const v = await showPromptModal({
      title: 'মন্তব্য এডিট করুন',
      defaultValue: currentText,
      confirmLabel: 'সংরক্ষণ',
    });
    if (v === null) return;
    const text = v.trim();
    if (!text) {
      showToast('মন্তব্য খালি রাখা যাবে না!', true);
      return;
    }
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const nextComments = (post.comments || []).map((c) =>
      c.id === commentId ? { ...c, text, editedAt: Date.now() } : c
    );
    await db.collection('posts').doc(postId).set({ comments: nextComments }, { merge: true });
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!currentUser?.isEditor) return;
    if (!(await showConfirmModal('মন্তব্যটি মুছে ফেলবেন?', 'মুছুন'))) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const nextComments = (post.comments || []).filter((c) => c.id !== commentId);
    await db.collection('posts').doc(postId).set({ comments: nextComments }, { merge: true });
  };

  const handleAddReply = async (postId: string, commentId: string, text: string) => {
    if (!currentUser) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    let targetAuthor = '';
    const nextComments = (post.comments || []).map((c) => {
      if (c.id !== commentId) return c;
      targetAuthor = c.authorPhone;
      const replies = [
        ...(Array.isArray(c.replies) ? c.replies : []),
        {
          id: 'r_' + Date.now(),
          authorPhone: currentUser.phone,
          authorName: currentUser.name,
          text,
          createdAt: Date.now(),
        },
      ];
      return { ...c, replies };
    });
    await db.collection('posts').doc(postId).set({ comments: nextComments }, { merge: true });

    const skip: string[] = [];
    if (targetAuthor && targetAuthor !== currentUser.phone) {
      skip.push(targetAuthor);
      const nid = 'n_' + Date.now();
      await db
        .collection('notifications')
        .doc(nid)
        .set({
          id: nid,
          recipientPhone: targetAuthor,
          postId: post.id,
          text: `${currentUser.name} আপনার মন্তব্যের উত্তর দিয়েছেন।`,
          isRead: false,
          isEditorBroadcast: false,
          date: 'এইমাত্র',
          createdAt: Date.now(),
        })
        .catch(() => {});
    }
    await pushMentionNotifications(post, text, skip);
  };

  const handleEditReply = async (
    postId: string,
    commentId: string,
    replyId: string,
    currentText: string
  ) => {
    const v = await showPromptModal({
      title: 'রিপ্লাই এডিট করুন',
      defaultValue: currentText,
      confirmLabel: 'সংরক্ষণ',
    });
    if (v === null) return;
    const text = v.trim();
    if (!text) {
      showToast('রিপ্লাই খালি রাখা যাবে না!', true);
      return;
    }
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const nextComments = (post.comments || []).map((c) => {
      if (c.id !== commentId) return c;
      const replies = (c.replies || []).map((r) =>
        r.id === replyId ? { ...r, text, editedAt: Date.now() } : r
      );
      return { ...c, replies };
    });
    await db.collection('posts').doc(postId).set({ comments: nextComments }, { merge: true });
  };

  // Profile update (includes photo upload + optional email change)
  const handleUpdateProfile = async (payload: {
    name: string;
    profession: string;
    location: string;
    sscBatch: string;
    profilePhoto: string;
    newEmail?: string;
    currentPasswordForEmail?: string;
  }): Promise<boolean> => {
    if (!currentUser || !auth.currentUser) return false;
    if (!/^[0-9]{4}$/.test(payload.sscBatch)) {
      showToast('এসএসসি ব্যাচ ৪ ডিজিটের হতে হবে!', true);
      return false;
    }
    if (!payload.profession) {
      showToast('পেশা লিখুন!', true);
      return false;
    }

    if (payload.newEmail) {
      if (!payload.newEmail.includes('@')) {
        showToast('সঠিক ইমেইল ঠিকানা দিন!', true);
        return false;
      }
      try {
        await auth.signInWithEmailAndPassword(
          auth.currentUser.email || '',
          payload.currentPasswordForEmail || ''
        );
      } catch {
        showToast('ইমেইল পরিবর্তনের জন্য বর্তমান পাসওয়ার্ড সঠিক নয়!', true);
        return false;
      }
      try {
        await auth.currentUser.updateEmail(payload.newEmail);
        await db
          .collection('phones')
          .doc(currentUser.phone.replace('+', ''))
          .set({ uid: currentUser.uid, email: payload.newEmail }, { merge: true })
          .catch(() => {});
      } catch (e: any) {
        if (e?.code === 'auth/operation-not-allowed' && auth.currentUser.verifyBeforeUpdateEmail) {
          await auth.currentUser.verifyBeforeUpdateEmail(payload.newEmail).catch(() => {});
          showToast('নতুন ইমেইলে একটি নিশ্চিতকরণ লিংক পাঠানো হয়েছে।');
        } else {
          showToast('ইমেইল পরিবর্তন করা যায়নি।', true);
          return false;
        }
      }
    }

    await db
      .collection('users')
      .doc(currentUser.uid)
      .set(
        {
          name: payload.name,
          profession: payload.profession,
          location: payload.location,
          sscBatch: payload.sscBatch,
          profilePhoto: payload.profilePhoto,
        },
        { merge: true }
      );
    showToast('প্রোফাইল আপডেট হয়েছে!');
    return true;
  };

  const handleChangePassword = async () => {
    if (!auth.currentUser?.email) return;
    const cur = await showPromptModal({
      title: 'বর্তমান পাসওয়ার্ড দিন',
      placeholder: '••••••••',
      type: 'password',
      confirmLabel: 'পরবর্তী',
    });
    if (!cur) return;
    try {
      await auth.signInWithEmailAndPassword(auth.currentUser.email, cur);
    } catch {
      showToast('বর্তমান পাসওয়ার্ড ভুল!', true);
      return;
    }
    const npRaw = await showPromptModal({
      title: 'নতুন পাসওয়ার্ড দিন (কমপক্ষে ৬ অক্ষর)',
      placeholder: '••••••',
      type: 'password',
      confirmLabel: 'পরিবর্তন করুন',
    });
    const np = (npRaw || '').trim();
    if (np.length < 6) {
      if (np) showToast('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন!', true);
      return;
    }
    try {
      await auth.currentUser.updatePassword(np);
      showToast('পাসওয়ার্ড পরিবর্তন হয়েছে!');
    } catch {
      showToast('পাসওয়ার্ড পরিবর্তন করা যায়নি।', true);
    }
  };

  // Encrypted Chat Actions
  const handleStartOrOpenChat = async (targetPhone: string) => {
    if (!currentUser || targetPhone === currentUser.phone) return;
    const me = currentUser.phone;
    const chatId = getChatIdForPair(me, targetPhone);
    let existing = chats.find((c) => c.id === chatId);
    if (!existing) {
      const doc = await db.collection('chats').doc(chatId).get().catch(() => null);
      if (doc && doc.exists) existing = doc.data() as ChatSession;
    }

    if (existing && existing.status === 'active') {
      setActiveChatId(chatId);
      setShowAddChatPicker(false);
      if (currentView !== 'chat') setChatPopupOpen(true);
      await markActiveChatSeen(chatId);
      return;
    }

    const myActive = chats.filter((c) => c.status === 'active');
    if (myActive.length >= MAX_ACTIVE_CHATS) {
      showToast('আপনার ইতিমধ্যে ৩টি কথোপকথন চালু আছে! নতুন শুরু করতে আগের একটি End করুন।', true);
      return;
    }

    try {
      const targetSnap = await db
        .collection('chats')
        .where('participants', 'array-contains', targetPhone)
        .get();
      const targetActiveCount = targetSnap.docs
        .map((d) => d.data() as ChatSession)
        .filter((c) => c.id !== chatId && c.status === 'active').length;
      if (targetActiveCount >= MAX_ACTIVE_CHATS) {
        const nid = `n_wait_${targetPhone.replace('+', '')}_${me.replace('+', '')}`;
        await db
          .collection('notifications')
          .doc(nid)
          .set({
            id: nid,
            recipientPhone: targetPhone,
            text: `${currentUser.name} আপনাকে মেসেজ করতে চাচ্ছেন।`,
            isRead: false,
            isEditorBroadcast: false,
            date: 'এইমাত্র',
            createdAt: Date.now(),
          })
          .catch(() => {});
        showToast('এই সদস্য এখন অন্য ৩টি কথোপকথনে ব্যস্ত আছেন। তাঁকে জানানো হয়েছে।', true);
        return;
      }
    } catch {
      // ignore
    }

    const now = Date.now();
    await db.collection('chats').doc(chatId).set({
      id: chatId,
      participants: [me, targetPhone].sort(),
      status: 'active',
      initiatorPhone: me,
      createdAt: now,
      updatedAt: now,
      unreadFor: '',
      messages: [],
    });
    setActiveChatId(chatId);
    setShowAddChatPicker(false);
    if (currentView !== 'chat') setChatPopupOpen(true);
  };

  const handleSendChatMessage = async (chatId: string, plainText: string) => {
    if (!currentUser) return;
    const c = chats.find((x) => x.id === chatId);
    if (!c) return;
    const me = currentUser.phone;
    const targetPhone = c.participants.find((p) => p !== me) || '';

    if (c.status !== 'active') {
      const myActive = chats.filter((x) => x.status === 'active');
      if (myActive.length >= MAX_ACTIVE_CHATS) {
        showToast('আপনার ইতিমধ্যে ৩টি কথোপকথন চালু আছে!', true);
        return;
      }
    }

    const now = Date.now();
    const encrypted = await encryptChatText(chatId, c.participants, plainText);
    const msgObj = {
      id: 'm_' + now,
      senderPhone: me,
      senderName: currentUser.name,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      v: encrypted.v,
      createdAt: now,
    };

    const updatePayload: Record<string, any> = {
      status: 'active',
      messages: [...(c.messages || []), msgObj],
      updatedAt: now,
      unreadFor: targetPhone,
    };
    if (c.status !== 'active') {
      updatePayload.initiatorPhone = me;
      updatePayload.createdAt = now;
    }
    await db.collection('chats').doc(chatId).set(updatePayload, { merge: true });
  };

  const handleEndChat = async (chatId: string) => {
    if (!(await showConfirmModal('কথোপকথনটি End করলে সম্পূর্ণ হিস্ট্রি মুছে যাবে। নিশ্চিত?', 'End করুন'))) {
      return;
    }
    await db
      .collection('chats')
      .doc(chatId)
      .delete()
      .catch(() => {
        db.collection('chats')
          .doc(chatId)
          .set({ status: 'empty', messages: [], unreadFor: '' }, { merge: true })
          .catch(() => {});
      });
    if (activeChatId === chatId) setActiveChatId(null);
    showToast('কথোপকথন বন্ধ ও হিস্ট্রি মুছে ফেলা হয়েছে।');
  };

  // Mini player context when navigating away from খোলা জানালা
  const activeMiniMedia = useMemo(() => {
    if (!tvMini || currentView === 'open_window') return null;
    if (activeChannelId) {
      const ch = tvChannels.find((c) => c.id === activeChannelId);
      if (ch) {
        return {
          title: ch.name,
          mediaUrl: ch.streamUrl,
          programKey: `ch_${ch.id}_${ch.streamUrl}`,
          startSec: 0,
        };
      }
    }
    const sched = resolveActiveScheduleState(tvSchedulesByDate, tvStartByDate, null);
    if (sched.mode === 'playing' && sched.playingIdx >= 0) {
      const entry = sched.timeline[sched.playingIdx];
      return {
        title: entry.item.description || 'বৈঠকখানা',
        mediaUrl: entry.item.link,
        programKey: `prog_${sched.key}_${entry.idx}_${entry.item.id}`,
        startSec: Math.floor(sched.offsetMs / 1000),
      };
    }
    return null;
  }, [tvMini, currentView, activeChannelId, tvChannels, tvSchedulesByDate, tvStartByDate]);

  const switchView = (view: ViewType) => {
    setCurrentView(view);
    setActiveModalPostId(null);
    if (view !== 'profile') setViewingProfilePhone(null);
    if (!tvMini && view !== 'open_window') setActiveChannelId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-neutral-500 text-sm">
        লোড হচ্ছে...
      </div>
    );
  }

  const unreadNotifs = currentUser
    ? notifications.filter((n) => n.recipientPhone === currentUser.phone && !n.isRead).length
    : 0;
  const unreadChats = currentUser
    ? chats.filter((c) => c.status === 'active' && c.unreadFor === currentUser.phone).length
    : 0;
  const activeModalPost = activeModalPostId ? posts.find((p) => p.id === activeModalPostId) || null : null;

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900">
      {!currentUser ? (
        currentView === 'signup' ? (
          <SignupView onSignup={handleSignup} onGoLogin={() => setCurrentView('login')} />
        ) : (
          <LoginView
            onLogin={handleLogin}
            onForgotPassword={handleForgotPassword}
            onGoSignup={() => setCurrentView('signup')}
          />
        )
      ) : (
        <>
          <Navbar
            currentUser={currentUser}
            currentView={currentView}
            unreadNotifications={unreadNotifs}
            unreadChats={unreadChats}
            isMeOnline={isUserOnline(currentUser)}
            onSwitchView={switchView}
            onViewMyProfile={() => {
              setViewingProfilePhone(currentUser.phone);
              setCurrentView('profile');
            }}
            onLogout={handleLogout}
          />

          {currentView === 'feed' && (
            <main className="max-w-2xl mx-auto px-4 py-5 flex-grow w-full space-y-4">
              <StoryBanner
                stories={stories}
                newsUpdatedAt={newsUpdatedAt}
                onOpenLink={(u) => setActiveLinkModalUrl(u)}
              />

              <CreatePostBox
                currentUser={currentUser}
                isMeOnline={isUserOnline(currentUser)}
                onCreatePost={handleCreatePost}
              />

              <div className="space-y-4">
                {posts.length === 0 ? (
                  <p className="text-center text-neutral-500 py-10 text-sm">এখনো কোনো পোস্ট নেই।</p>
                ) : (
                  posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      users={users}
                      isSaved={(currentUser.savedPosts || []).includes(post.id)}
                      onToggleSave={handleToggleSavePost}
                      onViewProfile={(phone) => {
                        setViewingProfilePhone(phone);
                        setCurrentView('profile');
                      }}
                      onOpenTag={(tag) => {
                        setViewTag(tag);
                        setCurrentView('tag');
                      }}
                      onOpenPostModal={(pid) => setActiveModalPostId(pid)}
                      onOpenLink={(u) => setActiveLinkModalUrl(u)}
                      onEditPost={(p) => setEditingPost(p)}
                      onDeletePost={handleDeletePost}
                      onToggleReaction={handleToggleReaction}
                      onAddComment={handleAddComment}
                      onEditComment={handleEditComment}
                      onDeleteComment={handleDeleteComment}
                      onAddReply={handleAddReply}
                      onEditReply={handleEditReply}
                      isUserOnline={isUserOnline}
                    />
                  ))
                )}
                {postsMore && (
                  <button
                    type="button"
                    onClick={() => setPostLimit((l) => l + 15)}
                    className="w-full py-2.5 rounded-xl bg-white border border-neutral-200 text-neutral-800 text-xs font-bold hover:bg-emerald-50 transition"
                  >
                    আরও পোস্ট দেখুন
                  </button>
                )}
              </div>
            </main>
          )}

          {currentView === 'profile' && (
            <ProfileView
              targetPhone={viewingProfilePhone}
              currentUser={currentUser}
              users={users}
              posts={posts}
              isUserOnline={isUserOnline}
              onStartChat={handleStartOrOpenChat}
              onOpenChatPage={() => switchView('chat')}
              onCreatePost={handleCreatePost}
              onUpdateProfile={handleUpdateProfile}
              onChangePassword={handleChangePassword}
              onAdminDeleteUser={async (phone) => {
                if (
                  !(await showConfirmModal(
                    `এই ইউজার (${phone}) এবং তার পোস্ট মুছে ফেলবেন?`,
                    'ইউজার ডিলিট'
                  ))
                )
                  return;
                db.collection('phones').doc(phone.replace('+', '')).delete().catch(() => {});
                const targetU = users.find((u) => u.phone === phone);
                if (targetU) await db.collection('users').doc(targetU.uid).delete().catch(() => {});
                const uPosts = posts.filter((p) => p.authorPhone === phone);
                await Promise.all(uPosts.map((p) => db.collection('posts').doc(p.id).delete().catch(() => {})));
                switchView('all_members');
              }}
              onToggleSavePost={handleToggleSavePost}
              onViewProfile={(phone) => {
                setViewingProfilePhone(phone);
                setCurrentView('profile');
              }}
              onOpenTag={(tag) => {
                setViewTag(tag);
                setCurrentView('tag');
              }}
              onOpenPostModal={(pid) => setActiveModalPostId(pid)}
              onOpenLink={(u) => setActiveLinkModalUrl(u)}
              onEditPost={(p) => setEditingPost(p)}
              onDeletePost={handleDeletePost}
              onToggleReaction={handleToggleReaction}
              onAddComment={handleAddComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
              onAddReply={handleAddReply}
              onEditReply={handleEditReply}
            />
          )}

          {currentView === 'chat' && (
            <ChatFullView
              currentUser={currentUser}
              users={users}
              chats={chats}
              activeChatId={activeChatId}
              manualOffline={manualOffline}
              isUserOnline={isUserOnline}
              onToggleManualOffline={toggleManualOffline}
              onSelectChat={(cid) => setActiveChatId(cid)}
              onStartOrOpenChat={handleStartOrOpenChat}
              onSendMessage={handleSendChatMessage}
              onEndChat={handleEndChat}
              onOpenAddPicker={() => setShowAddChatPicker(true)}
            />
          )}

          {currentView === 'open_window' && (
            <OpenWindowView
              currentUser={currentUser}
              tvSchedulesByDate={tvSchedulesByDate}
              tvStartByDate={tvStartByDate}
              tvChannels={tvChannels}
              usefulSites={usefulSites}
              activeChannelId={activeChannelId}
              tvMini={tvMini}
              onSelectChannel={(cid) => setActiveChannelId(cid)}
              onToggleMini={() => {
                setTvMini((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('tvMini', next ? '1' : '0');
                  } catch {
                    // ignore
                  }
                  showToast(
                    next
                      ? 'ছোট উইন্ডো চালু: অন্য পেজে গেলেও ভিডিও ছোট হয়ে চলবে।'
                      : 'ছোট উইন্ডো বন্ধ করা হয়েছে।'
                  );
                  return next;
                });
              }}
              onOpenLink={(u) => setActiveLinkModalUrl(u)}
              onSaveBookmarks={async (bookmarks: BookmarkItem[]) => {
                await db.collection('users').doc(currentUser.uid).set({ bookmarks }, { merge: true });
              }}
              onShowToast={showToast}
            />
          )}

          {currentView === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              onClearAll={async () => {
                const batch = db.batch();
                notifications.forEach((n) => batch.delete(db.collection('notifications').doc(n.id)));
                await batch.commit();
              }}
              onMarkAsRead={async (id) => {
                await db.collection('notifications').doc(id).set({ isRead: true }, { merge: true });
              }}
              onMarkAsReadAndOpen={async (id, postId) => {
                await db.collection('notifications').doc(id).set({ isRead: true }, { merge: true });
                setActiveModalPostId(postId);
              }}
              onDeleteNotification={async (id) => {
                await db.collection('notifications').doc(id).delete();
              }}
            />
          )}

          {currentView === 'all_members' && (
            <AllMembersView
              currentUser={currentUser}
              users={users}
              isUserOnline={isUserOnline}
              onViewProfile={(phone) => {
                setViewingProfilePhone(phone);
                setCurrentView('profile');
              }}
              onStartChat={handleStartOrOpenChat}
            />
          )}

          {currentView === 'editor_panel' && currentUser.isEditor && (
            <EditorPanelView
              users={users}
              posts={posts}
              stories={stories}
              newsUpdatedAt={newsUpdatedAt}
              otherUpdatedAt={otherUpdatedAt}
              popupConfig={popupConfig}
              tvSchedulesByDate={tvSchedulesByDate}
              tvStartByDate={tvStartByDate}
              tvChannels={tvChannels}
              usefulSites={usefulSites}
              isUserOnline={isUserOnline}
              onViewProfile={(phone) => {
                setViewingProfilePhone(phone);
                setCurrentView('profile');
              }}
              onAdminDeleteUser={async (phone) => {
                if (
                  !(await showConfirmModal(
                    `এই ইউজার (${phone}) এবং তার পোস্ট মুছে ফেলবেন?`,
                    'ইউজার ডিলিট'
                  ))
                )
                  return;
                db.collection('phones').doc(phone.replace('+', '')).delete().catch(() => {});
                const targetU = users.find((u) => u.phone === phone);
                if (targetU) await db.collection('users').doc(targetU.uid).delete().catch(() => {});
                const uPosts = posts.filter((p) => p.authorPhone === phone);
                await Promise.all(uPosts.map((p) => db.collection('posts').doc(p.id).delete().catch(() => {})));
                showToast('ইউজার মুছে ফেলা হয়েছে।');
              }}
              onSaveTvSchedules={async (byDate, startByDate) => {
                const dayKey = getTodayKeyBD();
                const todayItems = Array.isArray(byDate[dayKey]) ? byDate[dayKey] : [];
                await db.collection('config').doc('television').set(
                  {
                    byDate,
                    startByDate,
                    items: todayItems,
                    updatedAt: serverTimestamp(),
                  },
                  { merge: true }
                );
              }}
              onSaveChannels={async (channels) => {
                await db.collection('config').doc('television').set(
                  { channels, updatedAt: serverTimestamp() },
                  { merge: true }
                );
              }}
              onSaveUsefulSites={async (sites) => {
                await db.collection('config').doc('television').set(
                  { usefulSites: sites, updatedAt: serverTimestamp() },
                  { merge: true }
                );
              }}
              onSavePopupConfig={async (cfg) => {
                await db.collection('config').doc('popup').set(cfg);
                setPopupDismissedId(null);
                showToast(cfg.active ? 'পেজ ভিত্তিক পপআপ সেভ ও চালু হয়েছে!' : 'পপআপ বন্ধ করা হয়েছে।');
              }}
              onPreviewPopup={() => {
                setPopupDismissedId(null);
                const tp = popupConfig?.targetPage as ViewType | undefined;
                if (tp && tp !== ('all' as any)) setCurrentView(tp);
              }}
              onBroadcastNotification={async (target, text) => {
                const batch = db.batch();
                const now = Date.now();
                if (target === 'ALL') {
                  users.forEach((u) => {
                    const id = `nb_${now}_${u.phone}`;
                    batch.set(db.collection('notifications').doc(id), {
                      id,
                      recipientPhone: u.phone,
                      text,
                      isRead: false,
                      isEditorBroadcast: true,
                      date: 'এইমাত্র',
                      createdAt: now,
                    });
                  });
                } else {
                  const id = `nb_${now}`;
                  batch.set(db.collection('notifications').doc(id), {
                    id,
                    recipientPhone: target,
                    text,
                    isRead: false,
                    isEditorBroadcast: true,
                    date: 'এইমাত্র',
                    createdAt: now,
                  });
                }
                await batch.commit();
                showToast('বিজ্ঞপ্তি পাঠানো হয়েছে!');
              }}
              onSaveStoryCard={async (idx, card) => {
                const next = [...stories];
                if (card.mode === 'manual') {
                  if (!card.title || !card.text) {
                    showToast('ম্যানুয়াল কার্ডে শিরোনাম ও লেখা দুটোই দিন!', true);
                    return;
                  }
                  next[idx] = card;
                } else {
                  next[idx] = { ...STORY_DEFAULTS[idx], syncHours: card.syncHours };
                }
                setStories(next);
                await db.collection('config').doc('stories').set(
                  { items: next, updatedAt: serverTimestamp() },
                  { merge: true }
                );
                showToast('কার্ড সংরক্ষণ হয়েছে।');
                if (card.mode !== 'manual') {
                  if (idx === 4) refreshNewsEveryHour(true);
                  else if (idx === 1 || idx === 2) refreshOtherStories(true);
                }
              }}
              onRefreshNews={() => refreshNewsEveryHour(true)}
              onRefreshQuranHadith={() => refreshOtherStories(true)}
              onShowToast={showToast}
            />
          )}

          {currentView === 'tag' && (
            <TagView
              tag={viewTag}
              posts={posts}
              postsMore={postsMore}
              onLoadMore={() => setPostLimit((l) => l + 15)}
              onBack={() => switchView('feed')}
              currentUser={currentUser}
              users={users}
              isUserOnline={isUserOnline}
              onToggleSave={handleToggleSavePost}
              onViewProfile={(phone) => {
                setViewingProfilePhone(phone);
                setCurrentView('profile');
              }}
              onOpenTag={(tag) => {
                setViewTag(tag);
                setCurrentView('tag');
              }}
              onOpenPostModal={(pid) => setActiveModalPostId(pid)}
              onOpenLink={(u) => setActiveLinkModalUrl(u)}
              onEditPost={(p) => setEditingPost(p)}
              onDeletePost={handleDeletePost}
              onToggleReaction={handleToggleReaction}
              onAddComment={handleAddComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
              onAddReply={handleAddReply}
              onEditReply={handleEditReply}
            />
          )}

          {/* Floating Chat Button & Popup */}
          {currentView !== 'chat' && (
            <FloatingChatPopup
              currentUser={currentUser}
              users={users}
              chats={chats}
              activeChatId={activeChatId}
              chatPopupOpen={chatPopupOpen}
              manualOffline={manualOffline}
              isUserOnline={isUserOnline}
              onTogglePopup={() => setChatPopupOpen((v) => !v)}
              onToggleManualOffline={toggleManualOffline}
              onExpandFull={() => {
                setChatPopupOpen(false);
                switchView('chat');
              }}
              onSelectChat={(cid) => setActiveChatId(cid)}
              onOpenAddPicker={() => setShowAddChatPicker(true)}
              onSendMessage={handleSendChatMessage}
              onEndChat={handleEndChat}
            />
          )}

          {/* Floating Mini Video Window */}
          {activeMiniMedia && (
            <FloatingMiniPlayer
              visible={true}
              title={activeMiniMedia.title}
              mediaUrl={activeMiniMedia.mediaUrl}
              programKey={activeMiniMedia.programKey}
              startSec={activeMiniMedia.startSec}
              onExpand={() => switchView('open_window')}
              onClose={() => {
                setTvMini(false);
                try {
                  localStorage.setItem('tvMini', '0');
                } catch {
                  // ignore
                }
              }}
            />
          )}

          <AddChatPickerModal
            open={showAddChatPicker}
            currentUser={currentUser}
            users={users}
            isUserOnline={isUserOnline}
            onSelectUser={handleStartOrOpenChat}
            onClose={() => setShowAddChatPicker(false)}
          />

          <PostModal
            post={activeModalPost}
            currentUser={currentUser}
            users={users}
            isUserOnline={isUserOnline}
            onClose={() => setActiveModalPostId(null)}
            onToggleSave={handleToggleSavePost}
            onViewProfile={(phone) => {
              setViewingProfilePhone(phone);
              setCurrentView('profile');
            }}
            onOpenTag={(tag) => {
              setViewTag(tag);
              setCurrentView('tag');
            }}
            onOpenLink={(u) => setActiveLinkModalUrl(u)}
            onEditPost={(p) => setEditingPost(p)}
            onDeletePost={handleDeletePost}
            onToggleReaction={handleToggleReaction}
            onAddComment={handleAddComment}
            onEditComment={handleEditComment}
            onDeleteComment={handleDeleteComment}
            onAddReply={handleAddReply}
            onEditReply={handleEditReply}
          />

          <EditPostModal
            post={editingPost}
            onClose={() => setEditingPost(null)}
            onSave={handleSaveEditedPost}
          />

          <WelcomePopup
            popupConfig={popupConfig}
            currentView={currentView}
            dismissedId={popupDismissedId}
            onDismiss={(id) => setPopupDismissedId(id)}
          />
        </>
      )}

      {/* Ad-Free In-App Link Viewer Modal */}
      <AdFreeLinkModal url={activeLinkModalUrl} onClose={() => setActiveLinkModalUrl(null)} />

      {/* Custom Prompt Modal */}
      {promptState && (
        <div
          className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-[95] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              promptState.resolve(null);
              setPromptState(null);
            }
          }}
        >
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-sm w-full p-5 shadow-xl">
            <h3 className="text-base font-bold text-neutral-900 mb-3">{promptState.title}</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                promptState.resolve(promptInput);
                setPromptState(null);
              }}
            >
              <input
                type={promptState.type || 'text'}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder={promptState.placeholder || ''}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm mb-4"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    promptState.resolve(null);
                    setPromptState(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {promptState.confirmLabel || 'সংরক্ষণ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirm Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-[95] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              confirmState.resolve(false);
              setConfirmState(null);
            }
          }}
        >
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-sm w-full p-5 shadow-xl">
            <p className="text-sm font-semibold text-neutral-800 mb-4 leading-relaxed">
              {confirmState.message}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
                className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold"
              >
                না
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
                className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold"
              >
                {confirmState.confirmLabel || 'হ্যাঁ, নিশ্চিত'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg border ${
            toast.isError
              ? 'bg-neutral-900 text-white border-rose-500'
              : 'bg-neutral-900 text-emerald-100 border-emerald-700'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
