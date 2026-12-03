import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, ShieldCheck, X } from 'lucide-react';
import type { AdFreeReaderData } from '../types';
import { safeUrl } from '../utils/bengali';
import { fetchAdFreeReader } from '../utils/media';

interface AdFreeLinkModalProps {
  url: string | null;
  onClose: () => void;
}

export const AdFreeLinkModal: React.FC<AdFreeLinkModalProps> = ({ url, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AdFreeReaderData | null>(null);

  useEffect(() => {
    if (!url) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setData(null);
    fetchAdFreeReader(url).then((res) => {
      if (!cancelled) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) return null;

  const safeHref = safeUrl(url);
  const domain = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./i, '');
    } catch {
      return url;
    }
  })();

  return (
    <div
      className="fixed inset-0 bg-neutral-950/70 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-neutral-200 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top bar with Cross button */}
        <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex-shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" /> অ্যাড-ফ্রি ভিউ
            </span>
            <span className="text-xs font-semibold text-neutral-600 truncate">{domain}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 px-2 py-1"
              >
                <span>মূল সাইট</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              title="বন্ধ করুন"
              className="w-8 h-8 rounded-full bg-white hover:bg-neutral-200 border border-neutral-300 text-neutral-800 flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-grow">
          {loading ? (
            <div className="py-16 text-center space-y-2.5">
              <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-neutral-500 font-medium">বিজ্ঞাপনমুক্ত পেজ লোড হচ্ছে...</p>
            </div>
          ) : data && !data.unavailable ? (
            <article className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <Globe className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-semibold text-neutral-700">{data.siteName || domain}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-neutral-900 leading-snug">
                  {data.title}
                </h2>
                {data.description && (
                  <p className="text-xs text-neutral-600 leading-relaxed">{data.description}</p>
                )}
              </div>

              {data.image && safeUrl(data.image) && (
                <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 max-h-72 flex items-center justify-center">
                  <img
                    src={safeUrl(data.image)}
                    alt={data.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-72 object-cover"
                  />
                </div>
              )}

              <div className="space-y-3 pt-1">
                {data.blocks.map((blk, i) => {
                  if (blk.type === 'h') {
                    return (
                      <h3 key={i} className="text-base font-bold text-neutral-900 pt-2">
                        {blk.text}
                      </h3>
                    );
                  }
                  if (blk.type === 'quote') {
                    return (
                      <blockquote
                        key={i}
                        className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-sm text-neutral-800 italic"
                      >
                        {blk.text}
                      </blockquote>
                    );
                  }
                  if (blk.type === 'li') {
                    return (
                      <p key={i} className="text-sm text-neutral-800 pl-3 flex gap-2 leading-relaxed">
                        <span className="text-emerald-700 font-bold">•</span>
                        <span>{blk.text}</span>
                      </p>
                    );
                  }
                  return (
                    <p key={i} className="text-sm text-neutral-800 leading-relaxed">
                      {blk.text}
                    </p>
                  );
                })}
              </div>
            </article>
          ) : (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <Globe className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h3 className="text-sm font-bold text-neutral-900">{data?.title || domain}</h3>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  এই সাইটটি সরাসরি রিডার মোডে কন্টেন্ট প্রদর্শন সীমাবদ্ধ রেখেছে। আপনি নিচের বাটন থেকে সাইটটি দেখতে পারেন।
                </p>
              </div>
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold"
                >
                  <span>মূল ওয়েবসাইটে খুলুন</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
