'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  Loader2,
  BookOpen,
  Video,
  FileText,
  MessageSquare,
  User,
  ArrowRight,
} from 'lucide-react';

interface SearchResultItem {
  id: string;
  category: 'matiere' | 'cours' | 'document' | 'forum' | 'profile';
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

interface SearchApiResponse {
  query: string;
  total: number;
  results: {
    matieres: SearchResultItem[];
    cours: SearchResultItem[];
    documents: SearchResultItem[];
    forum: SearchResultItem[];
    profiles: SearchResultItem[];
  };
}

const SECTIONS: Array<{
  key: keyof SearchApiResponse['results'];
  label: string;
  icon: typeof BookOpen;
  iconColor: string;
}> = [
  { key: 'matieres', label: 'Matières', icon: BookOpen, iconColor: 'text-[#C85A2B]' },
  { key: 'cours', label: 'Cours & leçons', icon: Video, iconColor: 'text-[#0F3833]' },
  { key: 'documents', label: 'Bibliothèque', icon: FileText, iconColor: 'text-amber-700' },
  { key: 'forum', label: 'Forum', icon: MessageSquare, iconColor: 'text-violet-700' },
  { key: 'profiles', label: 'Personnes', icon: User, iconColor: 'text-sky-700' },
];

export function GlobalSearch({ className = '' }: { className?: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<SearchApiResponse | null>(null);

  // Keyboard shortcut Ctrl+K / Cmd+K and Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close on click outside
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  // Debounced search fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setData(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as SearchApiResponse;
        setData(json);
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setData(null);
        }
      } finally {
        setIsLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSelect = (href: string) => {
    setIsOpen(false);
    setQuery('');
    setData(null);
    router.push(href);
  };

  const trimmed = query.trim();
  const showDropdown = isOpen && trimmed.length >= 2;

  return (
    <div ref={containerRef} className={`relative w-full max-w-xl ${className}`}>
      <div className="relative flex items-center w-full">
        <Search className="absolute left-4 w-4 h-4 text-stone-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Rechercher un cours, une ressource, un sujet..."
          className="w-full pl-11 pr-16 py-2.5 bg-[#EDE6DB] focus:bg-white text-stone-800 placeholder-stone-500 text-xs sm:text-sm rounded-xl border border-transparent focus:border-stone-300 focus:outline-none transition-all duration-200"
        />
        <div className="absolute right-3 flex items-center gap-1.5">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setData(null);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200/70 transition-colors cursor-pointer"
              aria-label="Effacer la recherche"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 bg-white/70 border border-stone-300/80 rounded-md">
              Ctrl K
            </kbd>
          )}
        </div>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-[#EAE3D6] shadow-xl overflow-hidden z-50 max-h-[70vh] overflow-y-auto">
          {isLoading && !data ? (
            <div className="p-6 flex items-center justify-center gap-2 text-xs sm:text-sm text-stone-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
              <span>Recherche dans toute la plateforme...</span>
            </div>
          ) : !data || data.total === 0 ? (
            <div className="p-6 text-center text-xs sm:text-sm text-stone-500">
              Aucun résultat pour « <strong className="text-stone-800">{trimmed}</strong> ».
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {SECTIONS.map((section) => {
                const items = data.results[section.key];
                if (!items || items.length === 0) return null;
                const Icon = section.icon;

                return (
                  <div key={section.key} className="p-2.5">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      <Icon className={`w-3.5 h-3.5 ${section.iconColor}`} />
                      <span>{section.label}</span>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {items.map((item) => (
                        <button
                          key={`${section.key}-${item.id}`}
                          type="button"
                          onClick={() => handleSelect(item.href)}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-stone-900 group-hover:text-[#E75A24] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-stone-500 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                {item.badge}
                              </span>
                            )}
                            <ArrowRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#E75A24] transition-colors" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default GlobalSearch;
