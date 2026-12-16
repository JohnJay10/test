import { Check, Copy, Globe, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MobileApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    label: '1. Deploy unified UI + /api backend to Vercel',
    cmd: 'npx vercel --prod',
  },
  {
    label: '2. Allow your Vercel domain in Firebase Auth',
    cmd: 'Firebase Console → Authentication → Settings → Authorized domains → Add your *.vercel.app URL',
  },
  {
    label: '3. Install ChatMe on Android / iPhone',
    cmd: 'Open your Vercel URL on Chrome (Android) or Safari (iOS) → Tap "Install App" / "Add to Home Screen"',
  },
];

export function MobileApkModal({ isOpen, onClose }: MobileApkModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const { isInstallable, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-deploy-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 id="mobile-deploy-title" className="font-display text-lg font-bold text-slate-900">
                Vercel Hosting & Phone Install
              </h2>
              <p className="text-xs text-slate-500">
                Unified Frontend + Serverless API + Firebase Auth & Firestore PWA
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deploy guide"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3.5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Everything runs in one unified codebase: Vite React UI, <code className="text-[#0E4DA4] font-semibold">/api/*</code> Vercel functions, and Firebase Auth + Firestore real-time sync.
          </p>

          {STEPS.map((item, idx) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(item.cmd, idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer"
                >
                  {copiedIdx === idx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="font-mono text-xs text-slate-700 overflow-x-auto whitespace-pre-wrap break-words">
                {item.cmd}
              </pre>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-sm font-semibold hover:bg-[#DCE8FA] cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              Install ChatMe Now
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Android Chrome shows &ldquo;Install App&rdquo; automatically on HTTPS
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
