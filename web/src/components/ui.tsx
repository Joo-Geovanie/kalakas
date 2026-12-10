import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatRupiah } from '../lib/format';

export type MascotPose =
  | 'hello'
  | 'alarm'
  | 'coins'
  | 'plant'
  | 'sleep'
  | 'chill'
  | 'write'
  | 'sport'
  | 'shield'
  | 'head';

export const Mascot: React.FC<{ pose: MascotPose; className?: string; alt?: string }> = ({
  pose,
  className = '',
  alt = '',
}) => {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={`/mascot/cika-${pose}.png`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      draggable={false}
      onError={() => setFailed(true)}
      className={`pointer-events-none select-none object-contain ${className}`}
    />
  );
};

type BtnVariant = 'ink' | 'blue' | 'red' | 'yellow' | 'green' | 'paper';

export const Btn: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: BtnVariant;
    size?: 'sm' | 'md';
    icon?: React.ReactNode;
  }
> = ({ variant = 'ink', size = 'md', icon, className = '', children, type = 'button', ...rest }) => (
  <button
    type={type}
    className={`kk-btn kk-btn-${variant} ${size === 'sm' ? 'kk-btn-sm' : ''} ${className}`}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

type Tone = 'ink' | 'blue' | 'red' | 'yellow' | 'green' | 'paper' | 'lime';

const CHIP_TONE: Record<Tone, string> = {
  ink: 'bg-ink text-white',
  blue: 'bg-biru text-white',
  red: 'bg-merah text-white',
  yellow: 'bg-kuning text-ink',
  green: 'bg-hijau text-white',
  paper: 'bg-white text-ink',
  lime: 'bg-cicak text-ink',
};

export const Chip: React.FC<{ tone?: Tone; className?: string; children: React.ReactNode }> = ({
  tone = 'paper',
  className = '',
  children,
}) => <span className={`kk-chip ${CHIP_TONE[tone]} ${className}`}>{children}</span>;

export const Money: React.FC<{
  value: number;
  masked?: boolean;
  sign?: boolean;
  className?: string;
}> = ({ value, masked = false, sign = false, className = '' }) => (
  <span className={`tabular-nums ${className}`}>
    {sign && !masked && value > 0 ? '+' : ''}
    {formatRupiah(value, masked)}
  </span>
);

const BANNER_TONE: Record<'blue' | 'red' | 'yellow' | 'green' | 'ink', string> = {
  blue: 'bg-biru text-white',
  red: 'bg-merah text-white',
  yellow: 'bg-kuning text-ink',
  green: 'bg-hijau text-white',
  ink: 'bg-ink text-white',
};

/** Banner judul halaman: blok warna solid + maskot stiker + selotip + halftone */
export const PageBanner: React.FC<{
  title: string;
  desc: string;
  tone: 'blue' | 'red' | 'yellow' | 'green' | 'ink';
  pose: MascotPose;
  actions?: React.ReactNode;
}> = ({ title, desc, tone, pose, actions }) => {
  const light = tone === 'yellow';
  return (
    <section
      className={`kk-card relative overflow-visible ${BANNER_TONE[tone]} px-5 pb-5 pt-6 sm:px-7 sm:py-7`}
    >
      <span className="kk-tape -top-3 left-8 hidden sm:block" />
      <div
        className={`pointer-events-none absolute inset-y-0 right-0 w-1/2 rounded-r-[16px] ${
          light ? 'kk-dots opacity-[0.12]' : 'kk-dots-light'
        }`}
      />
      <div className="relative flex items-end justify-between gap-4">
        <div className="max-w-xl pr-24 sm:pr-40">
          <h1 className="font-display text-4xl font-900 leading-[0.95] sm:text-5xl">{title}</h1>
          <p className={`mt-2 text-sm font-medium ${light ? 'text-ink/80' : 'text-white/85'}`}>{desc}</p>
          {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
      <Mascot
        pose={pose}
        className="absolute -bottom-3 right-2 h-28 w-28 sm:-bottom-4 sm:right-5 sm:h-44 sm:w-44"
      />
    </section>
  );
};

export const Modal: React.FC<{
  title: string;
  subtitle?: string;
  pose?: MascotPose;
  onClose: () => void;
  width?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}> = ({ title, subtitle, pose, onClose, width = 'md', children }) => (
  <div className="kk-overlay" role="dialog" aria-modal="true" aria-label={title}>
    <div
      className={`kk-card kk-pop relative max-h-[92vh] w-full overflow-y-auto ${
        width === 'sm' ? 'max-w-sm' : width === 'lg' ? 'max-w-lg' : 'max-w-md'
      }`}
    >
      <div className="relative flex items-start justify-between gap-3 border-b-2 border-ink bg-kuning px-5 py-4">
        <div className="flex items-center gap-3">
          {pose && <Mascot pose={pose} className="-my-3 h-14 w-14" />}
          <div>
            <h2 className="font-display text-2xl font-900 leading-none">{title}</h2>
            {subtitle && <p className="mt-1 text-xs font-semibold text-ink/75">{subtitle}</p>}
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg border-2 border-ink bg-white p-1 hover:bg-ink hover:text-white"
          aria-label="Tutup"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({
  label,
  children,
  className = '',
}) => (
  <div className={className}>
    <label className="kk-label">{label}</label>
    {children}
  </div>
);

export const EmptyState: React.FC<{
  pose?: MascotPose;
  title: string;
  desc?: string;
  action?: React.ReactNode;
}> = ({ pose = 'sleep', title, desc, action }) => (
  <div className="kk-flat flex flex-col items-center border-dashed px-6 py-8 text-center">
    <Mascot pose={pose} className="h-28 w-28" />
    <p className="mt-2 font-display text-2xl font-800">{title}</p>
    {desc && <p className="mt-1 max-w-sm text-sm text-abu">{desc}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SectionTitle: React.FC<{ title: string; action?: React.ReactNode; className?: string }> = ({
  title,
  action,
  className = '',
}) => (
  <div className={`mb-3 flex items-end justify-between gap-2 ${className}`}>
    <h2 className="font-display text-2xl font-800 leading-none">{title}</h2>
    {action}
  </div>
);

export const inputCls = 'w-full px-3.5 py-2.5 text-sm';
