import React, { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  Bell,
  ChevronDown,
  LogOut,
  MessageCircle,
  SlidersHorizontal,
  User,
  Users,
} from 'lucide-react';
import type { UserProfile, ViewType } from '../types';
import { bnNum, getAutoAvatar, safeUrl } from '../utils/bengali';

interface NavbarProps {
  currentUser: UserProfile;
  currentView: ViewType;
  unreadNotifications: number;
  unreadChats: number;
  isMeOnline: boolean;
  onSwitchView: (view: ViewType) => void;
  onViewMyProfile: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  currentView,
  unreadNotifications,
  unreadChats,
  isMeOnline,
  onSwitchView,
  onViewMyProfile,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, []);

  return (
    <header className="bg-white border-b border-neutral-200 sticky top-0 z-40">
      <div className="max-w-3xl mx-auto px-4 py-3 flex justify-between items-center gap-4">
        <button
          type="button"
          onClick={() => onSwitchView('feed')}
          className="cursor-pointer flex items-center gap-2.5 focus:outline-none whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-base">
            বৈ
          </span>
          <span className="text-xl font-bold text-neutral-900 tracking-tight">বৈঠকখানা</span>
        </button>

        <div className="flex items-center space-x-2 sm:space-x-4 text-sm font-medium">
          <button
            type="button"
            onClick={() => onSwitchView('chat')}
            className={`px-3 py-1.5 rounded-xl relative flex items-center space-x-1.5 transition whitespace-nowrap shrink-0 ${
              currentView === 'chat'
                ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">কথোপকথন</span>
            {unreadChats > 0 && (
              <span className="bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums">
                {bnNum(unreadChats)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSwitchView('notifications')}
            className={`px-3 py-1.5 rounded-xl relative flex items-center space-x-1.5 transition whitespace-nowrap shrink-0 ${
              currentView === 'notifications'
                ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span className="hidden sm:inline">বিজ্ঞপ্তি</span>
            {unreadNotifications > 0 && (
              <span className="bg-neutral-900 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums">
                {bnNum(unreadNotifications)}
              </span>
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              className="flex items-center space-x-1.5 focus:outline-none p-1 rounded-full hover:bg-neutral-100 relative"
              aria-label="মেনু"
            >
              <div className="relative">
                <img
                  src={safeUrl(currentUser.profilePhoto) || getAutoAvatar()}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full border border-emerald-300 object-cover bg-white"
                />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${
                    isMeOnline ? 'bg-emerald-500' : 'bg-neutral-400'
                  } border-2 border-white`}
                />
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-600 mr-0.5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white text-neutral-800 rounded-2xl shadow-xl py-1.5 border border-neutral-200 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onViewMyProfile();
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-emerald-50 hover:text-emerald-800 flex items-center space-x-2 text-xs font-semibold"
                >
                  <User className="w-3.5 h-3.5 text-emerald-600" />
                  <span>প্রোফাইল</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSwitchView('open_window');
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-emerald-50 hover:text-emerald-800 flex items-center space-x-2 text-xs font-semibold"
                >
                  <AppWindow className="w-3.5 h-3.5 text-emerald-600" />
                  <span>খোলা জানালা</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSwitchView('all_members');
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-emerald-50 hover:text-emerald-800 flex items-center space-x-2 text-xs font-semibold"
                >
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  <span>সকল সদস্য</span>
                </button>
                {currentUser.isEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSwitchView('editor_panel');
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-emerald-50 hover:text-emerald-800 flex items-center space-x-2 text-xs font-semibold border-t border-neutral-100"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-900" />
                    <span>অ্যাডমিন প্যানেল</span>
                  </button>
                )}
                <div className="border-t border-neutral-100 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-neutral-100 text-neutral-700 flex items-center space-x-2 text-xs font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5 text-neutral-500" />
                  <span>লগ আউট</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
