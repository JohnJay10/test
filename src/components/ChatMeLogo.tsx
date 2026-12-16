import { useState } from 'react';

interface ChatMeLogoProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
}

const LOGO_SRC = '/src/assets/images/chatme_biroblue_logo_1797419321686.jpg';

export function ChatMeLogo({
  size = 40,
  showWordmark = true,
  inverted = false,
}: ChatMeLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <div
        style={{ width: size, height: size }}
        className="rounded-xl overflow-hidden bg-[#0E4DA4] flex items-center justify-center shrink-0 shadow-sm"
      >
        {!imgFailed ? (
          <img
            src={LOGO_SRC}
            alt="ChatMe logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            className="w-full h-full"
            aria-label="ChatMe logo"
            role="img"
          >
            <rect width="64" height="64" rx="14" fill="#0E4DA4" />
            <path
              d="M16 18C16 14.686 18.686 12 22 12H42C47.523 12 52 16.477 52 22V35C52 40.523 47.523 45 42 45H36L43 53C36.5 52.5 31.5 49.2 28.5 45H22C18.686 45 16 42.314 16 39V18Z"
              fill="#FFFFFF"
            />
            <path
              d="M27 34L35 21L41 25L33 38L27 34Z"
              fill="#0E4DA4"
            />
            <circle cx="34" cy="29" r="2.3" fill="#FFFFFF" />
          </svg>
        )}
      </div>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight whitespace-nowrap shrink-0 ${
            size >= 48 ? 'text-2xl' : 'text-xl'
          } ${inverted ? 'text-white' : 'text-[#0E4DA4]'}`}
        >
          ChatMe
        </span>
      )}
    </div>
  );
}
