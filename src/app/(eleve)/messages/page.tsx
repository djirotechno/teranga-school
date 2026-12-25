'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, MessageSquare, Search, Plus, Loader2 } from 'lucide-react';
import type { Conversation, ChatMessage, TeacherOption } from '@/types/communication';
import ChatConversationView from '@/components/metier/ChatConversationView';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import { getUserPole } from '@/types/user';
import {
  formatTimeShort,
  formatAudioSeconds,
  getMatiereTagClasses,
} from '@/lib/utils/formatters';

export default function MessagesPage() {
  const { profile, isLoading: isProfileLoading } = useCurrentProfile();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [catalogMatieres, setCatalogMatieres] = useState<
    Array<{ id: string; nom: string; slug: string }>
  >([]);
  const [pickerNotice, setPickerNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewPicker, setShowNewPicker] = useState(false);

  const loadConversations = useCallback(async () => {
    if (isProfileLoading) return;
    if (!profile) {
      setConversations([]);
      setTeachers([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/messages', { credentials: 'include', cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();

      setTeachers((json.teachers as TeacherOption[]) ?? []);
      setCatalogMatieres(
        (json.matieres as Array<{ id: string; nom: string; slug: string }>) ?? []
      );

      const convData: Array<{
        id: string;
        last_message_at: string;
        matiere_nom: string | null;
        enseignant: { id: string; full_name: string } | null;
        messages: Array<{
          id: string;
          sender_id: string;
          contenu: string | null;
          audio_url: string | null;
          audio_duration: number | null;
          attachment_url: string | null;
          attachment_name: string | null;
          attachment_size_bytes: number | null;
          is_read: boolean;
          created_at: string;
        }>;
      }> = json.conversations ?? [];

      const mapped: Conversation[] = convData.map((c) => {
        const sorted = [...(c.messages ?? [])].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );

        const messages: ChatMessage[] = sorted.map((m) => {
          const sizeBytes = m.attachment_size_bytes ?? 0;
          const sizeLabel =
            sizeBytes >= 1024 * 1024
              ? `${(sizeBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`
              : sizeBytes > 0
              ? `${Math.max(1, Math.round(sizeBytes / 1024))} Ko`
              : 'Fichier';

          return {
            id: m.id,
            senderId: m.sender_id,
            sender: m.sender_id === profile.id ? 'student' : 'teacher',
            text: m.contenu ?? undefined,
            audioUrl: m.audio_url,
            audioDuration: formatAudioSeconds(m.audio_duration),
            audioDurationSeconds: m.audio_duration,
            attachment:
              m.attachment_url || m.attachment_name
                ? {
                    title: m.attachment_name ?? 'Pièce jointe',
                    format:
                      m.attachment_name?.split('.').pop()?.toUpperCase() || 'PDF',
                    size: sizeLabel,
                    url: m.attachment_url,
                    sizeBytes: m.attachment_size_bytes,
                  }
                : undefined,
            time: formatTimeShort(m.created_at),
          };
        });

        const last = sorted[sorted.length - 1];
        const unread = sorted.some((m) => m.sender_id !== profile.id && !m.is_read);

        return {
          id: c.id,
          teacher: c.enseignant?.full_name ?? 'Enseignant',
          initials: getInitials(c.enseignant?.full_name),
          role: c.matiere_nom ? `Enseignant de ${c.matiere_nom}` : 'Enseignant',
          subject: c.matiere_nom ?? 'Accompagnement',
          lastMessage:
            last?.contenu ||
            (last?.audio_url ? 'Note vocale' : last?.attachment_name ? `📎 ${last.attachment_name}` : 'Démarrez la discussion'),
          time: formatTimeShort(last?.created_at ?? c.last_message_at),
          unread,
          messages,
        };
      });

      setConversations(mapped);
    } finally {
      setIsLoading(false);
    }
  }, [profile, isProfileLoading]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // SSE Temps réel pour les nouveaux messages
  useEffect(() => {
    if (!profile) return;
    const eventSource = new EventSource('/api/messages/stream', { withCredentials: true });
    eventSource.addEventListener('new_message', () => {
      loadConversations();
    });

    return () => {
      eventSource.close();
    };
  }, [profile, loadConversations]);

  const activeConversation = conversations.find((c) => c.id === selectedConversationId);

  const handleSelectConversation = async (id: string) => {
    setSelectedConversationId(id);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unread: false } : c))
    );
    await fetch(`/api/messages/${id}`, {
      method: 'PATCH',
      credentials: 'include',
    });
  };

  const handleStartConversation = async (teacherId: string, matiereId?: string | null) => {
    if (!profile) return;
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        enseignant_id: teacherId,
        matiere_id: matiereId ?? null,
      }),
    });
    const data = await res.json().catch(() => ({}));

    setShowNewPicker(false);
    await loadConversations();
    if (data?.id) setSelectedConversationId(data.id);
  };

  const handleSendMessage = async (conversationId: string, newMsg: Partial<ChatMessage>) => {
    if (!profile) return;
    const payload = {
      contenu: newMsg.text?.trim() || null,
      audio_url: newMsg.audioUrl ?? null,
      audio_duration:
        newMsg.audioUrl && newMsg.audioDurationSeconds && newMsg.audioDurationSeconds > 0
          ? Math.round(newMsg.audioDurationSeconds)
          : null,
      attachment_url: newMsg.attachment?.url ?? null,
      attachment_name: newMsg.attachment?.title ?? null,
      attachment_size_bytes: newMsg.attachment?.sizeBytes ?? null,
    };

    const res = await fetch(`/api/messages/${conversationId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      await loadConversations();
    } else {
      throw new Error('send_failed');
    }
  };

  const handleDeleteMessage = async (conversationId: string, messageId: string) => {
    const res = await fetch(`/api/messages/${conversationId}/${messageId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('delete_failed');
    }
    await loadConversations();
  };

  if (activeConversation) {
    return (
      <div className="max-w-5xl mx-auto w-full">
        <ChatConversationView
          conversation={activeConversation}
          onBack={() => setSelectedConversationId(null)}
          onSendMessage={handleSendMessage}
          onDeleteMessage={handleDeleteMessage}
          currentUserId={profile?.id}
          isAdmin={profile?.role === 'admin'}
        />
      </div>
    );
  }

  const filteredConversations = conversations.filter(
    (c) =>
      c.teacher.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={
              profile?.pole === 'religion' || getUserPole(profile?.preferences) === 'religion'
                ? '/religion'
                : '/accueil'
            }
            className="p-2 rounded-xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/60 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Messages
            </h1>
            <p className="text-xs sm:text-sm text-stone-500">
              Communique directement avec tes professeurs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-white rounded-xl border border-stone-200/80 shadow-2xs outline-none focus:border-[#E75A24]/60 text-stone-800 placeholder:text-stone-400"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowNewPicker((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Écrire à un prof</span>
          </button>
        </div>
      </div>

      {showNewPicker && (() => {
        const normalizeSubject = (s: string) =>
          s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();

        const seenSubjects = new Set<string>();
        const subjectEntries: Array<{
          key: string;
          teacherId: string | null;
          matiereId: string | null;
          matiereNom: string;
        }> = [];

        for (const t of teachers) {
          for (const m of t.matieres ?? []) {
            const norm = normalizeSubject(m.nom);
            if (!norm || seenSubjects.has(norm)) continue;
            seenSubjects.add(norm);
            subjectEntries.push({
              key: m.id,
              teacherId: t.id,
              matiereId: m.id,
              matiereNom: m.nom,
            });
          }
        }

        const isReligionPole =
          profile?.pole === 'religion' || getUserPole(profile?.preferences) === 'religion';

        const extraSubjects = isReligionPole
          ? []
          : [
              {
                label: 'Géographie',
                exactKeys: ['geographie', 'geo'],
                fallbackKeys: ['histoire-geographie', 'histoire-geo'],
              },
              {
                label: 'Physique',
                exactKeys: ['physique'],
                fallbackKeys: ['sciences physiques', 'physique-chimie'],
              },
            ];

        for (const extra of extraSubjects) {
          const alreadyListed = subjectEntries.some((entry) =>
            extra.exactKeys.includes(normalizeSubject(entry.matiereNom))
          );
          if (alreadyListed) continue;

          const matchedTeacher =
            teachers.find((t) =>
              (t.matieres ?? []).some((m) =>
                extra.exactKeys.includes(normalizeSubject(m.nom))
              )
            ) ??
            teachers.find((t) =>
              (t.matieres ?? []).some((m) =>
                extra.fallbackKeys.includes(normalizeSubject(m.nom))
              )
            ) ??
            teachers[0] ??
            null;

          const matchedMatiere =
            catalogMatieres.find((m) =>
              extra.exactKeys.includes(normalizeSubject(m.nom))
            ) ??
            catalogMatieres.find((m) =>
              extra.fallbackKeys.includes(normalizeSubject(m.nom))
            ) ??
            null;

          subjectEntries.push({
            key: `extra-${extra.label.toLowerCase()}`,
            teacherId: matchedTeacher?.id ?? null,
            matiereId: matchedMatiere?.id ?? null,
            matiereNom: extra.label,
          });
        }

        return (
          <div className="bg-white rounded-2xl p-4 border border-[#EAE3D6] shadow-xs space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Choisis une matière :
            </p>
            {subjectEntries.length === 0 ? (
              <p className="text-xs text-stone-500">
                Aucune matière disponible pour le moment.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {subjectEntries.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      if (!entry.teacherId) {
                        setPickerNotice(
                          `Aucun enseignant actif disponible pour ${entry.matiereNom} pour le moment.`
                        );
                        return;
                      }
                      setPickerNotice(null);
                      handleStartConversation(entry.teacherId, entry.matiereId);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-800 hover:text-[#C85A2B] text-xs font-semibold border border-stone-200 cursor-pointer transition-colors"
                  >
                    {entry.matiereNom}
                  </button>
                ))}
              </div>
            )}
            {pickerNotice && (
              <p className="text-xs text-amber-700 pt-1">{pickerNotice}</p>
            )}
          </div>
        );
      })()}

      <div className="bg-white rounded-2xl border border-stone-100 divide-y divide-stone-100 shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
            <span>Chargement des messages...</span>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-8 text-center text-stone-500">
            <MessageSquare className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm">Aucune conversation pour le moment.</p>
          </div>
        ) : (
          filteredConversations.map((c) => (
            <div
              key={c.id}
              onClick={() => handleSelectConversation(c.id)}
              className="p-4 sm:p-5 flex items-center justify-between hover:bg-stone-50/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#D6EADB] text-[#0F3833] font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  {c.initials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm sm:text-base text-stone-900 group-hover:text-[#E75A24] transition-colors truncate">
                      {c.teacher}
                    </h3>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border shrink-0 ${getMatiereTagClasses(
                        c.subject
                      )}`}
                    >
                      {c.subject}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5 truncate">
                    {c.lastMessage}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0 ml-3">
                <span className="text-[11px] text-stone-400 font-medium">{c.time}</span>
                {c.unread && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E75A24] ring-4 ring-[#E75A24]/10" />
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
