import { Download } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install ChatMe App"
        className={`min-h-[36px] sm:min-h-[40px] ${
          compact ? 'px-2 sm:px-3' : 'px-3'
        } rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#093575] transition-colors cursor-pointer whitespace-nowrap`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install ChatMe on iOS"
          className={`min-h-[36px] sm:min-h-[40px] ${
            compact ? 'px-2 sm:px-3' : 'px-3'
          } rounded-xl border border-[#0E4DA4]/25 bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#DCE8FA] transition-colors cursor-pointer whitespace-nowrap`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Install iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 shadow-xl">
              <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                Install ChatMe on iPhone
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-11 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
