# ChatMe Firestore Security Specification (Phase 2)

## 1. Data Invariants
1. **Owner-Only PII**: `/users/{userId}` and its `/contacts` and `/devices` subcollections are readable and writable exclusively by `request.auth.uid == userId` with verified Gmail auth (`email_verified == true`).
2. **PII-Free Registered User Directory**: `/directory/{userId}` omits email PII (`uid`, `displayName`, `about`, `photoUrl`, `discoverable`, `updatedAt`), enforces `resource.data.discoverable == true` on `list`, and is writable only by `userId == request.auth.uid`.
3. **Participant-Gated Contact Requests**: `/contactRequests/{requestId}` requires exactly 2 distinct UIDs in `participantIds`. Only `fromUid` can send a `PENDING` request; only `toUid` can transition `PENDING -> ACCEPTED | DECLINED`; only participants can read, cancel, or clear a request.
4. **Zero-Scraping Contact Discovery**: `/emailIndex/{emailHash}` omits raw email strings and forbids `list` queries.
5. **Strict 1-to-1 Conversation Membership & Master Gate**: `/conversations/{conversationId}` and its `/messages`, `/attachments`, and `/typing` subcollections enforce 2-member participation via `get()`.
6. **Phase 2 Message Action Isolation**:
   - Message `create`: sender only, `status == 'SENT'`, `createdAt == request.time`.
   - Receipt update: recipient only (`status`, `deliveredAt`, `readAt`).
   - Edit message: sender only when not deleted for everyone (`body`, `editedAt == request.time`).
   - Delete for everyone: sender only (`deletedForEveryone == true`, `body == ''`, `editedAt == request.time`).
   - Delete for me: any member can append only their own `request.auth.uid` to `deletedFor` (`size() <= 2`).
   - Reactions: any member can set or remove only their own `request.auth.uid` key inside `reactions`.
   - Attachments: write-once (`allow update: if false`), bounded (`<= 750,000` chars dataUrl), `allow list: if false` (direct `get` only).

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/{uid}` or `/directory/{uid}`.
2. Spoofed token with `email_verified: false` attempting profile or directory write.
3. Non-owner reading `/users/{otherUid}` (PII leak) or listing `/directory` entries where `discoverable == false`.
4. Blanket `list` query against `/emailIndex`, `/presence`, or `/conversations/{id}/attachments`.
5. Creating a `/contactRequests/{id}` pretending `fromUid` is another user or auto-setting `status: 'ACCEPTED'`.
6. Sender accepting their own `/contactRequests/{id}` instead of `toUid`.
7. Shadow field injection (`isAdmin: true`) on `/users`, `/directory`, `/contactRequests`, or `/messages`.
8. Oversized attachment payload (`> 750,000` chars) or oversized `body` (`> 4000` chars).
9. Recipient editing sender's `body` or calling `deletedForEveryone: true` on another user's message.
10. Participant writing a reaction under the other user's UID key inside `reactions`.
11. Mutating an immutable `/attachments/{attachmentId}` document after creation.
12. Sender removing someone else's UID from `deletedFor` or forging `createdAt`.
