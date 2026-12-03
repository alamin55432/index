export type ViewType =
  | 'login'
  | 'signup'
  | 'feed'
  | 'chat'
  | 'open_window'
  | 'notifications'
  | 'profile'
  | 'all_members'
  | 'editor_panel'
  | 'tag';

export type OpenWindowTab = 'television' | 'sites' | 'bookmarks';

export interface BookmarkItem {
  id: string;
  name: string;
  url: string;
  createdAt?: number;
}

export interface UsefulSiteItem {
  id: string;
  name: string;
  url: string;
  description?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  phone: string;
  profession: string;
  location: string;
  sscBatch: string;
  profilePhoto: string;
  isOnline?: boolean;
  lastSeen?: number;
  isEditor?: boolean;
  email?: string;
  savedPosts?: string[];
  bookmarks?: BookmarkItem[];
}

export interface LinkPreviewData {
  url: string;
  domain: string;
  title: string;
  description: string;
  image: string;
  siteName: string;
  favicon: string;
}

export interface ReaderBlock {
  type: 'h' | 'p' | 'li' | 'quote';
  text: string;
}

export interface AdFreeReaderData extends LinkPreviewData {
  blocks: ReaderBlock[];
  unavailable?: boolean;
}

export interface PostReply {
  id: string;
  authorPhone: string;
  authorName: string;
  text: string;
  createdAt?: number;
  editedAt?: number;
  legacy?: boolean;
}

export interface PostComment {
  id: string;
  authorPhone: string;
  authorName: string;
  text: string;
  createdAt?: number;
  editedAt?: number;
  replies?: PostReply[];
  ownerReply?: { text: string };
}

export interface Post {
  id: string;
  authorPhone: string;
  authorName: string;
  authorProfession: string;
  authorAvatar: string;
  content: string;
  image?: string;
  linkPreview?: LinkPreviewData | null;
  date?: string;
  createdAt: number;
  editedAt?: number;
  reactions?: Record<string, string[]>;
  comments?: PostComment[];
}

export interface NotificationItem {
  id: string;
  recipientPhone: string;
  postId?: string;
  text: string;
  isRead: boolean;
  isEditorBroadcast?: boolean;
  date?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  senderPhone: string;
  senderName: string;
  text?: string;
  ciphertext?: string;
  iv?: string;
  v?: number;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  participants: string[];
  status: 'active' | 'expired' | 'empty';
  initiatorPhone?: string;
  createdAt: number;
  updatedAt: number;
  unreadFor?: string;
  seenAt?: Record<string, number>;
  messages: ChatMessage[];
}

export interface NewsItem {
  t: string;
  u: string;
  s: string;
  d: number;
}

export interface StoryCard {
  id: string;
  title: string;
  text: string;
  syncHours?: number;
  mode?: 'auto' | 'manual';
  news?: NewsItem[];
}

export interface TvProgramItem {
  id: string;
  dateKey: string;
  description: string;
  subtitle?: string;
  duration: number;
  durationSec?: number;
  link: string;
  manualStart?: string;
  manualEnd?: string;
}

export interface TvChannelItem {
  id: string;
  name: string;
  logoUrl: string;
  streamUrl: string;
}

export interface PopupConfig {
  title?: string;
  targetPage?: string;
  image?: string;
  text?: string;
  duration?: number;
  active?: boolean;
  updatedAt?: string;
}
