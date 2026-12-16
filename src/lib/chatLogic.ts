export type MessageStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ';
export type MessageType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'VOICE';
export type ContactRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  about: string;
  photoUrl: string;
  privacyLastSeen: 'everyone' | 'contacts' | 'nobody';
  privacyReadReceipts: boolean;
}

export interface DirectoryUser {
  uid: string;
  displayName: string;
  about: string;
  photoUrl: string;
  discoverable: boolean;
  updatedAt: string;
}

export interface ContactRequestItem {
  id: string;
  participantIds: string[];
  fromUid: string;
  toUid: string;
  fromName: string;
  fromAbout: string;
  fromPhotoUrl: string;
  toName: string;
  toAbout: string;
  toPhotoUrl: string;
  status: ContactRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ContactItem {
  contactUid: string;
  displayName: string;
  email: string;
  about: string;
  photoUrl: string;
  online: boolean;
  lastSeenAt: string | null;
}

export interface ReplySnapshot {
  messageId: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  clientMsgId: string;
  conversationId: string;
  senderId: string;
  senderDeviceId: string;
  type: MessageType;
  body: string;
  attachmentId?: string;
  mediaName?: string;
  mediaMime?: string;
  mediaSize?: number;
  mediaOriginalSize?: number;
  mediaDurationSec?: number;
  mediaDataUrl?: string;
  replyTo?: ReplySnapshot;
  forwarded?: boolean;
  reactions?: Record<string, string>;
  editedAt?: string;
  deletedFor?: string[];
  deletedForEveryone?: boolean;
  encryptionVersion: 0;
  status: MessageStatus;
  createdAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export type CallType = 'AUDIO' | 'VIDEO';
export type CallStatus = 'RINGING' | 'CONNECTED' | 'ENDED' | 'DECLINED' | 'MISSED';

export interface CallSession {
  id: string;
  conversationId: string;
  participantIds: string[];
  callerUid: string;
  callerName: string;
  callerPhotoUrl: string;
  calleeUid: string;
  calleeName: string;
  calleePhotoUrl: string;
  callType: CallType;
  status: CallStatus;
  offer?: { type: 'offer' | 'answer'; sdp: string };
  answer?: { type: 'offer' | 'answer'; sdp: string };
  createdAt: string;
  updatedAt: string;
  endedAt?: string;
}

export interface ConversationSummary {
  id: string;
  peerUid: string;
  peerName: string;
  peerEmail: string;
  peerPhotoUrl: string;
  lastMessageText: string;
  lastMessageAt: string;
  lastMessageSenderId: string;
  unreadCount: number;
  receivedCount?: number;
}

export interface OutboxQueueItem {
  clientMsgId: string;
  conversationId: string;
  recipientUid: string;
  type: MessageType;
  body: string;
  attachmentId?: string;
  mediaName?: string;
  mediaMime?: string;
  mediaSize?: number;
  mediaOriginalSize?: number;
  mediaDurationSec?: number;
  mediaDataUrl?: string;
  replyTo?: ReplySnapshot;
  forwarded?: boolean;
  createdAt: string;
  attempts: number;
  nextRetryAt: number;
}

const EMAIL_PEPPER = 'chatme_biroblue_contact_v1';

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidGmailOrEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function hashEmailForIndex(rawEmail: string): Promise<string> {
  const normalized = normalizeEmail(rawEmail);
  const bytes = new TextEncoder().encode(`${EMAIL_PEPPER}:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function makeDirectConversationId(uidA: string, uidB: string): string {
  if (!uidA || !uidB || uidA === uidB) {
    throw new Error('Conversation requires two distinct users.');
  }
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

export function makeClientId(prefix = 'msg'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const STATUS_RANK: Record<MessageStatus, number> = {
  PENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

export function mergeMessageStatus(current: MessageStatus, incoming: MessageStatus): MessageStatus {
  return STATUS_RANK[incoming] > STATUS_RANK[current] ? incoming : current;
}

export function upsertChatMessage(list: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  const idx = list.findIndex(
    (m) => m.id === incoming.id || m.clientMsgId === incoming.clientMsgId,
  );
  if (idx === -1) {
    return [...list, incoming].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const existing = list[idx];
  const merged: ChatMessage = {
    ...existing,
    ...incoming,
    mediaDataUrl: incoming.mediaDataUrl ?? existing.mediaDataUrl,
    status: mergeMessageStatus(existing.status, incoming.status),
  };
  const copy = [...list];
  copy[idx] = merged;
  return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function enqueueOutbox(queue: OutboxQueueItem[], item: OutboxQueueItem): OutboxQueueItem[] {
  if (queue.some((q) => q.clientMsgId === item.clientMsgId)) return queue;
  return [...queue, item];
}

export function computeBackoffMs(attempts: number): number {
  const clamped = Math.max(0, Math.min(attempts, 8));
  return Math.min(1000 * Math.pow(2, clamped), 30000);
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatPresenceText(
  online: boolean,
  lastSeenAt: string | null,
  privacyLastSeen: 'everyone' | 'contacts' | 'nobody' = 'everyone',
  nowMs = Date.now(),
): string {
  if (privacyLastSeen === 'nobody') return '';
  if (online) return 'online';
  if (!lastSeenAt) return 'offline';
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(lastSeenAt)) / 1000));
  if (Number.isNaN(diffSec)) return 'offline';
  if (diffSec < 60) return 'last seen just now';
  if (diffSec < 3600) return `last seen ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `last seen ${Math.floor(diffSec / 3600)}h ago`;
  return `last seen ${new Date(lastSeenAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDurationSec(seconds?: number): string {
  const total = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatMessagePreview(msg: Pick<ChatMessage, 'type' | 'body' | 'mediaName' | 'mediaDurationSec' | 'deletedForEveryone'>): string {
  if (msg.deletedForEveryone) return 'This message was deleted';
  switch (msg.type) {
    case 'IMAGE':
      return msg.body ? `Photo: ${msg.body}` : 'Photo';
    case 'VIDEO':
      return msg.body ? `Video: ${msg.body}` : 'Video clip';
    case 'VOICE':
      return `Voice note (${formatDurationSec(msg.mediaDurationSec)})`;
    case 'DOCUMENT':
      return msg.mediaName ? `Document: ${msg.mediaName}` : 'Document';
    default:
      return msg.body;
  }
}

export function makeReplySnapshot(msg: ChatMessage, senderName: string): ReplySnapshot {
  const snippet = formatMessagePreview(msg).slice(0, 140);
  return {
    messageId: msg.id,
    senderId: msg.senderId,
    senderName: senderName.slice(0, 80) || 'Contact',
    type: msg.type,
    snippet,
  };
}

export function toggleReactionMap(
  current: Record<string, string> | undefined,
  uid: string,
  emoji: string,
): Record<string, string> {
  const next: Record<string, string> = { ...(current || {}) };
  if (next[uid] === emoji) {
    delete next[uid];
  } else {
    next[uid] = emoji;
  }
  return next;
}

export function isMessageVisibleToUser(msg: ChatMessage, uid: string): boolean {
  return !msg.deletedFor || !msg.deletedFor.includes(uid);
}

export function searchMessages(messages: ChatMessage[], queryText: string, uid: string): string[] {
  const q = queryText.trim().toLowerCase();
  if (!q) return [];
  return messages
    .filter((m) => isMessageVisibleToUser(m, uid) && !m.deletedForEveryone)
    .filter(
      (m) =>
        m.body.toLowerCase().includes(q) ||
        (m.mediaName && m.mediaName.toLowerCase().includes(q)) ||
        (m.replyTo?.snippet && m.replyTo.snippet.toLowerCase().includes(q)),
    )
    .map((m) => m.id);
}

export function validateSafeMediaUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:audio/') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('data:application/') ||
    trimmed.startsWith('data:text/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  return null;
}

export type DirectoryRelationship =
  | 'self'
  | 'contact'
  | 'incoming_pending'
  | 'outgoing_pending'
  | 'declined'
  | 'none';

export function getContactRelationship(
  targetUid: string,
  currentUid: string,
  contacts: ContactItem[],
  requests: ContactRequestItem[],
): DirectoryRelationship {
  if (targetUid === currentUid) return 'self';
  if (contacts.some((c) => c.contactUid === targetUid)) return 'contact';
  const req = requests.find(
    (r) => r.participantIds.includes(targetUid) && r.participantIds.includes(currentUid),
  );
  if (!req) return 'none';
  if (req.status === 'ACCEPTED') return 'contact';
  if (req.status === 'DECLINED') return 'declined';
  return req.toUid === currentUid ? 'incoming_pending' : 'outgoing_pending';
}
