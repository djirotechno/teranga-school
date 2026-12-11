'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, MessageSquare } from 'lucide-react';
import type { Conversation, ChatMessage } from '@/types/communication';
import ChatConversationView from '@/components/metier/ChatConversationView';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import { formatTimeShort, formatAudioSeconds } from '@/lib/utils/formatters';

export default function ConversationDetailPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const router = useRouter();
  const { conversationId } = use(params);
  const { profile } = useCurrentProfile();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadConversation = useCallback(async () => {
    if (!profile) return;
    try {
      const res = await fetch('/api/messages', { credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();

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

      const match = convData.find((c) => c.id === conversationId);
      if (!match) {
        setConversation(null);
        return;
      }

      const sorted = [...(match.messages ?? [])].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      const mappedMessages: ChatMessage[] = sorted.map((m) => {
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
                  format: m.attachment_name?.split('.').pop()?.toUpperCase() || 'PDF',
                  size: sizeLabel,
                  url: m.attachment_url,
                  sizeBytes: m.attachment_size_bytes,
                }
              : undefined,
          time: formatTimeShort(m.created_at),
        };
      });

      const last = sorted[sorted.length - 1];
      setConversation({
        id: match.id,
        teacher: match.enseignant?.full_name ?? 'Enseignant',
        initials: getInitials(match.enseignant?.full_name),
        role: match.matiere_nom ? `Enseignant de ${match.matiere_nom}` : 'Enseignant',
        subject: match.matiere_nom ?? 'Accompagnement',
        lastMessage:
          last?.contenu ||
          (last?.audio_url ? 'Note vocale' : last?.attachment_name ? `📎 ${last.attachment_name}` : ''),
        time: formatTimeShort(last?.created_at ?? match.last_message_at),
        unread: false,
        messages: mappedMessages,
      });

      await fetch(`/api/messages/${match.id}`, {
        method: 'PATCH',
        credentials: 'include',
      });
    } finally {
      setIsLoading(false);
    }
  }, [profile, conversationId]);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  useEffect(() => {
    if (!profile) return;
    const eventSource = new EventSource('/api/messages/stream', { withCredentials: true });
    eventSource.addEventListener('new_message', () => {
      loadConversation();
    });
    return () => {
      eventSource.close();
    };
  }, [profile, loadConversation]);

  const handleSendMessage = async (id: string, newMsg: Partial<ChatMessage>) => {
    if (!profile) return;
    const res = await fetch(`/api/messages/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        contenu: newMsg.text?.trim() || null,
        audio_url: newMsg.audioUrl ?? null,
        audio_duration:
          newMsg.audioUrl && newMsg.audioDurationSeconds && newMsg.audioDurationSeconds > 0
            ? Math.round(newMsg.audioDurationSeconds)
            : null,
        attachment_url: newMsg.attachment?.url ?? null,
        attachment_name: newMsg.attachment?.title ?? null,
        attachment_size_bytes: newMsg.attachment?.sizeBytes ?? null,
      }),
    });
    if (res.ok) {
      await loadConversation();
    } else {
      throw new Error('send_failed');
    }
  };

  const handleDeleteMessage = async (convId: string, messageId: string) => {
    const res = await fetch(`/api/messages/${convId}/${messageId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('delete_failed');
    }
    await loadConversation();
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-16 flex items-center justify-center gap-2 text-stone-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
        <span>Chargement de la conversation...</span>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-4">
        <MessageSquare className="w-10 h-10 text-stone-300 mx-auto" />
        <p className="text-sm font-semibold text-stone-700">Conversation introuvable.</p>
        <button
          type="button"
          onClick={() => router.push('/messages')}
          className="px-4 py-2 rounded-xl bg-[#E75A24] text-white text-sm font-bold cursor-pointer"
        >
          Retour aux messages
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto w-full">
      <ChatConversationView
        conversation={conversation}
        onBack={() => router.push('/messages')}
        onSendMessage={handleSendMessage}
        onDeleteMessage={handleDeleteMessage}
        currentUserId={profile?.id}
        isAdmin={profile?.role === 'admin'}
      />
    </div>
  );
}
