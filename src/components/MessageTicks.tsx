import { Check, CheckCheck, Clock } from 'lucide-react';
import type { MessageStatus } from '../lib/chatLogic';

interface MessageTicksProps {
  status: MessageStatus;
}

export function MessageTicks({ status }: MessageTicksProps) {
  if (status === 'PENDING') {
    return (
      <span
        className="inline-flex items-center text-slate-400"
        title="Queued offline"
        aria-label="Queued offline"
      >
        <Clock className="w-3.5 h-3.5" />
      </span>
    );
  }

  if (status === 'SENT') {
    return (
      <span
        className="inline-flex items-center text-slate-500"
        title="Sent"
        aria-label="Sent"
      >
        <Check className="w-3.5 h-3.5" />
      </span>
    );
  }

  if (status === 'DELIVERED') {
    return (
      <span
        className="inline-flex items-center text-slate-500"
        title="Delivered"
        aria-label="Delivered"
      >
        <CheckCheck className="w-3.5 h-3.5" />
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center text-[#0E4DA4]"
      title="Read"
      aria-label="Read"
    >
      <CheckCheck className="w-3.5 h-3.5" />
    </span>
  );
}
