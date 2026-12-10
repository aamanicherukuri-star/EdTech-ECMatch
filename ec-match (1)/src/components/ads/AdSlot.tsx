import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  slot?: string;
  format?: 'auto' | 'fluid' | 'horizontal' | 'rectangle';
  className?: string;
  label?: string;
}

const SCRIPT_ID = 'google-adsense-script';

function ensureAdSenseScript(clientId: string) {
  if (typeof document === 'undefined' || !clientId) return;
  if (document.getElementById(SCRIPT_ID)) return;

  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

/**
 * Renders a Google AdSense unit when VITE_ADSENSE_CLIENT_ID and a slot ID are
 * configured on a production host; displays a clean non-intrusive preview box
 * on localhost or before AdSense approval.
 */
export function AdSlot({
  slot,
  format = 'auto',
  className = '',
  label = 'Sponsored',
}: AdSlotProps) {
  const clientId = (import.meta.env.VITE_ADSENSE_CLIENT_ID || '').trim();
  const resolvedSlot = (slot || '').trim();
  const pushedRef = useRef(false);

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const isLiveAd = Boolean(clientId && resolvedSlot && !isLocalhost);

  useEffect(() => {
    if (!isLiveAd || pushedRef.current) return;
    ensureAdSenseScript(clientId);
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore duplicate push or ad-blocker errors
    }
  }, [clientId, resolvedSlot, isLiveAd]);

  const minHeightClass =
    format === 'horizontal' ? 'min-h-[90px]' : format === 'rectangle' ? 'min-h-[250px]' : 'min-h-[110px]';

  if (!isLiveAd) {
    return (
      <div
        className={`w-full ${minHeightClass} rounded-2xl border border-dashed border-border/70 bg-muted/30 px-4 py-4 flex flex-col items-center justify-center text-center ${className}`}
        aria-label="Advertisement placeholder"
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {label} · Google AdSense Placement
        </span>
        <span className="text-xs text-muted-foreground/80 mt-1">
          {clientId && resolvedSlot
            ? 'Live ads paused on localhost'
            : 'Configure VITE_ADSENSE_CLIENT_ID and slot ID to activate live ads'}
        </span>
      </div>
    );
  }

  return (
    <div className={`w-full ${minHeightClass} overflow-hidden rounded-2xl ${className}`}>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground/70 mb-1 text-center">
        {label}
      </div>
      <ins
        className="adsbygoogle block w-full"
        style={{ display: 'block' }}
        data-ad-client={clientId}
        data-ad-slot={resolvedSlot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}
