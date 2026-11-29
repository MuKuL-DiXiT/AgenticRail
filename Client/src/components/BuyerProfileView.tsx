import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { BuyerStrategy, BuyerNegotiationHistoryItem, TodayPurchasedItem } from '../types';
import { MarkdownNotice } from './MarkdownNotice';
import {
  ShieldCheck,
  Sliders,
  DollarSign,
  Layers,
  ArrowRight,
  User as UserIcon,
  RefreshCw,
  BookOpen,
  CheckCircle,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';

export const BuyerProfileView: React.FC<{
  onNavigateToMarketplace: () => void;
  onNavigateToLibrary?: () => void;
}> = ({
  onNavigateToMarketplace,
  onNavigateToLibrary,
}) => {
  const { user } = useAuth();
  const [strategy, setStrategy] = useState<BuyerStrategy | null>(null);
  const [todayPurchases, setTodayPurchases] = useState<TodayPurchasedItem[]>([]);
  const [recentSessions, setRecentSessions] = useState<BuyerNegotiationHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Form Fields
  const [budgetMax, setBudgetMax] = useState<string>('');
  const [dailySpendingLimit, setDailySpendingLimit] = useState<string>('');
  const [targetDiscountPercent, setTargetDiscountPercent] = useState<number>(15);
  const [negotiationStrategy, setNegotiationStrategy] = useState<'AGGRESSIVE' | 'BALANCED' | 'PRAGMATIC'>('BALANCED');

  const fetchBuyerProfileData = async () => {
    try {
      setLoading(true);
      const data = await api.getBuyerNegotiationStrategy();
      if (data.strategy) {
        setStrategy(data.strategy);
        setBudgetMax(data.strategy.budgetMax !== null ? String(data.strategy.budgetMax) : '');
        setDailySpendingLimit(data.strategy.dailySpendingLimit !== null ? String(data.strategy.dailySpendingLimit) : '');
        setTargetDiscountPercent(data.strategy.targetDiscountPercent || 15);
        setNegotiationStrategy(data.strategy.negotiationStrategy || 'BALANCED');
      }
      setTodayPurchases(data.todayPurchases || []);
      setRecentSessions(data.recentSessions || []);
    } catch (err: any) {
      console.error('Failed to load buyer strategy:', err);
      setStatusMessage(`Error loading profile: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuyerProfileData();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const res = await api.updateBuyerNegotiationStrategy({
        budgetMax: budgetMax ? Number(budgetMax) : null,
        dailySpendingLimit: dailySpendingLimit ? Number(dailySpendingLimit) : null,
        targetDiscountPercent: Number(targetDiscountPercent),
        negotiationStrategy,
      });

      setStrategy((prev) => ({
        ...prev!,
        ...res.strategy,
      }));

      setStatusMessage(
        `**Buyer Settings & Policy Updated.**\n- **Daily Spending Limit:** ${
          res.strategy.dailySpendingLimit ? `₹${res.strategy.dailySpendingLimit}` : 'None (Unlimited)'
        }\n- **Per-Purchase Ceiling:** ${
          res.strategy.budgetMax ? `₹${res.strategy.budgetMax}` : 'None (Unlimited)'
        }\n- **Target Discount:** ${res.strategy.targetDiscountPercent}%\n- **Negotiation Posture:** ${
          res.strategy.negotiationStrategy
        }\n\n*These limits and strategic reservation bounds are strictly confidential and will never be disclosed to creator agents.*`
      );
    } catch (err: any) {
      setStatusMessage(`Error saving settings: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const spentToday = strategy?.spentToday || 0;
  const dailyLimitNum = strategy?.dailySpendingLimit || null;
  const dailyLimitProgress = dailyLimitNum ? Math.min(100, Math.round((spentToday / dailyLimitNum) * 100)) : 0;

  return (
    <div className="space-y-8 font-sans">
      {/* Top Banner with Blueprint Grid */}
      <div className="border border-[#E5E0D8] bg-[#F3EFE7] p-6 blueprint-card bg-grid-fine relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="text-xs font-mono font-medium text-[#DA7756] tracking-wider uppercase mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#DA7756]" />
              BUYER PROTOCOL CONSOLE // LIMITS & STRATEGY
            </div>
            <h1 className="text-2xl font-semibold text-[#1F1E1D]">
              {user?.name || user?.email.split('@')[0]} — Buyer Profile
            </h1>
            <p className="text-xs text-[#57534E] mt-1 max-w-2xl font-normal">
              Manage your confidential spending limits and autonomous agent negotiation rules. The platform ensures strict zero information leakage: seller agents cannot see your ceilings or maximum willingness-to-pay.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Account Role</div>
              <div className="text-base font-semibold text-[#1F1E1D]">BUYER</div>
            </div>
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Spent Today</div>
              <div className="text-base font-semibold text-[#DA7756]">₹{spentToday}</div>
            </div>
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Negotiated Deals</div>
              <div className="text-base font-semibold text-[#2B7A3D]">
                {recentSessions.filter((s) => s.status === 'AGREED').length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {statusMessage && (
        <MarkdownNotice
          content={statusMessage}
          type={statusMessage.toLowerCase().startsWith('error') ? 'error' : 'success'}
          onDismiss={() => setStatusMessage(null)}
        />
      )}

      {/* Main Settings Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Columns: Limits & Negotiation Form */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSaveProfile} className="border border-[#E5E0D8] bg-white p-6 space-y-6">
            
            {/* Section 1: Spending Safeguards & Daily Limit */}
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E0D8]">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#DA7756]" />
                  <h2 className="text-sm font-semibold text-[#1F1E1D] tracking-wide">
                    Spending Safeguards & Daily Limits
                  </h2>
                </div>
                <span className="text-[10px] font-mono font-medium bg-[#FDF2EE] text-[#DA7756] border border-[#F3C4B3] px-1.5 py-0.5 uppercase">
                  TRANSACTION ENFORCED
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Daily Maximum Spending Limit (₹ INR)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="e.g. 5000 (leave blank for unlimited)"
                      value={dailySpendingLimit}
                      onChange={(e) => setDailySpendingLimit(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                    />
                  </div>
                  <p className="text-[10px] font-mono text-[#A8A29E] mt-1">
                    Transactions that push total daily spending beyond this figure will be blocked.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Single Purchase Ceiling (₹ INR)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="e.g. 2000 (leave blank for unlimited)"
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                    />
                  </div>
                  <p className="text-[10px] font-mono text-[#A8A29E] mt-1">
                    Any single product checkout exceeding this amount is automatically blocked.
                  </p>
                </div>
              </div>

              {/* Daily Limit Tracker Progress */}
              {dailyLimitNum !== null && (
                <div className="mt-4 p-3 bg-[#FAF8F5] border border-[#E5E0D8]">
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-[#57534E]">Daily Budget Utilization:</span>
                    <span className="font-semibold text-[#1F1E1D]">
                      ₹{spentToday} / ₹{dailyLimitNum} ({dailyLimitProgress}%)
                    </span>
                  </div>
                  <div className="w-full bg-[#E5E0D8] h-2 relative overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        dailyLimitProgress >= 90
                          ? 'bg-[#DC2626]'
                          : dailyLimitProgress >= 60
                          ? 'bg-[#DA7756]'
                          : 'bg-[#2B7A3D]'
                      }`}
                      style={{ width: `${dailyLimitProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Spent Today Breakdown: Successfully Purchased Items */}
              <div className="mt-5 border border-[#E5E0D8] bg-[#FAF8F5] p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#E5E0D8]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#DA7756]" />
                    <h3 className="text-xs font-mono uppercase font-semibold text-[#1F1E1D] tracking-wider">
                      Spent Today Breakdown // Completed Purchases ({todayPurchases.length})
                    </h3>
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#DA7756]">
                    Total Spent Today: ₹{spentToday}
                  </div>
                </div>

                {todayPurchases.length === 0 ? (
                  <div className="p-4 bg-white border border-dashed border-[#E5E0D8] text-center font-mono text-xs text-[#78716C]">
                    No purchases completed today yet. Only successfully paid and verified orders count toward your daily spending limit.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {todayPurchases.map((item) => (
                      <div
                        key={item.orderId + item.productId}
                        className="bg-white border border-[#E5E0D8] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 border border-[#E5E0D8] bg-[#F3EFE7] text-[#DA7756] uppercase">
                              [{item.type}]
                            </span>
                            <span className="text-xs font-semibold text-[#1F1E1D] truncate">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-mono text-[#78716C]">
                              ({item.category})
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-mono text-[#78716C]">
                            <span>
                              Time:{' '}
                              {new Date(item.purchasedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {item.discountSaved > 0 && (
                              <span className="text-[#2B7A3D] font-medium">
                                Saved ₹{item.discountSaved} via negotiation
                              </span>
                            )}
                            {item.paymentId && (
                              <span className="text-[10px] text-[#A8A29E] truncate max-w-[150px]">
                                Ref: {item.paymentId}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                          <div className="text-right">
                            <div className="font-mono font-bold text-sm text-[#1F1E1D]">
                              ₹{item.finalPrice}
                            </div>
                            {item.discountSaved > 0 && (
                              <div className="font-mono text-[10px] text-[#78716C] line-through">
                                ₹{item.originalPrice}
                              </div>
                            )}
                          </div>
                          {onNavigateToLibrary && (
                            <button
                              type="button"
                              onClick={onNavigateToLibrary}
                              className="bg-[#FAF8F5] hover:bg-[#1F1E1D] hover:text-white border border-[#1F1E1D] text-[#1F1E1D] font-mono text-[10px] uppercase font-medium px-2.5 py-1.5 transition flex items-center gap-1.5"
                            >
                              <BookOpen className="w-3 h-3 text-[#DA7756]" />
                              <span>View in Library</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Autonomous Negotiation Rules */}
            <div className="pt-4 border-t border-[#E5E0D8]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E5E0D8]">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#DA7756]" />
                  <h2 className="text-sm font-semibold text-[#1F1E1D] tracking-wide">
                    Confidential Bilateral Negotiation Rules
                  </h2>
                </div>
                <span className="text-[10px] font-mono font-medium bg-[#F3EFE7] text-[#1F1E1D] border border-[#E5E0D8] px-1.5 py-0.5 uppercase">
                  ZERO DATA LEAKAGE
                </span>
              </div>

              <p className="text-xs text-[#57534E] mb-4 leading-relaxed font-normal">
                When you initiate a deal via <strong className="text-[#1F1E1D]">"Negotiate Offer"</strong> in the Marketplace or instruct your AI Copilot, your Buyer Agent uses these parameters to autonomously bid against the seller's agent.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] font-mono text-[#78716C] uppercase">
                      Target Savings Goal: {targetDiscountPercent}%
                    </label>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    step="5"
                    value={targetDiscountPercent}
                    onChange={(e) => setTargetDiscountPercent(Number(e.target.value))}
                    className="w-full accent-[#DA7756] cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] font-mono text-[#8A8780] mt-1">
                    <span>5% (Conservative)</span>
                    <span>15% (Standard)</span>
                    <span>30% (Aggressive)</span>
                  </div>
                  <p className="text-[10px] font-mono text-[#A8A29E] mt-2">
                    Opening bid begins at or near this discount rate depending on tactical posture.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Tactical Negotiation Posture
                  </label>
                  <select
                    value={negotiationStrategy}
                    onChange={(e: any) => setNegotiationStrategy(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                  >
                    <option value="AGGRESSIVE">AGGRESSIVE (Drives hard bargain, concedes slowly)</option>
                    <option value="BALANCED">BALANCED (Pragmatic compromise across 2-3 rounds)</option>
                    <option value="PRAGMATIC">PRAGMATIC (Concedes faster to secure agreement)</option>
                  </select>
                  <p className="text-[10px] font-mono text-[#A8A29E] mt-2">
                    Governs how far your agent will step toward the creator counter-offer.
                  </p>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-[#E5E0D8] flex items-center justify-between">
              <span className="text-[10px] font-mono text-[#78716C]">
                Changes take effect immediately on next agent handshake
              </span>
              <button
                type="submit"
                disabled={saving}
                className="bg-[#1F1E1D] hover:bg-[#33312E] disabled:bg-[#78716C] text-white font-mono font-medium text-xs uppercase px-5 py-2.5 border border-[#1F1E1D] transition"
              >
                {saving ? 'SAVING RULES...' : 'SAVE BUYER POLICY & LIMITS'}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Account & Security Profile */}
        <div className="space-y-6">
          <div className="border border-[#E5E0D8] bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E5E0D8]">
              <UserIcon className="w-4 h-4 text-[#DA7756]" />
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#1F1E1D]">
                Buyer Credentials
              </h3>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <span className="text-[10px] text-[#78716C] uppercase block">Email</span>
                <span className="text-[#1F1E1D] font-medium break-all">{user?.email}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#78716C] uppercase block">Display Name</span>
                <span className="text-[#1F1E1D]">{user?.name || 'Anonymous Buyer'}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#78716C] uppercase block">Profile Security</span>
                <span className="text-[#2B7A3D] font-medium flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Neon Zero-Leak Cryptographic Storage
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5E0D8]">
              <button
                onClick={onNavigateToMarketplace}
                className="w-full bg-[#FAF8F5] hover:bg-[#F3EFE7] border border-[#E5E0D8] text-[#1F1E1D] font-mono text-xs py-2 uppercase transition flex items-center justify-center gap-1.5"
              >
                <span>Browse Marketplace</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#DA7756]" />
              </button>
            </div>
          </div>

          <div className="border border-[#E5E0D8] bg-[#FDFBF7] p-4 text-xs font-sans text-[#57534E] leading-relaxed">
            <div className="font-mono text-[10px] text-[#DA7756] font-semibold uppercase mb-1">
              GUARANTEE // ZERO INFORMATION LEAKAGE
            </div>
            Your reservation ceiling and maximum budget are strictly stored inside your private Buyer profile in Neon DB. During the Handshake Protocol, the Buyer Agent issues proposal numbers without ever revealing your underlying ceiling to the seller.
          </div>

          {/* Atomic Transaction & Rollback Guarantee Card */}
          <div className="border border-[#E5E0D8] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E0D8]">
              <RotateCcw className="w-4 h-4 text-[#DA7756]" />
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#1F1E1D]">
                Atomic Payment & Rollback Protocol
              </h3>
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed font-sans">
              Every checkout is executed under strict ACID transactional guarantees. If payment is declined, cancelled, or fails verification:
            </p>
            <ul className="text-[11px] font-mono text-[#57534E] space-y-1.5 list-disc pl-4">
              <li>Order is marked <span className="text-[#DC2626] font-semibold">FAILED</span> immediately.</li>
              <li>Any provisional subscription/entitlement is atomically revoked.</li>
              <li>Failed attempts <span className="font-semibold text-[#1F1E1D]">never deduct</span> from your daily spending limit.</li>
            </ul>
            <div className="pt-2 text-[10px] font-mono text-[#2B7A3D] flex items-center gap-1.5 border-t border-[#E5E0D8]">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Full Rollback & Zero Residual Access Enforced</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Autonomous Negotiation Sessions Table */}
      <div className="border border-[#E5E0D8] bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E5E0D8]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#DA7756]" />
            <h2 className="text-sm font-semibold text-[#1F1E1D] tracking-wide">
              Recent Autonomous Negotiation Sessions
            </h2>
          </div>
          <button
            onClick={fetchBuyerProfileData}
            className="text-[10px] font-mono text-[#78716C] hover:text-[#1F1E1D] flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Refresh History</span>
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center font-mono text-xs text-[#78716C]">
            Loading negotiation history...
          </div>
        ) : recentSessions.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-[#E5E0D8] text-xs font-mono text-[#78716C]">
            No negotiation sessions recorded yet. Visit the Marketplace and click <span className="text-[#DA7756]">"Negotiate"</span> on any product!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#E5E0D8]">
              <thead className="bg-[#F3EFE7] border-b border-[#E5E0D8] text-[#57534E] uppercase font-mono text-[10px]">
                <tr>
                  <th className="p-3">Product Title</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Asking Base</th>
                  <th className="p-3">Agreed Settlement</th>
                  <th className="p-3">Savings</th>
                  <th className="p-3">Rounds</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {recentSessions.map((s) => {
                  const isAgreed = s.status === 'AGREED';
                  return (
                    <tr key={s.id} className="hover:bg-[#FAF8F5] transition font-sans">
                      <td className="p-3 font-semibold text-[#1F1E1D]">{s.productTitle}</td>
                      <td className="p-3 text-[#57534E] font-mono text-[11px]">{s.productCategory}</td>
                      <td className="p-3 font-mono text-[#78716C]">₹{s.initialPrice}</td>
                      <td className="p-3 font-mono font-bold text-[#1F1E1D]">
                        {s.agreedPrice ? `₹${s.agreedPrice}` : '—'}
                      </td>
                      <td className="p-3 font-mono text-[11px]">
                        {isAgreed ? (
                          <span className="text-[#2B7A3D] font-semibold">
                            ₹{s.savings} ({s.discountPercentage}% off)
                          </span>
                        ) : (
                          <span className="text-[#78716C]">None</span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[#57534E]">{s.roundsCount}</td>
                      <td className="p-3">
                        <span
                          className={`text-[10px] font-mono font-medium px-2 py-0.5 border ${
                            isAgreed
                              ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                              : 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono text-[11px] text-[#78716C]">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
