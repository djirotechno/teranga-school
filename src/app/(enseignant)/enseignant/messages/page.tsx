'use client';

import React, { Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Send,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Plus,
  Search,
  X,
  FileText,
  Download,
  ExternalLink,
  AlertCircle,
  Trash2,
  Flag,
  ArrowLeft,
} from 'lucide-react';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import {
  formatTimeShort,
  formatAudioSeconds,
  getMatiereTagClasses,
} from '@/lib/utils/formatters';
import { AudioPlayer } from '@/components/media/AudioPlayer';
import { AudioRecorder } from '@/components/media/AudioRecorder';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';
import ReportModal, { type ReportTarget } from '@/components/metier/ReportModal';
import type {
  StudentOption,
  TeacherConv,
  TeacherConvMessage,
} from '@/types/communication';

const IMAGE_FORMATS = new Set(['PNG', 'JPG', 'JPEG', 'WEBP']);

function formatAttachmentSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'Fichier';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function EnseignantMessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const targetEleveId = searchParams.get('eleveId');
  const targetConvId = searchParams.get('conversationId');

  const { profile } = useCurrentProfile();
  const [conversations, setConversations] = useState<TeacherConv[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [myMatieres, setMyMatieres] = useState<Array<{ id: string; nom: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const handledTargetKeyRef = useRef<string | null>(null);

  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [startingConvForId, setStartingConvForId] = useState<string | null>(null);

  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    if (!profile) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/messages', { credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();

      setStudents((json.students as StudentOption[]) ?? []);
      setMyMatieres((json.my_matieres as Array<{ id: string; nom: string }>) ?? []);

      const convData: Array<{
        id: string;
        eleve_id: string;
        last_message_at: string;
        matiere_nom: string | null;
        eleve: {
          id: string;
          full_name: string;
          niveau: string | null;
          serie: string | null;
        } | null;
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

      const mapped: TeacherConv[] = convData.map((c) => {
        const sorted = [...(c.messages ?? [])].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );

        const messages: TeacherConvMessage[] = sorted.map((m) => ({
          id: m.id,
          senderId: m.sender_id,
          sender: m.sender_id === c.eleve_id ? 'student' : 'teacher',
          text: m.contenu ?? undefined,
          audioUrl: m.audio_url,
          audioDuration: formatAudioSeconds(m.audio_duration),
          audioDurationSeconds: m.audio_duration,
          attachment:
            m.attachment_url || m.attachment_name
              ? {
                  title: m.attachment_name ?? 'Pièce jointe',
                  format: m.attachment_name?.split('.').pop()?.toUpperCase() || 'PDF',
                  size: formatAttachmentSize(m.attachment_size_bytes),
                  url: m.attachment_url,
                  sizeBytes: m.attachment_size_bytes,
                }
              : undefined,
          time: formatTimeShort(m.created_at),
        }));

        const last = sorted[sorted.length - 1];
        const unread = sorted.some((m) => m.sender_id !== profile.id && !m.is_read);
        const studentClass =
          [c.eleve?.niveau, c.eleve?.serie].filter(Boolean).join(' ') || 'Élève';

        return {
          id: c.id,
          eleveId: c.eleve_id,
          studentName: c.eleve?.full_name ?? 'Élève',
          studentClass,
          subject: c.matiere_nom ?? undefined,
          initials: getInitials(c.eleve?.full_name),
          unread,
          lastMessage:
            last?.contenu ||
            (last?.audio_url
              ? 'Note vocale'
              : last?.attachment_name
              ? `📎 ${last.attachment_name}`
              : 'Démarrez la discussion'),
          time: formatTimeShort(last?.created_at ?? c.last_message_at),
          messages,
        };
      });

      setConversations(mapped);
      setActiveConvId((prev) =>
        prev && mapped.some((c) => c.id === prev) ? prev : mapped[0]?.id ?? null
      );
      setHasLoadedOnce(true);
    } finally {
      setIsLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Ouverture directe via ?eleveId=<id> (et/ou ?conversationId=<id>) depuis le forum
  useEffect(() => {
    if (!profile || !hasLoadedOnce) return;
    if (!targetEleveId && !targetConvId) return;

    const key = `${targetConvId ?? ''}|${targetEleveId ?? ''}`;
    if (handledTargetKeyRef.current === key) return;
    handledTargetKeyRef.current = key;

    (async () => {
      const existingById = targetConvId
        ? conversations.find((c) => c.id === targetConvId)
        : undefined;
      const existingByEleve = targetEleveId
        ? conversations.find((c) => c.eleveId === targetEleveId)
        : undefined;
      const existing = existingById ?? existingByEleve;

      if (existing) {
        setActiveConvId(existing.id);
        setConversations((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, unread: false } : c))
        );
        await fetch(`/api/messages/${existing.id}`, {
          method: 'PATCH',
          credentials: 'include',
        }).catch(() => {});
        router.replace('/enseignant/messages', { scroll: false });
        return;
      }

      if (targetEleveId) {
        try {
          const res = await fetch('/api/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              eleve_id: targetEleveId,
              matiere_id: myMatieres[0]?.id ?? null,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            setErrorMsg(json.error ?? "Impossible d'ouvrir la conversation avec cet élève.");
            return;
          }
          await loadConversations();
          if (json?.id) {
            setActiveConvId(String(json.id));
          }
          router.replace('/enseignant/messages', { scroll: false });
        } catch {
          setErrorMsg("Erreur réseau lors de l'ouverture de la conversation.");
        }
      }
    })();
  }, [
    profile,
    hasLoadedOnce,
    targetEleveId,
    targetConvId,
    conversations,
    myMatieres,
    loadConversations,
    router,
  ]);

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

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const cls = [s.niveau, s.serie].filter(Boolean).join(' ').toLowerCase();
      return s.full_name.toLowerCase().includes(q) || cls.includes(q);
    });
  }, [students, studentSearch]);

  const handleSelectConv = async (id: string) => {
    setActiveConvId(id);
    setMobileShowChat(true);
    setIsRecording(false);
    setErrorMsg(null);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unread: false } : c))
    );
    await fetch(`/api/messages/${id}`, {
      method: 'PATCH',
      credentials: 'include',
    });
  };

  const handleStartConversationWithStudent = async (student: StudentOption) => {
    if (!profile || startingConvForId) return;
    setStartingConvForId(student.id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          eleve_id: student.id,
          matiere_id: myMatieres[0]?.id ?? null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Impossible de démarrer la conversation.');
        return;
      }

      setShowStudentPicker(false);
      setStudentSearch('');
      await loadConversations();
      if (json?.id) {
        setActiveConvId(json.id);
      }
    } finally {
      setStartingConvForId(null);
    }
  };

  const postMessage = async (payload: {
    contenu?: string | null;
    audio_url?: string | null;
    audio_duration?: number | null;
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_size_bytes?: number | null;
  }) => {
    if (!activeConv || !profile) return false;
    setErrorMsg(null);
    setSending(true);
    try {
      const res = await fetch(`/api/messages/${activeConv.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error ?? "Impossible d'envoyer le message.");
        return false;
      }
      await loadConversations();
      return true;
    } catch {
      setErrorMsg("Erreur réseau lors de l'envoi.");
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConv || deletingMsgId) return;
    setErrorMsg(null);
    setDeletingMsgId(messageId);
    try {
      const res = await fetch(`/api/messages/${activeConv.id}/${messageId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Impossible de supprimer ce message.');
        return;
      }
      setConfirmDeleteMsgId(null);
      await loadConversations();
    } catch {
      setErrorMsg('Erreur réseau lors de la suppression.');
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConv || !profile || sending) return;
    const text = inputText.trim();
    const ok = await postMessage({ contenu: text });
    if (ok) setInputText('');
  };

  const handleSendAudio = async (
    _duration: string,
    audioUrl?: string,
    durationSeconds?: number
  ) => {
    setIsRecording(false);
    if (!audioUrl) {
      setErrorMsg("La note vocale n'a pas pu être enregistrée.");
      return;
    }
    await postMessage({
      audio_url: audioUrl,
      audio_duration: durationSeconds && durationSeconds > 0 ? Math.round(durationSeconds) : 1,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;

    setErrorMsg(null);
    setIsUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'pieces-jointes');
      formData.append('prefix', `chat/${activeConv.id}`);

      const upRes = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const upJson = await upRes.json().catch(() => ({}));
      if (!upRes.ok || !upJson.url) {
        setErrorMsg(upJson.error ?? "Impossible d'envoyer la pièce jointe.");
        return;
      }

      await postMessage({
        attachment_url: String(upJson.url),
        attachment_name: file.name,
        attachment_size_bytes: file.size,
      });
    } catch {
      setErrorMsg("Erreur réseau lors de l'envoi du fichier.");
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
            Messagerie pédagogique
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-1">
            Échangez en direct avec vos élèves (texte, notes vocales et pièces jointes).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowStudentPicker((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Écrire à un élève</span>
        </button>
      </div>

      {/* Picker pour initier une conversation Enseignant -> Élève */}
      {showStudentPicker && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE3D6] shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Démarrer une conversation avec un élève ({students.length})
            </p>
            <button
              type="button"
              onClick={() => setShowStudentPicker(false)}
              className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Rechercher un élève par nom ou classe..."
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#FAF7F2] rounded-xl border border-stone-200 focus:bg-white focus:outline-none focus:border-[#E75A24]"
            />
          </div>

          {filteredStudents.length === 0 ? (
            <p className="text-xs text-stone-500 py-2">Aucun élève trouvé.</p>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto pr-1">
              {filteredStudents.map((student) => {
                const cls = [student.niveau, student.serie].filter(Boolean).join(' ');
                const isStarting = startingConvForId === student.id;
                return (
                  <button
                    key={student.id}
                    type="button"
                    disabled={Boolean(startingConvForId)}
                    onClick={() => handleStartConversationWithStudent(student)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-800 hover:text-[#C85A2B] text-xs font-semibold border border-stone-200 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {isStarting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{student.full_name}</span>
                    {cls && <span className="text-stone-400">· {cls}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-0 bg-white rounded-3xl border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden min-h-[480px] md:min-h-[580px]">
        {/* Conversations List */}
        <div
          className={`${
            mobileShowChat && activeConv ? 'hidden md:block' : 'block'
          } md:col-span-5 border-b md:border-b-0 md:border-r border-stone-200 p-4 space-y-2 max-h-[640px] overflow-y-auto`}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 px-2 py-1">
            Conversations en cours ({conversations.length})
          </h3>

          {isLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-stone-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
              <span>Chargement...</span>
            </div>
          ) : conversations.length === 0 ? (
            <div className="py-12 text-center text-stone-400 text-sm space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto text-stone-300" />
              <p>Aucune conversation pour le moment.</p>
              <button
                type="button"
                onClick={() => setShowStudentPicker(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F3833] text-white text-xs font-bold hover:bg-[#184540] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Contacter un élève</span>
              </button>
            </div>
          ) : (
            conversations.map((c) => {
              const isSelected = c.id === activeConvId;
              return (
                <div
                  key={c.id}
                  onClick={() => handleSelectConv(c.id)}
                  className={`flex items-start gap-3 p-3.5 rounded-2xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#E8F1EE] text-stone-900'
                      : 'hover:bg-stone-50 text-stone-700'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#0F3833] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {c.initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-stone-900 truncate">
                        {c.studentName}
                      </span>
                      <span className="text-[11px] text-stone-400 shrink-0">{c.time}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                      <span className="text-[11px] text-stone-500 font-medium">
                        {c.studentClass}
                      </span>
                      {c.subject && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getMatiereTagClasses(
                            c.subject
                          )}`}
                        >
                          {c.subject}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 truncate mt-1">{c.lastMessage}</p>
                  </div>
                  {c.unread && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E75A24] shrink-0 mt-2" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Chat window */}
        <div
          className={`${
            mobileShowChat && activeConv ? 'flex' : 'hidden md:flex'
          } md:col-span-7 flex-col justify-between p-4 sm:p-6 bg-[#FAF7F2]/40 min-h-[calc(100dvh-230px)] md:min-h-0`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
          />

          {activeConv ? (
            <>
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Retour aux conversations"
                    className="md:hidden p-2 -ml-1 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-stone-900 shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-10 h-10 rounded-full bg-[#0F3833] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {activeConv.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-bold text-stone-900 text-sm sm:text-base truncate">
                        {activeConv.studentName}
                      </h2>
                      {activeConv.subject && (
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${getMatiereTagClasses(
                            activeConv.subject
                          )}`}
                        >
                          {activeConv.subject}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 font-medium">
                      {activeConv.studentClass}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 py-6 space-y-4 overflow-y-auto max-h-[420px] pr-1">
                {activeConv.messages.length === 0 ? (
                  <p className="text-xs text-stone-400 text-center py-8">
                    Envoyez le premier message (texte, vocal ou document) à {activeConv.studentName}.
                  </p>
                ) : (
                  activeConv.messages.map((msg) => {
                    const isTeacher = msg.sender === 'teacher';
                    const canDelete = Boolean(
                      profile &&
                        (profile.role === 'enseignant' ||
                          profile.role === 'admin' ||
                          (msg.senderId ? msg.senderId === profile.id : isTeacher))
                    );
                    const isImageAttachment =
                      Boolean(msg.attachment?.url) &&
                      IMAGE_FORMATS.has((msg.attachment?.format || '').toUpperCase());

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col group ${isTeacher ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-md p-3.5 rounded-2xl text-sm leading-relaxed space-y-2.5 ${
                            isTeacher
                              ? 'bg-[#0F3833] text-white rounded-br-xs'
                              : 'bg-white border border-stone-200 text-stone-900 rounded-bl-xs shadow-xs'
                          }`}
                        >
                          {msg.text && (
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                          )}

                          {(msg.audioUrl || msg.audioDuration) && (
                            <AudioPlayer
                              src={msg.audioUrl}
                              duration={msg.audioDuration ?? '0:30'}
                              variant={isTeacher ? 'dark' : 'default'}
                            />
                          )}

                          {msg.attachment && (
                            <div className="space-y-2">
                              {isImageAttachment && msg.attachment.url && (
                                <a
                                  href={msg.attachment.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block rounded-xl overflow-hidden border border-white/15 bg-black/10"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={msg.attachment.url}
                                    alt={msg.attachment.title}
                                    className="max-h-52 w-auto object-contain mx-auto"
                                  />
                                </a>
                              )}
                              <div
                                className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border ${
                                  isTeacher
                                    ? 'bg-white/10 border-white/15'
                                    : 'bg-[#FAF7F2] border-stone-200'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                      isTeacher
                                        ? 'bg-white/15 text-white'
                                        : 'bg-[#FDF0EB] text-[#E75A24]'
                                    }`}
                                  >
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <p
                                      className={`text-xs font-semibold truncate ${
                                        isTeacher ? 'text-white' : 'text-stone-900'
                                      }`}
                                    >
                                      {msg.attachment.title}
                                    </p>
                                    <p
                                      className={`text-[10px] ${
                                        isTeacher ? 'text-white/70' : 'text-stone-500'
                                      }`}
                                    >
                                      {msg.attachment.format} · {msg.attachment.size}
                                    </p>
                                  </div>
                                </div>
                                {msg.attachment.url &&
                                  (isPdfFile(msg.attachment.url, msg.attachment.format) ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPdfPreview({
                                          url: msg.attachment!.url!,
                                          title: msg.attachment!.title,
                                          size: msg.attachment!.size,
                                          matiere: activeConv.subject || 'Messagerie',
                                          allowDownload: true,
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 cursor-pointer ${
                                        isTeacher
                                          ? 'bg-white/20 text-white hover:bg-white/30'
                                          : 'bg-[#0F3833] text-white hover:bg-[#0B2B27]'
                                      }`}
                                      title="Lire dans le lecteur interne"
                                    >
                                      Lire
                                    </button>
                                  ) : (
                                    <a
                                      href={msg.attachment.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={msg.attachment.title}
                                      className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                                        isTeacher
                                          ? 'text-white/80 hover:text-white hover:bg-white/15'
                                          : 'text-stone-500 hover:text-[#E75A24] hover:bg-white'
                                      }`}
                                      title="Ouvrir / Télécharger"
                                    >
                                      {isTeacher ? (
                                        <Download className="w-4 h-4" />
                                      ) : (
                                        <ExternalLink className="w-4 h-4" />
                                      )}
                                    </a>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 px-1">
                          {!isTeacher && (
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  targetType: 'message',
                                  targetId: msg.id,
                                  extrait:
                                    msg.text ||
                                    (msg.attachment
                                      ? `Pièce jointe : ${msg.attachment.title}`
                                      : 'Note vocale'),
                                  label: 'ce message',
                                })
                              }
                              aria-label="Signaler ce message"
                              title="Signaler ce message"
                              className="p-0.5 rounded text-stone-400 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            confirmDeleteMsgId === msg.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingMsgId === msg.id}
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {deletingMsgId === msg.id ? '...' : 'Supprimer'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingMsgId === msg.id}
                                  onClick={() => setConfirmDeleteMsgId(null)}
                                  className="px-2 py-0.5 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 text-[10px] font-semibold transition-colors cursor-pointer"
                                >
                                  Annuler
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMsgId(msg.id)}
                                aria-label="Supprimer ce message"
                                title="Supprimer ce message"
                                className="p-0.5 rounded text-stone-400 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                          <span className="text-[10px] text-stone-400">{msg.time}</span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {errorMsg && (
                <div className="mb-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="pt-3 border-t border-stone-200">
                {isRecording ? (
                  <AudioRecorder
                    prefix={`chat/${activeConv.id}`}
                    onSendAudio={handleSendAudio}
                    onCancel={() => setIsRecording(false)}
                  />
                ) : (
                  <form onSubmit={handleSendText} className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingFile || sending}
                      onClick={() => fileInputRef.current?.click()}
                      title="Joindre un PDF ou une image (max 15 Mo)"
                      aria-label="Joindre un fichier"
                      className="p-2.5 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-[#E75A24] hover:border-[#E75A24]/40 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {isUploadingFile ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
                      ) : (
                        <Paperclip className="w-4 h-4" />
                      )}
                    </button>

                    <div className="flex-1 flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-3.5 py-2 focus-within:border-[#E75A24]">
                      <input
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        disabled={sending}
                        placeholder={`Répondre à ${activeConv.studentName}...`}
                        className="w-full bg-transparent text-sm text-stone-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isUploadingFile || sending}
                        onClick={() => setIsRecording(true)}
                        title="Enregistrer une note vocale"
                        aria-label="Enregistrer une note vocale"
                        className="p-1 rounded-lg text-stone-500 hover:text-[#E75A24] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={!inputText.trim() || sending || isUploadingFile}
                      className="p-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] disabled:opacity-50 text-white transition-colors cursor-pointer shrink-0"
                      aria-label="Envoyer"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-stone-500 text-sm gap-3">
              <MessageSquare className="w-9 h-9 text-stone-300" />
              <p>Sélectionnez une conversation ou écrivez à un élève.</p>
            </div>
          )}
        </div>
      </div>
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />
      <PdfViewerModal
        file={pdfPreview}
        onClose={() => setPdfPreview(null)}
      />
    </div>
  );
}

export default function EnseignantMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto py-16 flex items-center justify-center gap-2 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement de la messagerie...</span>
        </div>
      }
    >
      <EnseignantMessagesContent />
    </Suspense>
  );
}
