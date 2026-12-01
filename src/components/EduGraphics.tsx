import React from 'react';
import {
  Award,
  BookOpenCheck,
  CalendarRange,
  FileCheck2,
  HeartHandshake,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Vote,
} from 'lucide-react';
import { WebAppProduct } from '../types';

export const EduNextBrandIcon: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <rect width="28" height="28" rx="7" fill="#2563EB" />
    <path
      d="M7.5 9.25C7.5 8.56 8.06 8 8.75 8H13V20H8.75C8.06 20 7.5 19.44 7.5 18.75V9.25Z"
      fill="white"
      fillOpacity="0.95"
    />
    <path
      d="M15 8H19.25C19.94 8 20.5 8.56 20.5 9.25V13H15V8Z"
      fill="white"
      fillOpacity="0.72"
    />
    <path
      d="M15 15H20.5V18.75C20.5 19.44 19.94 20 19.25 20H15V15Z"
      fill="white"
      fillOpacity="0.95"
    />
  </svg>
);

export function getProductAppIcon(product: Pick<WebAppProduct, 'id' | 'category'>) {
  switch (product.id) {
    case 'mybook-attendance':
      return BookOpenCheck;
    case 'eduschedule-timetable':
      return CalendarRange;
    case 'eduvote-election':
      return Vote;
    case 'examguard-online':
      return ShieldCheck;
    case 'homeroom-care':
      return HeartHandshake;
    case 'docucert-verify':
      return Award;
    default:
      if (product.category === 'งานทะเบียนและเช็คชื่อ') return BookOpenCheck;
      if (product.category === 'จัดตารางและบริหารสอน') return CalendarRange;
      if (product.category === 'กิจกรรมและเลือกตั้ง') return Vote;
      if (product.category === 'วัดผลและเอกสาร') return FileCheck2;
      return Layers;
  }
}

export const AnnualLifecycleGraphic: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'เลือกเว็บแอปและแพ็กเกจรายปี',
      desc: 'เลือกระดับครูหรือทั้งโรงเรียน พร้อมชำระผ่าน 5 ช่องทางได้ทันที',
      Icon: ShoppingBag,
    },
    {
      num: '02',
      title: 'รับ License Key เปิดใช้งานทันที',
      desc: 'ระบบสร้างรหัสสิทธิ์รายปีและบันทึกวันหมดอายุบนคลาวด์อัตโนมัติ',
      Icon: KeyRound,
    },
    {
      num: '03',
      title: 'แจ้งเตือนล่วงหน้า 30 วันและต่ออายุ',
      desc: 'ต่ออายุในคลิกเดียว นับเวลาต่อเนื่องโดยข้อมูลเดิมไม่สูญหาย',
      Icon: RefreshCw,
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
        {steps.map((step, index) => {
          const StepIcon = step.Icon;
          return (
            <div key={step.num} className="relative flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#2563EB] shrink-0 shadow-2xs">
                <StepIcon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="font-mono text-[11px] font-semibold text-[#2563EB] tracking-wide">
                  STEP {step.num}
                </p>
                <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
              {index < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute -right-3 top-5 text-slate-300"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8H13M13 8L9 4M13 8L9 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PaymentChannelVector: React.FC<{ channelId: string }> = ({ channelId }) => {
  switch (channelId) {
    case 'promptpay':
      return (
        <svg viewBox="0 0 64 28" fill="none" className="h-6 w-auto text-slate-400" aria-hidden="true">
          <rect x="1" y="2" width="24" height="24" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="5" y="6" width="6" height="6" rx="1" fill="#2563EB" />
          <rect x="15" y="6" width="6" height="6" rx="1" fill="currentColor" />
          <rect x="5" y="16" width="6" height="6" rx="1" fill="currentColor" />
          <rect x="15" y="16" width="3" height="3" fill="#2563EB" />
          <rect x="19" y="19" width="2" height="3" fill="currentColor" />
          <path d="M32 10H58M32 18H48" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'card':
      return (
        <svg viewBox="0 0 64 28" fill="none" className="h-6 w-auto text-slate-400" aria-hidden="true">
          <rect x="1" y="4" width="36" height="20" rx="3.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M1 10H37" stroke="currentColor" strokeWidth="1.5" />
          <rect x="6" y="15" width="8" height="4" rx="1" fill="#2563EB" />
          <circle cx="51" cy="14" r="6" fill="#2563EB" fillOpacity="0.22" />
          <circle cx="57" cy="14" r="6" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'mobile_banking':
      return (
        <svg viewBox="0 0 64 28" fill="none" className="h-6 w-auto text-slate-400" aria-hidden="true">
          <rect x="4" y="2" width="16" height="24" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 22H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M27 14C31 10 36 10 40 14M44 10L49 15L58 6"
            stroke="#2563EB"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ewallet':
      return (
        <svg viewBox="0 0 64 28" fill="none" className="h-6 w-auto text-slate-400" aria-hidden="true">
          <rect x="2" y="5" width="30" height="19" rx="3.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="22" y="11" width="12" height="7" rx="2" fill="white" stroke="#2563EB" strokeWidth="1.5" />
          <circle cx="26" cy="14.5" r="1.2" fill="#2563EB" />
          <path d="M40 11H56M40 17H50" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 28" fill="none" className="h-6 w-auto text-slate-400" aria-hidden="true">
          <path
            d="M6 22H28M9 22V12M14 22V12M20 22V12M25 22V12M5 12L17 4L29 12H5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="37" y="5" width="18" height="18" rx="2.5" stroke="#2563EB" strokeWidth="1.5" />
          <path d="M41 11H51M41 15H48" stroke="#2563EB" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
};

export const HeroBackgroundGraphic: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
  >
    {/* Subtle radial sky-cobalt atmospheric wash */}
    <div
      className="absolute -top-32 right-[-10%] w-[640px] h-[640px] rounded-full opacity-45"
      style={{
        background:
          'radial-gradient(circle at center, rgba(37, 99, 235, 0.09) 0%, rgba(56, 189, 248, 0.04) 45%, transparent 72%)',
      }}
    />
    <div
      className="absolute -bottom-36 left-[-8%] w-[520px] h-[520px] rounded-full opacity-40"
      style={{
        background:
          'radial-gradient(circle at center, rgba(37, 99, 235, 0.06) 0%, rgba(148, 163, 184, 0.04) 50%, transparent 72%)',
      }}
    />

    {/* Architectural fine grid with soft vignette fade */}
    <svg
      className="absolute inset-0 w-full h-full opacity-60"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="hero-arch-grid"
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 48 0 L 0 0 0 48"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="0.8"
          />
          <circle cx="0" cy="0" r="1.1" fill="#CBD5E1" />
        </pattern>
        <radialGradient id="hero-grid-fade" cx="55%" cy="40%" r="65%">
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="75%" stopColor="white" stopOpacity="0.45" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="hero-grid-mask">
          <rect width="100%" height="100%" fill="url(#hero-grid-fade)" />
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill="url(#hero-arch-grid)"
        mask="url(#hero-grid-mask)"
      />
    </svg>

    {/* Right-side geometric orbital rings & connected academic nodes */}
    <svg
      viewBox="0 0 800 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="absolute right-0 top-0 h-full w-auto max-w-none opacity-80"
    >
      <circle
        cx="610"
        cy="170"
        r="210"
        stroke="#2563EB"
        strokeOpacity="0.08"
        strokeWidth="1.25"
        strokeDasharray="6 8"
      />
      <circle
        cx="610"
        cy="170"
        r="142"
        stroke="#2563EB"
        strokeOpacity="0.11"
        strokeWidth="1"
      />
      <path
        d="M360 44C470 44 510 170 610 170C705 170 735 280 790 315"
        stroke="#94A3B8"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d="M420 460C505 420 555 340 610 170"
        stroke="#2563EB"
        strokeOpacity="0.12"
        strokeWidth="1.2"
        strokeDasharray="4 6"
      />
      {/* Subtle geometric wireframe anchor nodes */}
      <rect
        x="458"
        y="84"
        width="18"
        height="18"
        rx="4"
        fill="#FFFFFF"
        stroke="#2563EB"
        strokeOpacity="0.24"
        strokeWidth="1.2"
      />
      <rect
        x="463"
        y="89"
        width="8"
        height="8"
        rx="2"
        fill="#2563EB"
        fillOpacity="0.18"
      />
      <circle cx="718" cy="250" r="5" fill="#FFFFFF" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="485" cy="402" r="4" fill="#2563EB" fillOpacity="0.22" />
    </svg>
  </div>
);

export const CatalogBackgroundGraphic: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
  >
    {/* Soft ambient diagonal highlight */}
    <div
      className="absolute top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[420px] opacity-60"
      style={{
        background:
          'radial-gradient(ellipse at top, rgba(37, 99, 235, 0.055) 0%, rgba(248, 250, 252, 0) 70%)',
      }}
    />

    {/* Precision dot matrix backdrop */}
    <svg
      className="absolute inset-0 w-full h-full opacity-65"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="catalog-dot-matrix"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.15" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#catalog-dot-matrix)" />
    </svg>

    {/* Top-left & bottom-right architectural bracket curves */}
    <svg
      viewBox="0 0 1440 760"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full opacity-75"
    >
      <path
        d="M-40 160C160 110 290 220 430 180"
        stroke="#2563EB"
        strokeOpacity="0.1"
        strokeWidth="1.5"
        strokeDasharray="5 7"
      />
      <circle
        cx="95"
        cy="152"
        r="76"
        stroke="#94A3B8"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <path
        d="M1080 620C1210 560 1320 650 1480 590"
        stroke="#2563EB"
        strokeOpacity="0.1"
        strokeWidth="1.5"
      />
      <rect
        x="1310"
        y="535"
        width="64"
        height="64"
        rx="14"
        transform="rotate(15 1310 535)"
        stroke="#94A3B8"
        strokeOpacity="0.18"
        strokeWidth="1.25"
      />
    </svg>
  </div>
);

export const LicensingBackgroundGraphic: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
  >
    {/* Subtle cobalt mesh glow at upper-right & lower-left */}
    <div
      className="absolute -top-24 right-0 w-[560px] h-[420px] opacity-50"
      style={{
        background:
          'radial-gradient(circle at top right, rgba(37, 99, 235, 0.07) 0%, transparent 68%)',
      }}
    />
    <div
      className="absolute bottom-0 -left-24 w-[520px] h-[380px] opacity-45"
      style={{
        background:
          'radial-gradient(circle at bottom left, rgba(14, 165, 233, 0.06) 0%, transparent 68%)',
      }}
    />

    {/* Subtle architectural contour lines */}
    <svg
      viewBox="0 0 1440 700"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full opacity-70"
    >
      <path
        d="M-60 540C220 470 460 610 760 545C1040 485 1230 570 1500 500"
        stroke="#CBD5E1"
        strokeOpacity="0.45"
        strokeWidth="1.15"
      />
      <path
        d="M-60 585C240 515 480 650 780 585C1060 525 1250 610 1500 540"
        stroke="#2563EB"
        strokeOpacity="0.09"
        strokeWidth="1.15"
        strokeDasharray="6 6"
      />
      <circle
        cx="1320"
        cy="120"
        r="120"
        stroke="#E2E8F0"
        strokeWidth="1.2"
      />
      <circle
        cx="1320"
        cy="120"
        r="82"
        stroke="#2563EB"
        strokeOpacity="0.1"
        strokeWidth="1"
        strokeDasharray="4 6"
      />
    </svg>
  </div>
);

