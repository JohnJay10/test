import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatDurationSec, type CallSession } from '../lib/chatLogic';

interface CallOverlayProps {
  call: CallSession | null;
  currentUid: string;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
  callError: string | null;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onDismissError: () => void;
}

export function CallOverlay({
  call,
  currentUid,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  callError,
  onAccept,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onDismissError,
}: CallOverlayProps) {
  const [minimized, setMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const isCaller = call ? call.callerUid === currentUid : false;
  const peerName = call ? (isCaller ? call.calleeName : call.callerName) : '';
  const peerPhoto = call ? (isCaller ? call.calleePhotoUrl : call.callerPhotoUrl) : '';
  const isIncomingRinging = Boolean(call && !isCaller && call.status === 'RINGING');
  const isConnected = Boolean(call && call.status === 'CONNECTED');
  const isVideo = call?.callType === 'VIDEO';

  // Reset timer & minimized state when call changes
  useEffect(() => {
    setMinimized(false);
    setElapsedSec(0);
  }, [call?.id]);

  // Call duration timer while connected
  useEffect(() => {
    if (!isConnected) return;
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isConnected, call?.id]);

  // Bind remote MediaStream to audio & video elements for mobile/desktop playback
  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
      if (remoteStream) {
        void remoteAudioRef.current.play().catch(() => undefined);
      }
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
      if (remoteStream) {
        void remoteVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [remoteStream, minimized, call?.status]);

  // Bind local MediaStream preview
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, minimized, call?.status]);

  if (!call && !callError) return null;

  if (!call && callError) {
    return (
      <div
        role="alert"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md rounded-2xl bg-red-600 text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3"
      >
        <p className="text-xs sm:text-sm font-medium">{callError}</p>
        <button
          type="button"
          onClick={onDismissError}
          className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-semibold hover:bg-white/30 cursor-pointer shrink-0"
        >
          OK
        </button>
      </div>
    );
  }

  if (!call) return null;

  // Compact floating pill when minimized during active call
  if (minimized && !isIncomingRinging) {
    return (
      <div className="fixed top-3 right-3 left-3 sm:left-auto z-50 sm:w-80 rounded-2xl bg-[#0E4DA4] text-white px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 border border-white/15">
        <audio ref={remoteAudioRef} autoPlay playsInline />
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={peerName} photoUrl={peerPhoto} size="sm" online />
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">{peerName}</p>
            <p className="text-[11px] text-white/80 tabular-nums">
              {isConnected ? formatDurationSec(elapsedSec) : 'Calling...'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand call"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onEnd}
            aria-label="End call"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-red-600 hover:bg-red-700 flex items-center justify-center cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const statusLabel = isIncomingRinging
    ? isVideo
      ? 'Incoming video call...'
      : 'Incoming voice call...'
    : call.status === 'RINGING'
    ? 'Ringing...'
    : call.status === 'CONNECTED'
    ? formatDurationSec(elapsedSec)
    : call.status === 'DECLINED'
    ? 'Call declined'
    : call.status === 'MISSED'
    ? 'No answer'
    : 'Call ended';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? 'Video' : 'Voice'} call with ${peerName}`}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center sm:p-4"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="relative w-full h-full sm:h-[580px] sm:max-w-md bg-gradient-to-b from-[#0E4DA4] to-[#072B5E] text-white sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col justify-between p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Remote Video Layer */}
        {isVideo && remoteStream && isConnected && (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-cover z-0"
          />
        )}

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="px-3 py-1 rounded-full bg-black/25 backdrop-blur-xs text-xs font-semibold inline-flex items-center gap-1.5">
            {isVideo ? <Video className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
            <span>{isVideo ? 'ChatMe Video' : 'ChatMe Voice'}</span>
          </div>

          {!isIncomingRinging && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize call"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center Identity / Status */}
        <div
          className={`relative z-10 flex flex-col items-center text-center my-auto px-4 ${
            isVideo && isConnected && remoteStream ? 'bg-black/30 rounded-2xl py-3 backdrop-blur-xs self-center' : ''
          }`}
        >
          {(!isVideo || !isConnected || !remoteStream) && (
            <div className="relative mb-5">
              {call.status === 'RINGING' && (
                <span className="absolute -inset-3 rounded-full border-2 border-white/40 animate-ping" />
              )}
              <div className="w-24 h-24 rounded-full bg-white/15 border-2 border-white/30 flex items-center justify-center overflow-hidden">
                {peerPhoto ? (
                  <img
                    src={peerPhoto}
                    alt={peerName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Avatar name={peerName} size="lg" />
                )}
              </div>
            </div>
          )}

          <h2 className="font-display text-2xl font-bold tracking-tight">{peerName}</h2>
          <p className="text-sm text-white/85 mt-1 tabular-nums">{statusLabel}</p>

          {callError && (
            <p className="mt-3 text-xs bg-red-600/90 text-white px-3 py-1.5 rounded-xl">
              {callError}
            </p>
          )}
        </div>

        {/* Local Video Picture-in-Picture */}
        {isVideo && localStream && !isCameraOff && (
          <video
            ref={localVideoRef}
            muted
            autoPlay
            playsInline
            className="absolute bottom-28 right-4 z-20 w-24 h-36 sm:w-28 sm:h-40 rounded-2xl object-cover border-2 border-white/50 shadow-lg bg-slate-900"
          />
        )}

        {/* Controls */}
        <div className="relative z-10 flex items-center justify-center gap-4 pt-4">
          {isIncomingRinging ? (
            <>
              <button
                type="button"
                onClick={onDecline}
                aria-label="Decline call"
                className="flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <span className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg transition-colors">
                  <PhoneOff className="w-7 h-7" />
                </span>
                <span className="text-xs font-semibold text-white/90">Decline</span>
              </button>

              <button
                type="button"
                onClick={onAccept}
                aria-label="Accept call"
                className="flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <span className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg animate-pulse transition-colors">
                  {isVideo ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
                </span>
                <span className="text-xs font-semibold text-white/90">Answer</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isMuted ? 'bg-white text-[#0E4DA4]' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
              >
                {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {isVideo && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isCameraOff ? 'bg-white text-[#0E4DA4]' : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                >
                  {isCameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                </button>
              )}

              <button
                type="button"
                onClick={onEnd}
                aria-label="End call"
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              >
                <PhoneOff className="w-7 h-7" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
