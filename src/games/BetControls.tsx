import React from 'react';
import { Coins } from 'lucide-react';

interface BetControlsProps {
  cost: number;
  minCost: number;
  maxCost: number;
  balance: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export const BetControls: React.FC<BetControlsProps> = ({
  cost,
  minCost,
  maxCost,
  balance,
  disabled = false,
  onChange,
}) => {
  const effectiveMax = Math.max(minCost, Math.min(maxCost, balance));
  const clamp = (val: number) => {
    const rounded = Math.round(val);
    if (Number.isNaN(rounded)) return minCost;
    return Math.max(minCost, Math.min(effectiveMax, rounded));
  };

  const presets = [minCost, 25, 50, 100].filter((v) => v <= maxCost);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Virtual entry</span>
        <span className="font-mono tabular-nums text-amber-300">
          Max {effectiveMax.toLocaleString()}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Coins className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            min={minCost}
            max={maxCost}
            disabled={disabled}
            value={cost}
            onChange={(e) => onChange(clamp(Number(e.target.value)))}
            aria-label="Virtual coin entry amount"
            className="w-full min-h-[42px] pl-8 pr-2.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none font-mono tabular-nums text-sm text-white disabled:opacity-50"
          />
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(clamp(cost / 2))}
          className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-[#18142C] hover:bg-[#221C3E] border border-white/10 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50 shrink-0"
        >
          ½
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(clamp(cost * 2))}
          className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-[#18142C] hover:bg-[#221C3E] border border-white/10 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50 shrink-0"
        >
          2×
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(effectiveMax)}
          className="min-h-[42px] px-3 rounded-xl bg-[#18142C] hover:bg-[#221C3E] border border-white/10 text-xs font-semibold text-amber-300 transition-colors disabled:opacity-50 shrink-0"
        >
          Max
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from(new Set(presets)).slice(0, 4).map((amt) => (
          <button
            key={amt}
            type="button"
            disabled={disabled || amt > balance}
            onClick={() => onChange(amt)}
            className={`min-h-[32px] px-2 rounded-lg text-[11px] font-mono tabular-nums transition-colors disabled:opacity-40 ${
              cost === amt
                ? 'bg-purple-600 text-white'
                : 'bg-white/[0.05] hover:bg-white/[0.09] text-slate-300 border border-white/[0.06]'
            }`}
          >
            {amt}
          </button>
        ))}
      </div>
    </div>
  );
};
