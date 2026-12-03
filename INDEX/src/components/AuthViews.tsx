import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';

interface LoginViewProps {
  onLogin: (identifier: string, password: string) => Promise<void>;
  onForgotPassword: () => void;
  onGoSignup: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onForgotPassword,
  onGoSignup,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onLogin(identifier, password);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-200 p-8 shadow-sm">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold text-xl mx-auto mb-3">
            বৈ
          </div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-1">বৈঠকখানা</h1>
          <p className="text-neutral-500 text-xs">সহজ ও পরিচ্ছন্ন বাংলা সামাজিক মাধ্যম</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              ইমেইল বা মোবাইল নম্বর
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="ইমেইল বা মোবাইল নম্বর"
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">পাসওয়ার্ড</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                aria-label={showPass ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition text-sm"
          >
            {loading ? 'লগ ইন হচ্ছে...' : 'লগ ইন করুন'}
          </button>
        </form>
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-emerald-700">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>সুরক্ষিত ও এনক্রিপ্টেড প্রমাণীকরণ</span>
        </div>
        <div className="flex justify-between items-center mt-5 text-xs">
          <button
            type="button"
            onClick={onForgotPassword}
            className="text-neutral-600 hover:text-neutral-900 hover:underline font-medium"
          >
            পাসওয়ার্ড ভুলে গেছেন?
          </button>
          <button
            type="button"
            onClick={onGoSignup}
            className="text-emerald-700 font-bold hover:underline"
          >
            নতুন একাউন্ট খুলুন
          </button>
        </div>
      </div>
    </div>
  );
};

interface SignupViewProps {
  onSignup: (payload: {
    name: string;
    email: string;
    password: string;
    rawPhone: string;
    profession: string;
    sscBatch: string;
    location: string;
  }) => Promise<void>;
  onGoLogin: () => void;
}

export const SignupView: React.FC<SignupViewProps> = ({ onSignup, onGoLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rawPhone, setRawPhone] = useState('');
  const [profession, setProfession] = useState('');
  const [sscBatch, setSscBatch] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSignup({
        name,
        email,
        password,
        rawPhone,
        profession,
        sscBatch,
        location,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4 py-10">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-neutral-200 p-7 shadow-sm">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-neutral-900 mb-1">নতুন একাউন্ট তৈরি করুন</h1>
          <p className="text-neutral-500 text-xs">কোনো ইমেইল ভেরিফিকেশন ছাড়াই সরাসরি যুক্ত হোন</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">পূর্ণ নাম</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="আপনার পূর্ণ নাম"
              className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">ইমেইল</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2 pr-9 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                মোবাইল (+880 এর পর ১০ ডিজিট)
              </label>
              <div className="flex">
                <span className="inline-flex items-center px-2.5 rounded-l-xl border border-r-0 border-neutral-300 bg-neutral-100 text-neutral-700 text-xs font-bold">
                  +880
                </span>
                <input
                  type="text"
                  required
                  pattern="1[0-9]{9}"
                  maxLength={10}
                  value={rawPhone}
                  onChange={(e) => setRawPhone(e.target.value)}
                  placeholder="1712345678"
                  className="w-full px-3 py-2 rounded-r-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">পেশা</label>
              <input
                type="text"
                required
                maxLength={40}
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="যেমন: শিক্ষক, ব্যবসায়ী, শিক্ষার্থী"
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">এসএসসি ব্যাচ</label>
              <input
                type="text"
                required
                pattern="[0-9]{4}"
                maxLength={4}
                value={sscBatch}
                onChange={(e) => setSscBatch(e.target.value)}
                placeholder="2015"
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                ঠিকানা (জেলা বা এলাকা)
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="যেমন: কুমিল্লা / সিলেট / ঢাকা"
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition text-sm mt-1"
          >
            {loading ? 'একাউন্ট তৈরি হচ্ছে...' : 'সাইন আপ করুন'}
          </button>
        </form>
        <div className="mt-4 text-center">
          <p className="text-xs text-neutral-600">
            ইতিমধ্যে একাউন্ট আছে?{' '}
            <button type="button" onClick={onGoLogin} className="text-emerald-700 font-bold hover:underline">
              লগ ইন করুন
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
