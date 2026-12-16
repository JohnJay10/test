import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FileText,
  Film,
  Forward,
  Image as ImageIcon,
  Mic,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Phone,
  RefreshCw,
  Reply,
  Search,
  Send,
  Square,
  Trash2,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { ChatMeLogo } from './ChatMeLogo';
import { MessageTicks } from './MessageTicks';
import { MediaMessageContent } from './MediaMessageContent';
import {
  formatBytes,
  formatDurationSec,
  formatMessagePreview,
  formatPresenceText,
  formatTimeShort,
  isMessageVisibleToUser,
  makeReplySnapshot,
  searchMessages,
  type ChatMessage,
  type ContactItem,
  type ConversationSummary,
  type ReplySnapshot,
} from '../lib/chatLogic';
import {
  prepareDocumentFile,
  prepareOriginalImageFile,
  prepareVideoFile,
  prepareVoiceBlob,
  type PreparedMediaPayload,
} from '../lib/mediaCompression';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏'] as const;

interface ChatThreadProps {
  currentUid: string;
  conversation: ConversationSummary | null;
  peerContact: ContactItem | null;
  messages: ChatMessage[];
  isPeerTyping: boolean;
  isOffline: boolean;
  outboxCountForChat: number;
  jumpToMessageId: string | null;
  onClearJumpToMessage: () => void;
  onBack: () => void;
  onSendMessage: (payload: {
    body: string;
    media?: PreparedMediaPayload;
    replyTo?: ReplySnapshot;
  }) => Promise<void>;
  onEditMessage: (message: ChatMessage, newBody: string) => Promise<void>;
  onDeleteForMe: (message: ChatMessage) => Promise<void>;
  onDeleteForEveryone: (message: ChatMessage) => Promise<void>;
  onToggleReaction: (message: ChatMessage, emoji: string) => Promise<void>;
  onOpenForward: (message: ChatMessage) => void;
  onRequestHydrateAttachment: (conversationId: string, attachmentId: string) => void;
  attachmentErrors?: Record<string, string>;
  onStartCall: (callType: 'AUDIO' | 'VIDEO') => void;
  onTypingChange: (isTyping: boolean) => void;
  onFlushOutbox: () => void;
}

function renderHighlightedText(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="bg-amber-200/90 text-slate-900 rounded px-0.5">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function ChatThread({
  currentUid,
  conversation,
  peerContact,
  messages,
  isPeerTyping,
  isOffline,
  outboxCountForChat,
  jumpToMessageId,
  onClearJumpToMessage,
  onBack,
  onSendMessage,
  onEditMessage,
  onDeleteForMe,
  onDeleteForEveryone,
  onToggleReaction,
  onOpenForward,
  onRequestHydrateAttachment,
  attachmentErrors = {},
  onStartCall,
  onTypingChange,
  onFlushOutbox,
}: ChatThreadProps) {
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<ReplySnapshot | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [stagedMedia, setStagedMedia] = useState<PreparedMediaPayload | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const [actionMenuPlacement, setActionMenuPlacement] = useState<'up' | 'down'>('up');
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // In-chat search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const visibleMessages = useMemo(
    () => messages.filter((m) => isMessageVisibleToUser(m, currentUid)),
    [messages, currentUid],
  );

  const searchMatches = useMemo(
    () => searchMessages(visibleMessages, searchText, currentUid),
    [visibleMessages, searchText, currentUid],
  );

  // Reset per-conversation ephemeral composer states on chat switch
  useEffect(() => {
    setActiveActionMsgId(null);
    setConfirmDeleteMsgId(null);
    setAttachMenuOpen(false);
    setReplyingTo(null);
    setEditingMsg(null);
    setStagedMedia(null);
    setMediaNotice(null);
    setSearchOpen(false);
    setSearchText('');
  }, [conversation?.id]);

  useEffect(() => {
    if (!jumpToMessageId) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [visibleMessages.length, conversation?.id, isPeerTyping, jumpToMessageId]);

  const scrollToMessage = (messageId: string) => {
    const el = msgRefs.current[messageId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(messageId);
      setTimeout(() => {
        setHighlightedMsgId((cur) => (cur === messageId ? null : cur));
      }, 1800);
    }
  };

  useEffect(() => {
    if (jumpToMessageId && msgRefs.current[jumpToMessageId]) {
      scrollToMessage(jumpToMessageId);
      onClearJumpToMessage();
    }
  }, [jumpToMessageId, visibleMessages.length, onClearJumpToMessage]);

  useEffect(() => {
    if (searchMatches.length === 0) {
      setActiveMatchIdx(0);
      return;
    }
    const clampedIdx = Math.min(activeMatchIdx, searchMatches.length - 1);
    const targetId = searchMatches[clampedIdx];
    if (targetId) {
      scrollToMessage(targetId);
    }
  }, [searchMatches, activeMatchIdx]);

  // Cleanup active mic stream on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  if (!conversation) {
    return (
      <main className="hidden md:flex flex-1 flex-col items-center justify-center bg-[#F5F8FC] p-8 text-center">
        <div className="max-w-md space-y-4">
          <div className="flex justify-center">
            <ChatMeLogo size={56} showWordmark={false} />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            ChatMe Desktop &amp; Mobile Sync
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Select a chat on the left or open Contacts to see registered users, send contact requests, start voice or video calls, and exchange original-quality photos, voice notes, documents, and replies.
          </p>
        </div>
      </main>
    );
  }

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!editingMsg) {
      onTypingChange(val.trim().length > 0);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (val.trim().length > 0) {
        typingTimerRef.current = setTimeout(() => {
          onTypingChange(false);
        }, 2200);
      }
    }
  };

  const handleFileSelected = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'IMAGE' | 'VIDEO' | 'DOCUMENT',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;

    setMediaNotice(null);
    setIsCompressing(true);
    try {
      let prepared: PreparedMediaPayload;
      if (kind === 'IMAGE') {
        prepared = await prepareOriginalImageFile(file);
      } else if (kind === 'VIDEO') {
        prepared = await prepareVideoFile(file);
      } else {
        prepared = await prepareDocumentFile(file);
      }
      setStagedMedia(prepared);
      setEditingMsg(null);
    } catch (err) {
      setMediaNotice(err instanceof Error ? err.message : 'Unable to attach file.');
    } finally {
      setIsCompressing(false);
    }
  };

  const cleanupRecorder = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const startVoiceRecording = async () => {
    setMediaNotice(null);
    setAttachMenuOpen(false);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMediaNotice('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/aac',
      ];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';

      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) chunksRef.current.push(evt.data);
      };

      recorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setIsRecording(true);
      setRecordSeconds(0);
      recorder.start(250);

      recordTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(elapsed);
        if (elapsed >= 60) {
          void stopAndSendVoice();
        }
      }, 300);
    } catch {
      setMediaNotice('Microphone access denied or unavailable.');
      cleanupRecorder();
    }
  };

  const cancelVoiceRecording = () => {
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    chunksRef.current = [];
    cleanupRecorder();
  };

  const stopAndSendVoice = async () => {
    const recorder = recorderRef.current;
    if (!recorder) {
      cleanupRecorder();
      return;
    }
    const elapsed = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
    const replySnapshot = replyingTo || undefined;

    await new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          if (blob.size > 0) {
            const payload = await prepareVoiceBlob(blob, elapsed);
            setReplyingTo(null);
            await onSendMessage({ body: '', media: payload, replyTo: replySnapshot });
          }
        } catch (err) {
          setMediaNotice(err instanceof Error ? err.message : 'Failed to process voice note.');
        } finally {
          chunksRef.current = [];
          cleanupRecorder();
          resolve();
        }
      };
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        cleanupRecorder();
        resolve();
      }
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();

    if (editingMsg) {
      if (!text && editingMsg.type === 'TEXT') return;
      const target = editingMsg;
      setEditingMsg(null);
      setDraft('');
      await onEditMessage(target, text);
      return;
    }

    if (!text && !stagedMedia) return;
    const mediaToSend = stagedMedia || undefined;
    const replySnapshot = replyingTo || undefined;

    setDraft('');
    setStagedMedia(null);
    setReplyingTo(null);
    setMediaNotice(null);
    onTypingChange(false);

    await onSendMessage({
      body: text,
      media: mediaToSend,
      replyTo: replySnapshot,
    });
  };

  const statusText = isPeerTyping
    ? 'typing...'
    : formatPresenceText(
        peerContact?.online ?? false,
        peerContact?.lastSeenAt ?? null,
        'everyone',
      );

  const canSend = editingMsg ? Boolean(draft.trim()) : Boolean(draft.trim() || stagedMedia);

  const stagedSavingsPct =
    stagedMedia && stagedMedia.originalBytes > stagedMedia.compressedBytes
      ? Math.round(
          ((stagedMedia.originalBytes - stagedMedia.compressedBytes) /
            stagedMedia.originalBytes) *
            100,
        )
      : 0;

  return (
    <main className="flex-1 flex flex-col h-full bg-[#F5F8FC] min-w-0 relative">
      {/* Hidden file inputs for media attachments */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        aria-label="Choose photo"
        className="hidden"
        onChange={(e) => void handleFileSelected(e, 'IMAGE')}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        aria-label="Choose video"
        className="hidden"
        onChange={(e) => void handleFileSelected(e, 'VIDEO')}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.json,.zip"
        aria-label="Choose document"
        className="hidden"
        onChange={(e) => void handleFileSelected(e, 'DOCUMENT')}
      />

      {/* Chat Header */}
      <header className="min-h-16 px-3 sm:px-4 pt-[env(safe-area-inset-top)] bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="md:hidden min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <Avatar
            name={conversation.peerName}
            photoUrl={conversation.peerPhotoUrl}
            online={peerContact?.online}
          />

          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
              {conversation.peerName}
            </h2>
            <p
              className={`text-xs truncate ${
                isPeerTyping
                  ? 'text-[#0E4DA4] font-semibold'
                  : peerContact?.online
                  ? 'text-emerald-700 font-medium'
                  : 'text-slate-500'
              }`}
            >
              {statusText || conversation.peerEmail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <span className="hidden lg:inline text-xs text-slate-400 truncate max-w-[160px] mr-1">
            {conversation.peerEmail}
          </span>
          <button
            type="button"
            onClick={() => onStartCall('AUDIO')}
            aria-label={`Voice call ${conversation.peerName}`}
            title="Voice call"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer"
          >
            <Phone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall('VIDEO')}
            aria-label={`Video call ${conversation.peerName}`}
            title="Video call"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer"
          >
            <Video className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setSearchText('');
            }}
            aria-label="Search in conversation"
            title="Search messages in this chat"
            className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              searchOpen
                ? 'bg-[#EBF2FC] text-[#0E4DA4]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* In-Chat Search Bar */}
      {searchOpen && (
        <div className="px-3 sm:px-4 py-2 bg-white border-b border-slate-200 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="search"
            autoFocus
            aria-label="Search messages in chat"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setActiveMatchIdx(0);
            }}
            placeholder="Find in conversation..."
            className="flex-1 min-w-0 h-9 px-2 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {searchText.trim() && (
            <span className="text-xs text-slate-500 tabular-nums shrink-0">
              {searchMatches.length === 0
                ? '0 matches'
                : `${activeMatchIdx + 1} / ${searchMatches.length}`}
            </span>
          )}
          <button
            type="button"
            disabled={searchMatches.length === 0}
            aria-label="Previous match"
            onClick={() =>
              setActiveMatchIdx((i) =>
                searchMatches.length === 0 ? 0 : (i - 1 + searchMatches.length) % searchMatches.length,
              )
            }
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={searchMatches.length === 0}
            aria-label="Next match"
            onClick={() =>
              setActiveMatchIdx((i) =>
                searchMatches.length === 0 ? 0 : (i + 1) % searchMatches.length,
              )
            }
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Close chat search"
            onClick={() => {
              setSearchOpen(false);
              setSearchText('');
            }}
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline Queue Banner */}
      {(isOffline || outboxCountForChat > 0) && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900 shrink-0">
          <div className="flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isOffline
                ? `Offline — ${outboxCountForChat} message${outboxCountForChat === 1 ? '' : 's'} queued in local storage.`
                : `Flushing ${outboxCountForChat} queued message${outboxCountForChat === 1 ? '' : 's'}...`}
            </span>
          </div>
          {!isOffline && outboxCountForChat > 0 && (
            <button
              type="button"
              onClick={onFlushOutbox}
              className="inline-flex items-center gap-1 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Retry now
            </button>
          )}
        </div>
      )}

      {/* Messages List */}
      <div
        data-testid="message-list"
        onClick={() => {
          if (activeActionMsgId) setActiveActionMsgId(null);
          if (confirmDeleteMsgId) setConfirmDeleteMsgId(null);
          if (attachMenuOpen) setAttachMenuOpen(false);
        }}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3"
      >
        {visibleMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center py-12">
            <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 max-w-xs">
              <p className="text-sm font-semibold text-slate-800 mb-1">
                Say hello to {conversation.peerName}
              </p>
              <p className="text-xs text-slate-500">
                Send text, original-quality photos, voice notes, videos, or documents — everything queues offline safely.
              </p>
            </div>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = msg.senderId === currentUid;
            const isDeletedAll = Boolean(msg.deletedForEveryone);
            const reactionEntries = Object.entries(msg.reactions || {});
            const isMenuOpen = activeActionMsgId === msg.id;
            const isConfirmDelete = confirmDeleteMsgId === msg.id;
            const isHighlighted = highlightedMsgId === msg.id;

            return (
              <div
                key={msg.clientMsgId}
                ref={(el) => {
                  msgRefs.current[msg.id] = el;
                }}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`relative flex items-end gap-1.5 max-w-[88%] sm:max-w-[70%] ${
                    isMine ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {/* Bubble */}
                  <div
                    className={`rounded-2xl px-4 py-2.5 shadow-2xs transition-colors ${
                      isHighlighted
                        ? 'ring-2 ring-[#0E4DA4] bg-[#DCE8FA]'
                        : isDeletedAll
                        ? 'bg-slate-100 border border-dashed border-slate-300 text-slate-500'
                        : isMine
                        ? 'bg-[#EBF2FC] border border-[#0E4DA4]/20 text-slate-900 rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                    }`}
                  >
                    {!isDeletedAll && msg.forwarded && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 italic mb-1">
                        <Forward className="w-3 h-3" />
                        <span>Forwarded</span>
                      </div>
                    )}

                    {!isDeletedAll && msg.replyTo && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          scrollToMessage(msg.replyTo!.messageId);
                        }}
                        className={`w-full text-left mb-2 rounded-xl px-3 py-2 border text-xs transition-colors cursor-pointer ${
                          isMine
                            ? 'bg-white/75 border-[#0E4DA4]/20 hover:bg-white'
                            : 'bg-[#F5F8FC] border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <p className="font-semibold text-[#0E4DA4] truncate">
                          {msg.replyTo.senderId === currentUid ? 'You' : msg.replyTo.senderName}
                        </p>
                        <p className="text-slate-600 truncate mt-0.5">{msg.replyTo.snippet}</p>
                      </button>
                    )}

                    {isDeletedAll ? (
                      <p className="text-xs italic text-slate-500">
                        {isMine ? 'You deleted this message' : 'This message was deleted'}
                      </p>
                    ) : (
                      <>
                        {msg.type !== 'TEXT' && (
                          <MediaMessageContent
                            message={msg}
                            isMine={isMine}
                            onRequestHydrate={onRequestHydrateAttachment}
                            attachmentError={
                              msg.attachmentId ? attachmentErrors[msg.attachmentId] : undefined
                            }
                          />
                        )}

                        {msg.body && (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {renderHighlightedText(msg.body, searchText)}
                          </p>
                        )}
                      </>
                    )}

                    <div className="mt-1 flex items-center justify-end gap-1.5">
                      {msg.editedAt && !isDeletedAll && (
                        <span className="text-[11px] text-slate-400">Edited</span>
                      )}
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {formatTimeShort(msg.createdAt)}
                      </span>
                      {isMine && !isDeletedAll && <MessageTicks status={msg.status} />}
                    </div>
                  </div>

                  {/* Message Action Trigger */}
                  <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      aria-label={`Actions for message ${msg.body ? msg.body.slice(0, 24) : msg.type}`}
                      onClick={(e) => {
                        setConfirmDeleteMsgId(null);
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActionMenuPlacement(rect.top < 320 ? 'down' : 'up');
                        setActiveActionMsgId((cur) => (cur === msg.id ? null : msg.id));
                      }}
                      className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {isMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40 bg-slate-900/35 sm:hidden"
                          onClick={() => {
                            setActiveActionMsgId(null);
                            setConfirmDeleteMsgId(null);
                          }}
                        />
                        <div
                          role="menu"
                          className={`fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-white border-t border-slate-200 shadow-2xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 sm:pb-2 sm:p-2 sm:space-y-1.5 sm:rounded-2xl sm:border sm:shadow-lg sm:inset-auto sm:w-56 sm:absolute ${
                            actionMenuPlacement === 'down' ? 'sm:top-10' : 'sm:bottom-10'
                          } ${isMine ? 'sm:right-0' : 'sm:left-0'}`}
                        >
                        {!isDeletedAll && (
                          <>
                            <div className="flex items-center justify-between gap-1 px-1 pb-1.5 border-b border-slate-100">
                              {QUICK_REACTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  aria-label={`React ${emoji}`}
                                  onClick={() => {
                                    setActiveActionMsgId(null);
                                    void onToggleReaction(msg, emoji);
                                  }}
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-base hover:bg-[#EBF2FC] cursor-pointer ${
                                    msg.reactions?.[currentUid] === emoji ? 'bg-[#EBF2FC]' : ''
                                  }`}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveActionMsgId(null);
                                setEditingMsg(null);
                                setReplyingTo(
                                  makeReplySnapshot(
                                    msg,
                                    isMine ? 'You' : conversation.peerName,
                                  ),
                                );
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                            >
                              <Reply className="w-3.5 h-3.5 text-[#0E4DA4]" />
                              Reply
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveActionMsgId(null);
                                onOpenForward(msg);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                            >
                              <Forward className="w-3.5 h-3.5 text-[#0E4DA4]" />
                              Forward
                            </button>

                            {isMine && msg.type === 'TEXT' && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveActionMsgId(null);
                                  setReplyingTo(null);
                                  setStagedMedia(null);
                                  setEditingMsg(msg);
                                  setDraft(msg.body);
                                }}
                                className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[#0E4DA4]" />
                                Edit
                              </button>
                            )}
                          </>
                        )}

                        {!isConfirmDelete ? (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => setConfirmDeleteMsgId(msg.id)}
                            className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        ) : (
                          <div className="pt-1 border-t border-slate-100 space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionMsgId(null);
                                setConfirmDeleteMsgId(null);
                                void onDeleteForMe(msg);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              Delete for me
                            </button>
                            {isMine && !isDeletedAll && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMsgId(null);
                                  setConfirmDeleteMsgId(null);
                                  void onDeleteForEveryone(msg);
                                }}
                                className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                Delete for everyone
                              </button>
                            )}
                          </div>
                        )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Reaction Bar */}
                {!isDeletedAll && reactionEntries.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1 px-1">
                    {reactionEntries.map(([uid, emoji]) => {
                      const isOwnReaction = uid === currentUid;
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => void onToggleReaction(msg, emoji)}
                          aria-label={`Reaction ${emoji}`}
                          className={`px-2 py-0.5 rounded-full border text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isOwnReaction
                              ? 'bg-[#EBF2FC] border-[#0E4DA4]/40 text-[#0E4DA4]'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{emoji}</span>
                          {isOwnReaction && <span className="text-[10px] font-semibold">You</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}

        {isPeerTyping && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-xs font-medium text-[#0E4DA4]">
              {conversation.peerName} is typing...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Media Notice / Compression Error */}
      {mediaNotice && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-800 flex items-center justify-between gap-2 shrink-0">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={() => setMediaNotice(null)}
            aria-label="Dismiss media notice"
            className="text-red-700 hover:text-red-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Reply / Edit Banner */}
      {(replyingTo || editingMsg) && (
        <div className="px-4 py-2 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {editingMsg ? (
              <Pencil className="w-4 h-4 text-[#0E4DA4] shrink-0" />
            ) : (
              <Reply className="w-4 h-4 text-[#0E4DA4] shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0E4DA4] truncate">
                {editingMsg
                  ? 'Editing message'
                  : `Replying to ${replyingTo!.senderId === currentUid ? 'yourself' : replyingTo!.senderName}`}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {editingMsg ? formatMessagePreview(editingMsg) : replyingTo!.snippet}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={editingMsg ? 'Cancel edit' : 'Cancel reply'}
            onClick={() => {
              if (editingMsg) setDraft('');
              setEditingMsg(null);
              setReplyingTo(null);
            }}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Staged Media Preview */}
      {stagedMedia && (
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {stagedMedia.type === 'IMAGE' ? (
              <img
                src={stagedMedia.dataUrl}
                alt="Staged photo preview"
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
                {stagedMedia.type === 'VIDEO' ? (
                  <Film className="w-4 h-4" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {stagedMedia.fileName}
              </p>
              <p className="text-[11px] text-[#0E4DA4] tabular-nums">
                {formatBytes(stagedMedia.compressedBytes)}
                {stagedMedia.type === 'IMAGE'
                  ? ' · Original quality (uncompressed)'
                  : stagedSavingsPct > 0
                  ? ` · Compressed from ${formatBytes(stagedMedia.originalBytes)} (${stagedSavingsPct}% saved)`
                  : ' · Ready to send'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Remove attachment"
            onClick={() => setStagedMedia(null)}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Composer */}
      {isRecording ? (
        <div className="px-3 sm:px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
            <span className="text-sm font-semibold text-slate-900 tabular-nums">
              Recording {formatDurationSec(recordSeconds)}
            </span>
            <span className="hidden sm:inline text-xs text-slate-500">
              Voice note (max 1:00)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cancelVoiceRecording}
              className="h-10 px-3 sm:px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void stopAndSendVoice()}
              aria-label="Stop and send voice note"
              className="h-10 px-3.5 sm:px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#093575] cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Send Voice
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="px-3 sm:px-4 py-2.5 sm:py-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-2 shrink-0 relative"
        >
          {!editingMsg && (
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={isCompressing}
                aria-label="Attach photo, video, or document"
                onClick={() => setAttachMenuOpen((v) => !v)}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 bg-[#F5F8FC] text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              {attachMenuOpen && (
                <div
                  role="menu"
                  aria-label="Attachment options"
                  className="absolute bottom-14 left-0 z-30 w-56 rounded-2xl bg-white border border-slate-200 shadow-lg p-2 space-y-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] hover:text-[#0E4DA4] flex items-center gap-2.5 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-[#0E4DA4]" />
                    Photo (original quality)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => videoInputRef.current?.click()}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] hover:text-[#0E4DA4] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-[#0E4DA4]" />
                    Video clip (&le; 12 MB)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => docInputRef.current?.click()}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] hover:text-[#0E4DA4] flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#0E4DA4]" />
                    Document (&le; 12 MB)
                  </button>
                </div>
              )}
            </div>
          )}

          <input
            type="text"
            aria-label="Message input"
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder={
              isCompressing
                ? 'Preparing media...'
                : stagedMedia
                ? 'Add a caption (optional)...'
                : editingMsg
                ? 'Update your message...'
                : 'Type a message...'
            }
            maxLength={4000}
            className="flex-1 min-w-0 h-11 px-3.5 sm:px-4 rounded-xl bg-[#F5F8FC] border border-slate-200 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
          />

          {!canSend && !editingMsg ? (
            <button
              type="button"
              aria-label="Record voice note"
              onClick={() => void startVoiceRecording()}
              className="min-w-[44px] min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] font-semibold text-sm inline-flex items-center justify-center gap-1.5 hover:bg-[#DCE8FA] transition-colors cursor-pointer shrink-0"
            >
              <Mic className="w-4 h-4" />
              <span className="hidden sm:inline">Voice</span>
            </button>
          ) : (
            <button
              type="submit"
              aria-label={editingMsg ? 'Save edited message' : 'Send message'}
              disabled={!canSend}
              className="min-w-[44px] min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#0E4DA4] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#093575] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{editingMsg ? 'Save' : 'Send'}</span>
            </button>
          )}
        </form>
      )}
    </main>
  );
}
