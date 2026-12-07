import React from 'react';

export type StockIconSize = 'xs' | 'sm' | 'md' | 'lg';

interface StockBrandMeta {
  mark: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  text?: string;
}

const STOCK_BRANDS: Record<string, StockBrandMeta> = {
  // Energy & Telecom
  RELIANCE: { mark: 'RL', bgFrom: '#1D4ED8', bgTo: '#0F172A', accent: '#F59E0B' },
  ONGC: { mark: 'ON', bgFrom: '#B91C1C', bgTo: '#450A0A', accent: '#FBBF24' },
  NTPC: { mark: 'NT', bgFrom: '#0369A1', bgTo: '#082F49', accent: '#38BDF8' },
  BHARTIARTL: { mark: 'AIR', bgFrom: '#DC2626', bgTo: '#7F1D1D', accent: '#FCA5A5' },

  // Banking
  HDFCBANK: { mark: 'HD', bgFrom: '#004C8F', bgTo: '#00274D', accent: '#EF4444' },
  ICICIBANK: { mark: 'IC', bgFrom: '#C2410C', bgTo: '#7C2D12', accent: '#FBBF24' },
  SBIN: { mark: 'SBI', bgFrom: '#2563EB', bgTo: '#1E3A8A', accent: '#60A5FA' },
  AXISBANK: { mark: 'AX', bgFrom: '#97144D', bgTo: '#4C0519', accent: '#F472B6' },
  KOTAKBANK: { mark: 'KM', bgFrom: '#BE123C', bgTo: '#1E293B', accent: '#38BDF8' },
  INDUSINDBK: { mark: 'IB', bgFrom: '#881337', bgTo: '#3B071A', accent: '#F59E0B' },

  // IT
  TCS: { mark: 'TCS', bgFrom: '#4338CA', bgTo: '#1E1B4B', accent: '#38BDF8' },
  INFY: { mark: 'INF', bgFrom: '#0284C7', bgTo: '#0C4A6E', accent: '#7DD3FC' },
  HCLTECH: { mark: 'HCL', bgFrom: '#1D4ED8', bgTo: '#172554', accent: '#34D399' },
  WIPRO: { mark: 'WIP', bgFrom: '#0F766E', bgTo: '#134E4A', accent: '#A78BFA' },
  TECHM: { mark: 'TM', bgFrom: '#E11D48', bgTo: '#4C0519', accent: '#FDA4AF' },

  // Capital Goods & Defence
  TRENT: { mark: 'TR', bgFrom: '#0F766E', bgTo: '#042F2E', accent: '#2DD4BF' },
  BEL: { mark: 'BEL', bgFrom: '#0369A1', bgTo: '#0F172A', accent: '#38BDF8' },
  HAL: { mark: 'HAL', bgFrom: '#0284C7', bgTo: '#1E293B', accent: '#F59E0B' },
  LT: { mark: 'L&T', bgFrom: '#1E40AF', bgTo: '#0F172A', accent: '#FACC15' },
  SIEMENS: { mark: 'SIE', bgFrom: '#009999', bgTo: '#042F2E', accent: '#5EEAD4' },

  // Auto
  'M&M': { mark: 'M&M', bgFrom: '#B91C1C', bgTo: '#450A0A', accent: '#F87171' },
  TVSMOTOR: { mark: 'TVS', bgFrom: '#1D4ED8', bgTo: '#1E1B4B', accent: '#EF4444' },
  'BAJAJ-AUTO': { mark: 'BAJ', bgFrom: '#0284C7', bgTo: '#082F49', accent: '#38BDF8' },
  TATAMOTORS: { mark: 'TTM', bgFrom: '#1E40AF', bgTo: '#172554', accent: '#60A5FA' },
  MARUTI: { mark: 'MS', bgFrom: '#2563EB', bgTo: '#1E1B4B', accent: '#FB7185' },
  EICHERMOT: { mark: 'EIC', bgFrom: '#991B1B', bgTo: '#290909', accent: '#FBBF24' },

  // Metals
  TATASTEEL: { mark: 'TSL', bgFrom: '#0369A1', bgTo: '#0F172A', accent: '#94A3B8' },
  HINDALCO: { mark: 'HND', bgFrom: '#B45309', bgTo: '#451A03', accent: '#FCD34D' },
  JSWSTEEL: { mark: 'JSW', bgFrom: '#3730A3', bgTo: '#1E1B4B', accent: '#FB923C' },
  VEDL: { mark: 'VDL', bgFrom: '#047857', bgTo: '#064E3B', accent: '#38BDF8' },

  // Pharma
  SUNPHARMA: { mark: 'SUN', bgFrom: '#D97706', bgTo: '#78350F', accent: '#FDE68A' },
  CIPLA: { mark: 'CIP', bgFrom: '#0284C7', bgTo: '#0C4A6E', accent: '#BAE6FD' },
  DRREDDY: { mark: 'DRR', bgFrom: '#6D28D9', bgTo: '#2E1065', accent: '#C4B5FD' },
  DIVISLAB: { mark: 'DIV', bgFrom: '#0D9488', bgTo: '#134E4A', accent: '#99F6E4' },

  // Financial Services
  BAJFINANCE: { mark: 'BAF', bgFrom: '#0369A1', bgTo: '#0C4A6E', accent: '#38BDF8' },
  BAJAJFINSV: { mark: 'BFS', bgFrom: '#0E7490', bgTo: '#083344', accent: '#67E8F9' },
  CHOLAFIN: { mark: 'CHO', bgFrom: '#1D4ED8', bgTo: '#0F172A', accent: '#FBBF24' },
  PFC: { mark: 'PFC', bgFrom: '#047857', bgTo: '#022C22', accent: '#FACC15' },

  // FMCG
  HINDUNILVR: { mark: 'HUL', bgFrom: '#1D4ED8', bgTo: '#1E3A8A', accent: '#93C5FD' },
  ITC: { mark: 'ITC', bgFrom: '#1E3A8A', bgTo: '#0F172A', accent: '#F59E0B' },
  ASIANPAINT: { mark: 'AP', bgFrom: '#EA580C', bgTo: '#7C2D12', accent: '#FDE047' },
  NESTLEIND: { mark: 'NES', bgFrom: '#334155', bgTo: '#0F172A', accent: '#38BDF8' },

  // Realty
  DLF: { mark: 'DLF', bgFrom: '#334155', bgTo: '#090D12', accent: '#F59E0B' },
  OBEROIRLTY: { mark: 'OBR', bgFrom: '#92400E', bgTo: '#291505', accent: '#FCD34D' },
};

const FALLBACK_PALETTES: Array<{ bgFrom: string; bgTo: string; accent: string }> = [
  { bgFrom: '#1D4ED8', bgTo: '#0F172A', accent: '#60A5FA' },
  { bgFrom: '#0F766E', bgTo: '#042F2E', accent: '#2DD4BF' },
  { bgFrom: '#6D28D9', bgTo: '#2E1065', accent: '#C4B5FD' },
  { bgFrom: '#B45309', bgTo: '#451A03', accent: '#FBBF24' },
  { bgFrom: '#BE123C', bgTo: '#4C0519', accent: '#FDA4AF' },
];

function getBrandMeta(symbol: string): StockBrandMeta {
  const key = symbol.toUpperCase().trim();
  if (STOCK_BRANDS[key]) return STOCK_BRANDS[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % FALLBACK_PALETTES.length;
  }
  const pal = FALLBACK_PALETTES[Math.abs(hash) % FALLBACK_PALETTES.length];
  const clean = key.replace(/[^A-Z0-9&]/g, '');
  return {
    mark: clean.slice(0, 3) || 'ST',
    ...pal,
  };
}

const SIZE_CLASSES: Record<StockIconSize, { box: string; text: string; bar: string }> = {
  xs: {
    box: 'w-4 h-4 rounded-[3px]',
    text: 'text-[6.5px] leading-none',
    bar: 'h-[1.5px]',
  },
  sm: {
    box: 'w-6 h-6 rounded-[5px]',
    text: 'text-[8.5px] leading-none',
    bar: 'h-[2px]',
  },
  md: {
    box: 'w-8 h-8 rounded-md',
    text: 'text-[10px] leading-none',
    bar: 'h-[2.5px]',
  },
  lg: {
    box: 'w-10 h-10 rounded-lg',
    text: 'text-xs leading-none',
    bar: 'h-[3px]',
  },
};

interface StockIconProps {
  symbol: string;
  size?: StockIconSize;
  className?: string;
}

export const StockIcon: React.FC<StockIconProps> = ({
  symbol,
  size = 'md',
  className = '',
}) => {
  const brand = getBrandMeta(symbol);
  const dims = SIZE_CLASSES[size];
  const isThreeChar = brand.mark.length >= 3;

  return (
    <span
      aria-hidden="true"
      title={symbol}
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden border border-white/[0.18] shadow-xs select-none ${dims.box} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${brand.bgFrom} 0%, ${brand.bgTo} 100%)`,
      }}
    >
      {/* Top corporate brand accent stripe */}
      <span
        className={`absolute inset-x-0 top-0 ${dims.bar}`}
        style={{ backgroundColor: brand.accent }}
      />
      <span
        className={`font-display font-extrabold tracking-tight text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)] ${
          isThreeChar && size === 'xs' ? 'text-[5.5px] tracking-tighter' : dims.text
        }`}
      >
        {brand.mark}
      </span>
    </span>
  );
};
