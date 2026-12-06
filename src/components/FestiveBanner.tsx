import React, { useState } from 'react';
import { Sparkles, X, ArrowRight } from 'lucide-react';

interface FestiveBannerProps {
  onPlanFestiveTrip: () => void;
}

export default function FestiveBanner({ onPlanFestiveTrip }: FestiveBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('vietana_festive_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('vietana_festive_banner_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="relative z-50 bg-[#0A1C18] text-[#FBF9F5] border-b border-[#C5A059]/30 px-4 py-2 text-xs sm:text-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 sm:gap-4 pr-6">
        <span className="inline-flex items-center gap-1.5 text-[#E5C178] font-semibold tracking-wide uppercase text-[11px] sm:text-xs shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
          Festive Season
        </span>
        <p className="text-[#FBF9F5]/90 truncate sm:whitespace-normal text-center">
          Christmas &amp; New Year in Vietnam — Phu Quoc, Da Nang, Hanoi &amp; Halong Bay with Pure Veg &amp; Jain dining.
        </p>
        <button
          type="button"
          onClick={onPlanFestiveTrip}
          className="inline-flex items-center gap-1 shrink-0 rounded-full bg-[#C5A059] hover:bg-[#d4b06a] text-[#0A1C18] font-semibold px-3 py-1 text-xs transition-colors cursor-pointer"
        >
          Plan Festive Trip
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss festive announcement"
        className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-1 text-[#FBF9F5]/60 hover:text-[#FBF9F5] transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
