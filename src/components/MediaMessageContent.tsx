import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Film, Pause, Play, RefreshCw, X } from 'lucide-react';
import {
  formatBytes,
  formatDurationSec,
  validateSafeMediaUrl,
  type ChatMessage,
} from '../lib/chatLogic';

interface MediaMessageContentProps {
  message: ChatMessage;
  isMine: boolean;
  onRequestHydrate?: (conversationId: string, attachmentId: string) => void;
  attachmentError?: string | null;
}

export function MediaMessageContent({
  message,
  isMine,
  onRequestHydrate,
  attachmentError,
}: MediaMessageContentProps) {
  const safeUrl = validateSafeMediaUrl(message.mediaDataUrl);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Voice note playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [progress, setProgress] = useState(0);
  const [currentSec, setCurrentSec] = useState(0);

  useEffect(() => {
    setImgFailed(false);
  }, [safeUrl]);

  useEffect(() => {
    if (!safeUrl && message.attachmentId && onRequestHydrate) {
      onRequestHydrate(message.conversationId, message.attachmentId);
    }
  }, [safeUrl, message.attachmentId, message.conversationId, onRequestHydrate]);

  const handleRetryHydrate = () => {
    if (message.attachmentId && onRequestHydrate) {
      setImgFailed(false);
      onRequestHydrate(message.conversationId, message.attachmentId);
    }
  };

  const toggleVoicePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  if (message.type === 'IMAGE') {
    return (
      <div className="space-y-1.5 mb-1.5 max-w-full">
        {safeUrl && !imgFailed ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`View image ${message.mediaName || 'photo'}`}
            className="block rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 cursor-pointer max-w-full"
          >
            <img
              src={safeUrl}
              alt={message.mediaName || 'Shared photo'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="max-h-72 max-w-full w-auto h-auto object-contain"
            />
          </button>
        ) : attachmentError || imgFailed ? (
          <div className="rounded-xl bg-slate-100 border border-slate-200 px-3.5 py-3 flex flex-col items-start gap-2 max-w-[240px]">
            <p className="text-xs text-slate-600">
              {attachmentError || 'Could not display photo on this device.'}
            </p>
            <div className="flex items-center gap-2">
              {message.attachmentId && onRequestHydrate && (
                <button
                  type="button"
                  onClick={handleRetryHydrate}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E4DA4] text-white text-[11px] font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              )}
              {safeUrl && (
                <a
                  href={safeUrl}
                  download={message.mediaName || 'photo'}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold"
                >
                  <Download className="w-3 h-3" />
                  Save
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="h-36 w-52 max-w-full rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <span>Loading photo...</span>
            {message.attachmentId && onRequestHydrate && (
              <button
                type="button"
                onClick={handleRetryHydrate}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Tap to reload
              </button>
            )}
          </div>
        )}

        {message.mediaSize && (
          <p className="text-[11px] text-slate-500 tabular-nums">
            {formatBytes(message.mediaSize)} · Original quality
          </p>
        )}

        {lightboxOpen && safeUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="w-full flex items-center justify-end gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <a
                href={safeUrl}
                download={message.mediaName || 'chatme-photo'}
                aria-label="Download photo"
                className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white/15 text-white inline-flex items-center gap-1.5 text-xs font-semibold hover:bg-white/25"
              >
                <Download className="w-4 h-4" />
                Save
              </a>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close image preview"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={safeUrl}
              alt={message.mediaName || 'Shared photo'}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[80dvh] max-w-full rounded-2xl object-contain"
            />
            <p className="text-xs text-white/75 truncate max-w-full">
              {message.mediaName || 'Photo'} {message.mediaSize ? `· ${formatBytes(message.mediaSize)}` : ''}
            </p>
          </div>
        )}
      </div>
    );
  }

  if (message.type === 'VIDEO') {
    return (
      <div className="space-y-1.5 mb-1.5 max-w-full">
        {safeUrl ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={safeUrl}
            className="max-h-64 w-full rounded-xl border border-slate-200 bg-slate-950"
          />
        ) : (
          <div className="h-32 w-56 max-w-full rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-xs text-slate-500">
            <Film className="w-4 h-4" />
            <span>{attachmentError || 'Loading video clip...'}</span>
          </div>
        )}
        <p className="text-[11px] text-slate-500 tabular-nums">
          {message.mediaName || 'Video'} · {formatBytes(message.mediaSize)}
          {message.mediaDurationSec ? ` · ${formatDurationSec(message.mediaDurationSec)}` : ''}
        </p>
      </div>
    );
  }

  if (message.type === 'DOCUMENT') {
    return (
      <div
        className={`mb-1.5 rounded-xl border px-3 py-2.5 flex items-center gap-3 ${
          isMine ? 'bg-white/80 border-[#0E4DA4]/20' : 'bg-[#F8FAFC] border-slate-200'
        }`}
      >
        <div className="w-9 h-9 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {message.mediaName || 'Document'}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {formatBytes(message.mediaSize)}
          </p>
        </div>
        {safeUrl ? (
          <a
            href={safeUrl}
            download={message.mediaName || 'document'}
            aria-label={`Download ${message.mediaName || 'document'}`}
            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#0E4DA4] text-white flex items-center justify-center hover:bg-[#093575] shrink-0"
          >
            <Download className="w-4 h-4" />
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">Syncing</span>
        )}
      </div>
    );
  }

  if (message.type === 'VOICE') {
    return (
      <div className="mb-1 min-w-[200px] sm:min-w-[250px] max-w-full flex items-center gap-2.5">
        {safeUrl && (
          <audio
            ref={audioRef}
            src={safeUrl}
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setProgress(0);
              setCurrentSec(0);
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              setCurrentSec(el.currentTime);
              const dur =
                el.duration && Number.isFinite(el.duration)
                  ? el.duration
                  : message.mediaDurationSec || 1;
              setProgress(Math.min(100, Math.round((el.currentTime / Math.max(1, dur)) * 100)));
            }}
          />
        )}

        <button
          type="button"
          onClick={toggleVoicePlay}
          disabled={!safeUrl}
          aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
          className="w-9 h-9 rounded-full bg-[#0E4DA4] text-white flex items-center justify-center hover:bg-[#093575] disabled:opacity-40 cursor-pointer shrink-0"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#0E4DA4] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
            <span>{formatDurationSec(isPlaying ? currentSec : message.mediaDurationSec)}</span>
            <span>{formatBytes(message.mediaSize)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={cycleRate}
          aria-label="Change voice playback speed"
          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 tabular-nums cursor-pointer shrink-0"
        >
          {playbackRate}x
        </button>
      </div>
    );
  }

  return null;
}
