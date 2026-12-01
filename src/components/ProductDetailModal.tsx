import React, { useState } from 'react';
import { Check, Eye, Monitor, RefreshCw, ShoppingBag, X } from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../data/apps';
import { SubscriptionPlan, WebAppProduct } from '../types';
import { formatTHB } from '../utils/promptpay';
import { getProductAppIcon } from './EduGraphics';
import { ProductMedia } from './ProductMedia';

interface ProductDetailModalProps {
  product: WebAppProduct | null;
  onClose: () => void;
  onAddToCart: (product: WebAppProduct, plan: SubscriptionPlan) => void;
  onBuyNow: (product: WebAppProduct, plan: SubscriptionPlan) => void;
  onOpenRenewalForProduct: (product: WebAppProduct) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onBuyNow,
  onOpenRenewalForProduct,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('school');
  const [previewMode, setPreviewMode] = useState<'image' | 'demo'>('image');

  if (!product) return null;

  const AppIcon = getProductAppIcon(product);
  const selectedPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[0];
  const calculatedPrice =
    Math.round((product.baseAnnualPrice * selectedPlan.priceMultiplier) / 100) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="relative w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <AppIcon className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{product.techStack}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างรายละเอียด"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Content */}
        <div className="overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500">
                  ตัวอย่างหน้าจอระบบจริง
                </span>
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('image')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      previewMode === 'image'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>ภาพหน้าจอ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('demo')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      previewMode === 'demo'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>จำลองข้อมูลสด</span>
                  </button>
                </div>
              </div>

              {previewMode === 'image' ? (
                <div className="rounded-xl overflow-hidden border border-slate-200">
                  <ProductMedia product={product} />
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <span className="text-sm font-semibold text-slate-900">
                        {product.demoMetrics.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {product.slug}.edunext.site
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 my-4">
                      <div className="bg-white rounded-lg border border-slate-200 p-3.5">
                        <p className="text-xs text-slate-500">สถานะล่าสุด</p>
                        <p className="text-base font-semibold text-slate-900 mt-1 tabular-nums">
                          {product.demoMetrics.primaryStat}
                        </p>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3.5">
                        <p className="text-xs text-slate-500">สรุปภาพรวม</p>
                        <p className="text-base font-semibold text-[#2563EB] mt-1 tabular-nums">
                          {product.demoMetrics.secondaryStat}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                    {product.demoMetrics.rows.map((row) => (
                      <div
                        key={row.label}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <span className="text-slate-700 font-medium truncate">{row.label}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-slate-900 tabular-nums">{row.value}</span>
                          <span className="text-emerald-700 font-medium">{row.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">ความสามารถหลักของระบบ</h3>
              <ul className="space-y-2.5">
                {product.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-600">
                    <Check className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">ข้อมูลระบบและการต่ออายุ</h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="bg-slate-50 rounded-lg p-3 border border-slate-200/70">
                    <dt className="text-xs text-slate-500">{spec.label}</dt>
                    <dd className="text-sm font-medium text-slate-900 mt-0.5">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Right Column: Contiguous Annual Subscription Module */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-slate-50/50">
            <div className="space-y-6">
              <div>
                <h2 id="pdp-title" className="text-2xl font-bold text-slate-900 tracking-tight">
                  {product.name}
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{product.description}</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-3">
                  เลือกแพ็กเกจสมาชิกรายปี (Annual Subscription)
                </label>
                <div className="space-y-2.5">
                  {SUBSCRIPTION_PLANS.map((plan) => {
                    const planPrice =
                      Math.round((product.baseAnnualPrice * plan.priceMultiplier) / 100) * 100;
                    const isSelected = plan.id === selectedPlan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-white border-[#2563EB] ring-1 ring-[#2563EB]'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">{plan.name}</span>
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatTHB(planPrice)}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              {plan.billingLabel}
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{plan.shortDesc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  สิทธิประโยชน์ใน {selectedPlan.name}
                </p>
                <ul className="space-y-1.5">
                  {selectedPlan.deliverables.map((del) => (
                    <li key={del} className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{del}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-200 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-slate-500">
                  ค่าบริการ ({selectedPlan.durationMonths} เดือน)
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {formatTHB(calculatedPrice)}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    {selectedPlan.billingLabel}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, selectedPlan);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>เพิ่มลงตะกร้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => onBuyNow(product, selectedPlan)}
                  className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  สมัครใช้งานทันที
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRenewalForProduct(product);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>มีสิทธิ์ใช้งานเดิมอยู่แล้ว? คลิกเพื่อต่ออายุรายปี</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
