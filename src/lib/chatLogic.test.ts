import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBackoffMs,
  enqueueOutbox,
  formatBytes,
  formatDurationSec,
  formatMessagePreview,
  formatPresenceText,
  getContactRelationship,
  getInitials,
  hashEmailForIndex,
  isMessageVisibleToUser,
  isValidGmailOrEmail,
  makeDirectConversationId,
  makeReplySnapshot,
  mergeMessageStatus,
  searchMessages,
  toggleReactionMap,
  upsertChatMessage,
  validateSafeMediaUrl,
  type ChatMessage,
  type ContactItem,
  type ContactRequestItem,
} from './chatLogic';

test('email validation and deterministic index hashing', async () => {
  assert.equal(isValidGmailOrEmail('tunde.adebayo@gmail.com'), true);
  assert.equal(isValidGmailOrEmail('bad-email'), false);
  const a = await hashEmailForIndex('Tunde@Gmail.com');
  const b = await hashEmailForIndex(' tunde@gmail.com ');
  assert.equal(a, b);
  assert.equal(a.length, 64);
});

test('upsertChatMessage deduplicates by clientMsgId and only upgrades status', () => {
  const base: ChatMessage = {
    id: 'm1',
    clientMsgId: 'm1',
    conversationId: 'u1__u2',
    senderId: 'u1',
    senderDeviceId: 'd1',
    type: 'TEXT',
    body: 'Hello from Lagos',
    encryptionVersion: 0,
    status: 'DELIVERED',
    createdAt: '2026-01-01T10:00:00.000Z',
  };
  const downgradedAttempt: ChatMessage = { ...base, status: 'SENT' };
  const after1 = upsertChatMessage([base], downgradedAttempt);
  assert.equal(after1.length, 1);
  assert.equal(after1[0].status, 'DELIVERED');

  const readUpdate: ChatMessage = { ...base, status: 'READ' };
  const after2 = upsertChatMessage(after1, readUpdate);
  assert.equal(after2[0].status, 'READ');
});

test('mergeMessageStatus prevents tick regression', () => {
  assert.equal(mergeMessageStatus('PENDING', 'SENT'), 'SENT');
  assert.equal(mergeMessageStatus('READ', 'SENT'), 'READ');
});

test('outbox enqueue prevents duplicates and backoff caps at 30s', () => {
  const q1 = enqueueOutbox([], {
    clientMsgId: 'c1',
    conversationId: 'a__b',
    recipientUid: 'b',
    type: 'TEXT',
    body: 'Testing',
    createdAt: '2026-01-01T10:00:00.000Z',
    attempts: 0,
    nextRetryAt: 0,
  });
  const q2 = enqueueOutbox(q1, q1[0]);
  assert.equal(q2.length, 1);
  assert.equal(computeBackoffMs(0), 1000);
  assert.equal(computeBackoffMs(6), 30000);
});

test('presence and conversation helpers format accurately', () => {
  assert.equal(makeDirectConversationId('z', 'a'), 'a__z');
  assert.equal(formatPresenceText(true, null, 'everyone'), 'online');
  assert.equal(formatPresenceText(true, null, 'nobody'), '');
  assert.equal(getInitials('Chidinma Okafor'), 'CO');
});

test('Phase 2 reactions, replies, visibility, search, and media URL sanitization', () => {
  const r1 = toggleReactionMap(undefined, 'u1', '👍');
  assert.deepEqual(r1, { u1: '👍' });
  const r2 = toggleReactionMap(r1, 'u1', '👍');
  assert.deepEqual(r2, {});
  const r3 = toggleReactionMap(r1, 'u2', '❤️');
  assert.deepEqual(r3, { u1: '👍', u2: '❤️' });

  const msg: ChatMessage = {
    id: 'm_doc',
    clientMsgId: 'm_doc',
    conversationId: 'u1__u2',
    senderId: 'u1',
    senderDeviceId: 'd1',
    type: 'DOCUMENT',
    body: 'Invoice for Ikeja office',
    mediaName: 'invoice.pdf',
    mediaSize: 64512,
    encryptionVersion: 0,
    status: 'READ',
    createdAt: '2026-01-01T10:05:00.000Z',
  };

  assert.equal(formatBytes(msg.mediaSize), '63 KB');
  assert.equal(formatDurationSec(74), '1:14');
  assert.equal(formatMessagePreview(msg), 'Document: invoice.pdf');
  assert.equal(makeReplySnapshot(msg, 'Tunde').snippet, 'Document: invoice.pdf');

  assert.equal(isMessageVisibleToUser(msg, 'u1'), true);
  assert.equal(isMessageVisibleToUser({ ...msg, deletedFor: ['u1'] }, 'u1'), false);
  assert.equal(isMessageVisibleToUser({ ...msg, deletedFor: ['u1'] }, 'u2'), true);

  assert.deepEqual(searchMessages([msg], 'invoice', 'u1'), ['m_doc']);
  assert.deepEqual(searchMessages([{ ...msg, deletedForEveryone: true }], 'invoice', 'u1'), []);

  assert.equal(validateSafeMediaUrl('javascript:alert(1)'), null);
  assert.equal(validateSafeMediaUrl('data:image/webp;base64,abc'), 'data:image/webp;base64,abc');
});

test('getContactRelationship resolves saved contacts, incoming, outgoing, and declined requests', () => {
  const contacts: ContactItem[] = [
    {
      contactUid: 'u_saved',
      displayName: 'Saved User',
      email: '',
      about: '',
      photoUrl: '',
      online: false,
      lastSeenAt: null,
    },
  ];
  const requests: ContactRequestItem[] = [
    {
      id: 'me__u_in',
      participantIds: ['me', 'u_in'],
      fromUid: 'u_in',
      toUid: 'me',
      fromName: 'Incoming',
      fromAbout: '',
      fromPhotoUrl: '',
      toName: 'Me',
      toAbout: '',
      toPhotoUrl: '',
      status: 'PENDING',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'me__u_out',
      participantIds: ['me', 'u_out'],
      fromUid: 'me',
      toUid: 'u_out',
      fromName: 'Me',
      fromAbout: '',
      fromPhotoUrl: '',
      toName: 'Outgoing',
      toAbout: '',
      toPhotoUrl: '',
      status: 'PENDING',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'me__u_dec',
      participantIds: ['me', 'u_dec'],
      fromUid: 'me',
      toUid: 'u_dec',
      fromName: 'Me',
      fromAbout: '',
      fromPhotoUrl: '',
      toName: 'Declined',
      toAbout: '',
      toPhotoUrl: '',
      status: 'DECLINED',
      createdAt: '',
      updatedAt: '',
    },
  ];

  assert.equal(getContactRelationship('me', 'me', contacts, requests), 'self');
  assert.equal(getContactRelationship('u_saved', 'me', contacts, requests), 'contact');
  assert.equal(getContactRelationship('u_in', 'me', contacts, requests), 'incoming_pending');
  assert.equal(getContactRelationship('u_out', 'me', contacts, requests), 'outgoing_pending');
  assert.equal(getContactRelationship('u_dec', 'me', contacts, requests), 'declined');
  assert.equal(getContactRelationship('u_new', 'me', contacts, requests), 'none');
});
