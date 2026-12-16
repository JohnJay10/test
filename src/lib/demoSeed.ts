import {
  makeDirectConversationId,
  type ChatMessage,
  type ContactItem,
  type ContactRequestItem,
  type ConversationSummary,
  type DirectoryUser,
  type UserProfile,
} from './chatLogic';

export const DEMO_USER: UserProfile = {
  uid: 'demo_john_lagos',
  email: 'jaiyeolah.john@gmail.com',
  displayName: 'John Jaiyeola',
  about: 'Building ChatMe in Lagos',
  photoUrl: '',
  privacyLastSeen: 'everyone',
  privacyReadReceipts: true,
};

export const DEMO_CONTACTS: ContactItem[] = [
  {
    contactUid: 'demo_tunde',
    displayName: 'Tunde Adebayo',
    email: 'tunde.adebayo@gmail.com',
    about: 'Product Designer · Ikeja',
    photoUrl: '',
    online: true,
    lastSeenAt: new Date().toISOString(),
  },
  {
    contactUid: 'demo_chidinma',
    displayName: 'Chidinma Okafor',
    email: 'chidinma.okafor@gmail.com',
    about: 'At work, text me anytime',
    photoUrl: '',
    online: false,
    lastSeenAt: new Date(Date.now() - 18 * 60_000).toISOString(),
  },
  {
    contactUid: 'demo_musa',
    displayName: 'Musa Ibrahim',
    email: 'musa.ibrahim@gmail.com',
    about: 'Abuja · Available',
    photoUrl: '',
    online: true,
    lastSeenAt: new Date().toISOString(),
  },
];

export const DEMO_DIRECTORY_CANDIDATES: ContactItem[] = [
  {
    contactUid: 'demo_ada',
    displayName: 'Adaeze Nwosu',
    email: 'ada.nwosu@gmail.com',
    about: 'Enugu · Always connected',
    photoUrl: '',
    online: true,
    lastSeenAt: new Date().toISOString(),
  },
  {
    contactUid: 'demo_segun',
    displayName: 'Segun Balogun',
    email: 'segun.balogun@gmail.com',
    about: 'Yaba Tech Hub',
    photoUrl: '',
    online: false,
    lastSeenAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
  },
  {
    contactUid: 'demo_zainab',
    displayName: 'Zainab Bello',
    email: 'zainab.bello@gmail.com',
    about: 'Kano · Fintech PM',
    photoUrl: '',
    online: true,
    lastSeenAt: new Date().toISOString(),
  },
];

export const DEMO_DIRECTORY_USERS: DirectoryUser[] = [
  ...DEMO_CONTACTS.map((c) => ({
    uid: c.contactUid,
    displayName: c.displayName,
    about: c.about,
    photoUrl: c.photoUrl,
    discoverable: true,
    updatedAt: new Date().toISOString(),
  })),
  ...DEMO_DIRECTORY_CANDIDATES.map((c) => ({
    uid: c.contactUid,
    displayName: c.displayName,
    about: c.about,
    photoUrl: c.photoUrl,
    discoverable: true,
    updatedAt: new Date().toISOString(),
  })),
];

export function buildInitialDemoState(): {
  user: UserProfile;
  contacts: ContactItem[];
  directoryUsers: DirectoryUser[];
  contactRequests: ContactRequestItem[];
  conversations: ConversationSummary[];
  messagesByConv: Record<string, ChatMessage[]>;
} {
  const convTunde = makeDirectConversationId(DEMO_USER.uid, 'demo_tunde');
  const convChidinma = makeDirectConversationId(DEMO_USER.uid, 'demo_chidinma');

  const t1 = new Date(Date.now() - 42 * 60_000).toISOString();
  const t2 = new Date(Date.now() - 40 * 60_000).toISOString();
  const t3 = new Date(Date.now() - 12 * 60_000).toISOString();

  const initialRequests: ContactRequestItem[] = [
    {
      id: makeDirectConversationId('demo_ada', DEMO_USER.uid),
      participantIds: [DEMO_USER.uid, 'demo_ada'].sort(),
      fromUid: 'demo_ada',
      toUid: DEMO_USER.uid,
      fromName: 'Adaeze Nwosu',
      fromAbout: 'Enugu · Always connected',
      fromPhotoUrl: '',
      toName: DEMO_USER.displayName,
      toAbout: DEMO_USER.about,
      toPhotoUrl: '',
      status: 'PENDING',
      createdAt: t2,
      updatedAt: t2,
    },
    {
      id: makeDirectConversationId('demo_zainab', DEMO_USER.uid),
      participantIds: [DEMO_USER.uid, 'demo_zainab'].sort(),
      fromUid: 'demo_zainab',
      toUid: DEMO_USER.uid,
      fromName: 'Zainab Bello',
      fromAbout: 'Kano · Fintech PM',
      fromPhotoUrl: '',
      toName: DEMO_USER.displayName,
      toAbout: DEMO_USER.about,
      toPhotoUrl: '',
      status: 'PENDING',
      createdAt: t3,
      updatedAt: t3,
    },
  ];

  return {
    user: DEMO_USER,
    contacts: DEMO_CONTACTS,
    directoryUsers: DEMO_DIRECTORY_USERS,
    contactRequests: initialRequests,
    conversations: [
      {
        id: convTunde,
        peerUid: 'demo_tunde',
        peerName: 'Tunde Adebayo',
        peerEmail: 'tunde.adebayo@gmail.com',
        peerPhotoUrl: '',
        lastMessageText: 'The new BiroBlue ticks look super clean!',
        lastMessageAt: t2,
        lastMessageSenderId: 'demo_tunde',
        unreadCount: 0,
      },
      {
        id: convChidinma,
        peerUid: 'demo_chidinma',
        peerName: 'Chidinma Okafor',
        peerEmail: 'chidinma.okafor@gmail.com',
        peerPhotoUrl: '',
        lastMessageText: 'Send the location once network stabilizes.',
        lastMessageAt: t3,
        lastMessageSenderId: 'demo_chidinma',
        unreadCount: 1,
      },
    ],
    messagesByConv: {
      [convTunde]: [
        {
          id: 'seed_msg_1',
          clientMsgId: 'seed_msg_1',
          conversationId: convTunde,
          senderId: DEMO_USER.uid,
          senderDeviceId: 'web_demo',
          type: 'TEXT',
          body: 'Testing ChatMe on my data plan — super fast!',
          reactions: { demo_tunde: '👍' },
          encryptionVersion: 0,
          status: 'READ',
          createdAt: t1,
          deliveredAt: t1,
          readAt: t1,
        },
        {
          id: 'seed_msg_2',
          clientMsgId: 'seed_msg_2',
          conversationId: convTunde,
          senderId: 'demo_tunde',
          senderDeviceId: 'android_tunde',
          type: 'TEXT',
          body: 'The new BiroBlue ticks look super clean!',
          replyTo: {
            messageId: 'seed_msg_1',
            senderId: DEMO_USER.uid,
            senderName: DEMO_USER.displayName,
            type: 'TEXT',
            snippet: 'Testing ChatMe on my data plan — super fast!',
          },
          encryptionVersion: 0,
          status: 'READ',
          createdAt: t2,
          deliveredAt: t2,
          readAt: t2,
        },
      ],
      [convChidinma]: [
        {
          id: 'seed_msg_3',
          clientMsgId: 'seed_msg_3',
          conversationId: convChidinma,
          senderId: 'demo_chidinma',
          senderDeviceId: 'android_chidinma',
          type: 'TEXT',
          body: 'Send the location once network stabilizes.',
          encryptionVersion: 0,
          status: 'DELIVERED',
          createdAt: t3,
          deliveredAt: t3,
        },
      ],
    },
  };
}
