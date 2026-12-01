import React from 'react';
import { CreditCard, KeyRound, LayoutGrid, LogIn, RefreshCw, ShoppingBag } from 'lucide-react';
import { EduNextBrandIcon } from './EduGraphics';

interface NavbarProps {
  cartCount: number;
  licenseCount: number;
  onOpenCart: () => void;
  onOpenRenewal: () => void;
  onOpenOrders: () => void;
  onOpenAdmin: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  licenseCount,
  onOpenCart,
  onOpenRenewal,
  onOpenOrders,
  onOpenAdmin,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single brand wordmark with geometric icon */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] rounded-sm"
        >
          <EduNextBrandIcon className="w-7 h-7 shrink-0" />
          <span>edunext.site</span>
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#catalog"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>เว็บแอปทั้งหมด</span>
          </a>
          <button
            type="button"
            onClick={onOpenRenewal}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>ต่ออายุสิทธิ์</span>
          </button>
          <a
            href="#payments"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            <CreditCard className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>ช่องทางชำระเงิน</span>
          </a>
          <button
            type="button"
            onClick={onOpenOrders}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>คลัง License{licenseCount > 0 ? ` (${licenseCount})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>เข้าสู่ระบบ</span>
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>ตะกร้าสินค้า</span>
            <span className="font-mono text-xs tabular-nums opacity-90">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
