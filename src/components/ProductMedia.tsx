import React, { useState } from 'react';
import { Eye, QrCode, ShieldCheck } from 'lucide-react';
import { WebAppProduct } from '../types';
import { getProductAppIcon } from './EduGraphics';

interface ProductMediaProps {
  product: WebAppProduct;
  className?: string;
}

export const ProductMedia: React.FC<ProductMediaProps> = ({ product, className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const AppIcon = getProductAppIcon(product);

  if (product.customPreviewType === 'docucert') {
    return (
      <div
        className={`relative w-full aspect-[4/3] bg-[#F1F5F9] overflow-hidden flex items-center justify-center p-5 sm:p-6 ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] opacity-60"
        />
        {/* Architectural desktop mockup for DocuCert Verify */}
        <div className="relative w-full h-full bg-white rounded-lg border border-slate-200/90 shadow-sm flex flex-col overflow-hidden">
          <div className="h-7 px-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-300" />
              <span className="w-2 h-2 rounded-full bg-slate-300" />
              <span className="w-2 h-2 rounded-full bg-slate-300" />
            </div>
            <span className="font-mono text-[10px] text-slate-400">verify.edunext.site</span>
            <span className="text-[10px] font-medium text-[#2563EB]">QR Verify</span>
          </div>

          <div className="flex-1 p-4 grid grid-cols-12 gap-3 items-center bg-gradient-to-br from-white via-white to-slate-50">
            <div className="col-span-8 flex flex-col justify-between h-full py-1">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#2563EB] mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Digital Credential</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 leading-snug">
                  ใบรับรองสำเร็จหลักสูตร
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  กิจกรรมวิชาการและพัฒนาผู้เรียน
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-400">เลขที่เอกสาร</span>
                  <span className="font-mono text-slate-700 tabular-nums">CERT-2569-0891</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-400">สถานะลายเซ็น</span>
                  <span className="font-medium text-emerald-700">ยืนยันความถูกต้องแล้ว</span>
                </div>
              </div>
            </div>

            <div className="col-span-4 flex flex-col items-center justify-center bg-slate-50 rounded-md border border-slate-200/70 p-2.5 h-full">
              <QrCode className="w-12 h-12 text-slate-800 stroke-[1.5]" />
              <span className="mt-1.5 font-mono text-[9px] text-slate-500 tracking-tight">
                SCAN TO VERIFY
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product.imageUrl || imgError) {
    return (
      <div
        className={`relative w-full aspect-[4/3] bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50/60 overflow-hidden flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] opacity-55"
        />
        <div className="relative flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#2563EB] mb-3">
            <AppIcon className="w-7 h-7" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-slate-900">{product.name}</p>
          <p className="text-xs text-slate-500 mt-1">{product.techStack}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full aspect-[4/3] bg-[#F1F5F9] overflow-hidden ${className}`}>
      <img
        src={product.imageUrl}
        alt={`ตัวอย่างหน้าจอเว็บแอป ${product.name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-slate-900/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end justify-between p-4"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
          <Eye className="w-3.5 h-3.5" />
          <span>คลิกดูรายละเอียดและตัวอย่างระบบ</span>
        </span>
      </div>
    </div>
  );
};
