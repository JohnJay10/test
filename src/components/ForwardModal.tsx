import { useState } from 'react';
import { Check, Forward, Search, X } from 'lucide-react';
import { Avatar } from './Avatar';
import {
  formatMessagePreview,
  type ChatMessage,
  type ContactItem,
  type ConversationSummary,
} from '../lib/chatLogic';

interface ForwardModalProps {
  message: ChatMessage | null;
  conversations: ConversationSummary[];
  contacts: ContactItem[];
  onClose: () => void;
  onConfirmForward: (targetUids: string[]) => Promise<void>;
}

export function ForwardModal({
  message,
  conversations,
  contacts,
  onClose,
  onConfirmForward,
}: ForwardModalProps) {
  const [filter, setFilter] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  if (!message) return null;

  // Build deduplicated target list prioritizing existing conversations
  const seen = new Set<string>();
  const targets: { uid: string; name: string; subtitle: string; photoUrl: string; online?: boolean }[] = [];

  for (const conv of conversations) {
    if (!seen.has(conv.peerUid)) {
      seen.add(conv.peerUid);
      const contact = contacts.find((c) => c.contactUid === conv.peerUid);
      targets.push({
        uid: conv.peerUid,
        name: conv.peerName,
        subtitle: contact?.about || conv.peerEmail || 'Recent chat',
        photoUrl: conv.peerPhotoUrl,
        online: contact?.online,
      });
    }
  }

  for (const contact of contacts) {
    if (!seen.has(contact.contactUid)) {
      seen.add(contact.contactUid);
      targets.push({
        uid: contact.contactUid,
        name: contact.displayName,
        subtitle: contact.about || contact.email || 'Saved contact',
        photoUrl: contact.photoUrl,
        online: contact.online,
      });
    }
  }

  const q = filter.trim().toLowerCase();
  const visibleTargets = targets.filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.subtitle.toLowerCase().includes(q),
  );

  const toggleTarget = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async () => {
    if (selectedUids.length === 0 || sending) return;
    setSending(true);
    try {
      await onConfirmForward(selectedUids);
      setSelectedUids([]);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="forward-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[82dvh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center">
              <Forward className="w-4 h-4" />
            </div>
            <div>
              <h3 id="forward-modal-title" className="font-display text-base font-bold text-slate-900">
                Forward message
              </h3>
              <p className="text-xs text-slate-500 truncate max-w-[230px]">
                {formatMessagePreview(message)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close forward dialog"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Filter recipients</span>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search contacts or chats..."
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#F5F8FC] border border-slate-200 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 divide-y divide-slate-100">
          {visibleTargets.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No contacts found to forward to.
            </p>
          ) : (
            visibleTargets.map((target) => {
              const checked = selectedUids.includes(target.uid);
              return (
                <button
                  key={target.uid}
                  type="button"
                  onClick={() => toggleTarget(target.uid)}
                  className={`w-full px-3 py-2.5 flex items-center gap-3 rounded-xl text-left transition-colors cursor-pointer ${
                    checked ? 'bg-[#EBF2FC]' : 'hover:bg-slate-50'
                  }`}
                >
                  <Avatar name={target.name} photoUrl={target.photoUrl} online={target.online} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{target.name}</p>
                    <p className="text-xs text-slate-500 truncate">{target.subtitle}</p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#0E4DA4] border-[#0E4DA4] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600 tabular-nums">
            {selectedUids.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedUids.length === 0 || sending}
              onClick={() => void handleSubmit()}
              className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-40 cursor-pointer"
            >
              {sending ? 'Forwarding...' : 'Forward'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
