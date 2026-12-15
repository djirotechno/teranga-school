'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Send,
  Mic,
  Paperclip,
  Download,
  FileText,
  CheckCheck,
  Loader2,
  AlertCircle,
  ExternalLink,
  Trash2,
  Flag,
} from 'lucide-react';
import { AudioPlayer } from '@/components/media/AudioPlayer';
import { AudioRecorder } from '@/components/media/AudioRecorder';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';
import ReportModal, { type ReportTarget } from '@/components/metier/ReportModal';
import type { Conversation, ChatMessage } from '@/types/communication';
import { getMatiereTagClasses } from '@/lib/utils/formatters';

interface ChatConversationViewProps {
  conversation: Conversation;
  onBack: () => void;
  onSendMessage: (conversationId: string, message: Partial<ChatMessage>) => Promise<void> | void;
  onDeleteMessage?: (conversationId: string, messageId: string) => Promise<void> | void;
  currentUserId?: string;
  isAdmin?: boolean;
}

const IMAGE_FORMATS = new Set(['PNG', 'JPG', 'JPEG', 'WEBP']);

function formatAttachmentSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Fichier';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export function ChatConversationView({
  conversation,
  onBack,
  onSendMessage,
  onDeleteMessage,
  currentUserId,
  isAdmin = false,
}: ChatConversationViewProps) {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation.messages]);

  const handleConfirmDelete = async (messageId: string) => {
    if (!onDeleteMessage || deletingId) return;
    setErrorMsg(null);
    setDeletingId(messageId);
    try {
      await onDeleteMessage(conversation.id, messageId);
      setConfirmDeleteId(null);
    } catch {
      setErrorMsg('Impossible de supprimer ce message.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSendText = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;

    setErrorMsg(null);
    setIsSending(true);
    try {
      await onSendMessage(conversation.id, {
        sender: 'student',
        text: trimmed,
      });
      setInputText('');
    } catch {
      setErrorMsg("Impossible d'envoyer le message.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSendAudio = async (
    duration: string,
    audioUrl?: string,
    durationSeconds?: number
  ) => {
    setIsRecording(false);
    if (!audioUrl) {
      setErrorMsg("La note vocale n'a pas pu être enregistrée.");
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      await onSendMessage(conversation.id, {
        sender: 'student',
        audioUrl,
        audioDuration: duration,
        audioDurationSeconds: durationSeconds && durationSeconds > 0 ? durationSeconds : 1,
      });
    } catch {
      setErrorMsg("Impossible d'envoyer la note vocale.");
    } finally {
      setIsSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setIsUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'pieces-jointes');
      formData.append('prefix', `chat/${conversation.id}`);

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

      const ext = file.name.split('.').pop()?.toUpperCase() || 'DOC';
      await onSendMessage(conversation.id, {
        sender: 'student',
        attachment: {
          title: file.name,
          format: ext,
          size: formatAttachmentSize(file.size),
          url: String(upJson.url),
          sizeBytes: file.size,
        },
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
    <div className="flex flex-col h-[calc(100dvh-104px)] sm:h-[calc(100dvh-140px)] min-h-[420px]">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
      />

      {/* Conversation Top Header */}
      <div className="flex items-center gap-3.5 pb-4 border-b border-stone-200/60 mb-4 shrink-0">
        <button
          onClick={onBack}
          type="button"
          aria-label="Retour à la liste des messages"
          className="p-2 -ml-1 rounded-xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/70 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#D6EADB] text-[#0F3833] font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs">
            {conversation.initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-base text-stone-900 leading-snug truncate">
                {conversation.teacher}
              </h2>
              {conversation.subject && (
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${getMatiereTagClasses(
                    conversation.subject
                  )}`}
                >
                  {conversation.subject}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 truncate">
              {conversation.role}
            </p>
          </div>
        </div>
      </div>

      {/* Messages Thread */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 sm:pr-2 pb-4">
        {conversation.messages.length === 0 ? (
          <div className="py-12 text-center text-xs sm:text-sm text-stone-400">
            Démarre la discussion par écrit, note vocale ou photo d&apos;exercice !
          </div>
        ) : (
          conversation.messages.map((msg) => {
            const isStudent = msg.sender === 'student';
            const canDelete =
              Boolean(onDeleteMessage) &&
              (isAdmin ||
                (msg.senderId && currentUserId
                  ? msg.senderId === currentUserId
                  : isStudent));
            const isImageAttachment =
              Boolean(msg.attachment?.url) &&
              IMAGE_FORMATS.has((msg.attachment?.format || '').toUpperCase());

            if (isStudent) {
              return (
                <div key={msg.id} className="flex flex-col items-end group">
                  <div className="bg-[#D6EADB] text-stone-900 px-3.5 sm:px-4 py-3 rounded-2xl rounded-tr-xs max-w-[88%] sm:max-w-lg shadow-xs space-y-2">
                    {msg.text && (
                      <p className="text-sm sm:text-base leading-relaxed select-text font-normal whitespace-pre-wrap">
                        {msg.text}
                      </p>
                    )}

                    {(msg.audioUrl || msg.audioDuration) && (
                      <div className="pt-1">
                        <AudioPlayer
                          src={msg.audioUrl}
                          duration={msg.audioDuration ?? '0:30'}
                        />
                      </div>
                    )}

                    {msg.attachment && (
                      <div className="space-y-2 mt-1">
                        {isImageAttachment && msg.attachment.url && (
                          <a
                            href={msg.attachment.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block rounded-xl overflow-hidden border border-[#CEEFD8] bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={msg.attachment.url}
                              alt={msg.attachment.title}
                              className="max-h-56 w-auto object-contain mx-auto"
                            />
                          </a>
                        )}
                        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/80 border border-[#CEEFD8]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#E75A24]/10 text-[#E75A24] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-stone-900 truncate">
                                {msg.attachment.title}
                              </p>
                              <p className="text-[10px] text-stone-500">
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
                                    matiere: conversation.subject || 'Messagerie',
                                    allowDownload: true,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#0F3833] text-white hover:bg-[#0B2B27] text-[11px] font-semibold transition-colors shrink-0 cursor-pointer"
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
                                className="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-white transition-colors shrink-0"
                                title="Ouvrir / Télécharger"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      {canDelete ? (
                        confirmDeleteId === msg.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === msg.id}
                              onClick={() => handleConfirmDelete(msg.id)}
                              className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {deletingId === msg.id ? '...' : 'Supprimer'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === msg.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded-md bg-white/70 hover:bg-white text-stone-600 text-[10px] font-semibold transition-colors cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(msg.id)}
                            aria-label="Supprimer ce message"
                            title="Supprimer ce message"
                            className="p-1 rounded-md text-[#1B4332]/50 hover:text-red-600 hover:bg-white/60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      ) : (
                        <span />
                      )}
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-[#1B4332]/70 font-medium">
                          {msg.time}
                        </span>
                        <CheckCheck className="w-3.5 h-3.5 text-[#1B4332]/70" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            // Teacher message
            return (
              <div key={msg.id} className="flex flex-col items-start group">
                <div className="bg-white rounded-2xl rounded-tl-xs p-3.5 sm:p-5 max-w-[88%] sm:max-w-lg border border-stone-100 shadow-[0_2px_8px_rgba(0,0,0,0.02)] space-y-3">
                  {msg.text && (
                    <p className="text-sm sm:text-base text-stone-900 leading-relaxed font-normal whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  )}

                  {(msg.audioUrl || msg.audioDuration) && (
                    <div className="pt-0.5">
                      <AudioPlayer
                        src={msg.audioUrl}
                        duration={msg.audioDuration ?? '0:30'}
                      />
                    </div>
                  )}

                  {msg.attachment && (
                    <div className="space-y-2">
                      {isImageAttachment && msg.attachment.url && (
                        <a
                          href={msg.attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl overflow-hidden border border-stone-200 bg-stone-50"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={msg.attachment.url}
                            alt={msg.attachment.title}
                            className="max-h-56 w-auto object-contain mx-auto"
                          />
                        </a>
                      )}
                      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-stone-200/80 hover:border-stone-300 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#FDF0EB] text-[#E75A24] flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-stone-900 truncate">
                              {msg.attachment.title}
                            </p>
                            <p className="text-xs text-stone-400 font-medium">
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
                                  matiere: conversation.subject || 'Messagerie',
                                  allowDownload: true,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F3833] text-white hover:bg-[#0B2B27] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                              title="Lire dans le lecteur interne"
                            >
                              Lire
                            </button>
                          ) : (
                            <a
                              href={msg.attachment.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-lg text-stone-500 hover:text-[#E75A24] hover:bg-white transition-colors shrink-0"
                              title="Ouvrir la pièce jointe"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-stone-100/80 pt-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1">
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
                        className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>

                      {canDelete && (
                        confirmDeleteId === msg.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === msg.id}
                              onClick={() => handleConfirmDelete(msg.id)}
                              className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {deletingId === msg.id ? '...' : 'Supprimer'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === msg.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-semibold transition-colors cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(msg.id)}
                            aria-label="Supprimer ce message"
                            title="Supprimer ce message"
                            className="p-1 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                    <span className="text-[11px] text-stone-400 font-medium">
                      {msg.time}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error banner */}
      {errorMsg && (
        <div className="mb-2 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Bottom Input Area */}
      <div className="pt-3 shrink-0">
        {isRecording ? (
          <AudioRecorder
            prefix={`chat/${conversation.id}`}
            onSendAudio={handleSendAudio}
            onCancel={() => setIsRecording(false)}
          />
        ) : (
          <form onSubmit={handleSendText} className="flex items-center gap-2.5">
            {/* Attachment Button */}
            <button
              type="button"
              disabled={isUploadingFile || isSending}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Ajouter une pièce jointe (PDF ou photo)"
              title="Joindre un PDF ou une photo d'exercice (max 15 Mo)"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white border border-stone-200/80 text-stone-600 hover:text-[#E75A24] hover:border-[#E75A24]/40 hover:bg-stone-50 shadow-2xs flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isUploadingFile ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
              ) : (
                <Paperclip className="w-5 h-5" />
              )}
            </button>

            {/* Input pill */}
            <div className="flex-1 bg-white border border-stone-200/80 rounded-2xl px-4 py-2.5 sm:py-3 flex items-center gap-2 shadow-2xs focus-within:border-[#E75A24]/60 focus-within:ring-2 focus-within:ring-[#E75A24]/10 transition-all">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isSending}
                placeholder="Écrire un message..."
                className="w-full bg-transparent outline-none text-sm sm:text-base text-stone-900 placeholder:text-stone-400"
              />

              {/* Mic Icon */}
              <button
                type="button"
                disabled={isUploadingFile || isSending}
                onClick={() => setIsRecording(true)}
                aria-label="Enregistrer une note vocale"
                title="Enregistrer une note vocale"
                className="p-1 rounded-lg text-stone-500 hover:text-[#E75A24] transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={!inputText.trim() || isSending || isUploadingFile}
              aria-label="Envoyer le message"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#E75A24] text-white flex items-center justify-center shrink-0 hover:bg-[#D04D1B] disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5 ml-0.5" />
              )}
            </button>
          </form>
        )}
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

export default ChatConversationView;
