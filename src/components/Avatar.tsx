import { getInitials } from '../lib/chatLogic';

interface AvatarProps {
  name: string;
  photoUrl?: string;
  online?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
};

export function Avatar({ name, photoUrl, online, size = 'md' }: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className={`${SIZE_MAP[size]} rounded-full object-cover border border-slate-200 bg-[#EBF2FC]`}
        />
      ) : (
        <div
          className={`${SIZE_MAP[size]} rounded-full bg-[#EBF2FC] text-[#0E4DA4] font-display font-bold flex items-center justify-center border border-[#0E4DA4]/15`}
        >
          {getInitials(name)}
        </div>
      )}
      {online && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white"
        />
      )}
    </div>
  );
}
