import React, { useState } from 'react';
import { Product, NegotiationSessionResult, NegotiationTurn } from '../types';
import { api } from '../services/api';
import { X, ArrowRight, ShieldCheck } from 'lucide-react';

interface NegotiationModalProps {
  product: Product;
  onClose: () => void;
  onProceedToCheckout: (productId: string, agreementToken: string, finalPrice: number) => void;
}

export const NegotiationModal: React.FC<NegotiationModalProps> = ({
  product,
  onClose,
  onProceedToCheckout,
}) => {
  const [targetDiscount, setTargetDiscount] = useState<number>(15);
  const [maxBudgetInput, setMaxBudgetInput] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [sessionResult, setSessionResult] = useState<NegotiationSessionResult | null>(null);
  const [displayedTurns, setDisplayedTurns] = useState<NegotiationTurn[]>([]);
  const [currentDisplayPrice, setCurrentDisplayPrice] = useState<number>(product.originalPrice);
  const [error, setError] = useState<string | null>(null);

  const startNegotiation = async () => {
    setIsRunning(true);
    setError(null);
    setDisplayedTurns([]);
    setCurrentDisplayPrice(product.originalPrice);

    try {
      const res = await api.runNegotiation({
        productId: product.id,
        targetDiscountPercent: targetDiscount,
        maxBudget: maxBudgetInput ? Number(maxBudgetInput) : undefined,
      });

      setSessionResult(res);

      // Animate transcript turn by turn to simulate live machine trading
      if (res.transcript && res.transcript.length > 0) {
        res.transcript.forEach((turn, idx) => {
          setTimeout(() => {
            setDisplayedTurns((prev) => [...prev, turn]);
            setCurrentDisplayPrice(turn.price);
          }, (idx + 1) * 600);
        });

        // Set finished after all turns animated
        setTimeout(() => {
          setIsRunning(false);
        }, (res.transcript.length + 1) * 600);
      } else {
        setIsRunning(false);
      }
    } catch (err: any) {
      setError(err.message || 'Bilateral negotiation failed.');
      setIsRunning(false);
    }
  };

  const isAgreed = sessionResult?.status === 'AGREED';
  const isStalemate = sessionResult?.status === 'STALEMATE';

  return (
    <div className="fixed inset-0 z-50 bg-[#141413]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141413] border border-[#33312E] w-full max-w-3xl flex flex-col shadow-2xl relative text-[#FAF9F5] font-sans">
        
        {/* Header - Engineering Blueprint Aesthetic */}
        <div className="border-b border-[#2A2826] bg-[#1F1E1D] p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 bg-[#DA7756]" />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#8A8780] flex items-center gap-2">
                <span>PROTOCOL: BILATERAL AGENT TRADE</span>
                <span>//</span>
                <span className="text-[#DA7756] animate-pulse">CHANNEL: OPEN</span>
              </div>
              <h2 className="text-sm font-semibold text-[#FAF9F5] font-mono tracking-tight mt-0.5">
                {product.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="font-mono text-xs text-[#8A8780] hidden sm:block">
              ASKING: <span className="text-[#FAF9F5] font-semibold">₹{product.originalPrice}</span>
            </div>
            <button
              onClick={onClose}
              className="text-[#8A8780] hover:text-[#FAF9F5] p-1 border border-transparent hover:border-[#33312E] transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bilateral Trade Arena */}
        <div className="p-6 space-y-6">
          
          {/* Machine Floor Representation */}
          <div className="border border-[#2A2826] bg-[#1A1918] p-5 relative overflow-hidden">
            {/* Grid Pattern Guide */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#222120_1px,transparent_1px),linear-gradient(to_bottom,#222120_1px,transparent_1px)] bg-[size:24px_24px] opacity-40 pointer-events-none" />

            <div className="relative flex items-center justify-between z-10">
              
              {/* Buyer Agent Endpoint */}
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="w-10 h-10 border border-[#FAF9F5] bg-[#FAF9F5] flex items-center justify-center relative shadow-sm">
                  <div className="w-2 h-2 bg-[#141413] animate-ping" />
                </div>
                <div>
                  <div className="font-mono text-xs font-semibold text-[#FAF9F5]">BUYER AGENT</div>
                  <div className="font-mono text-[9px] text-[#8A8780] uppercase">Autonomous Bidder</div>
                </div>
              </div>

              {/* Central Dynamic Odometer / Spread Visualizer */}
              <div className="flex flex-col items-center justify-center px-4">
                <div className="font-mono text-[10px] text-[#8A8780] uppercase tracking-wider mb-1">
                  CURRENT SETTLEMENT SPREAD
                </div>
                <div className="font-mono text-3xl sm:text-4xl font-bold text-[#DA7756] tracking-tight">
                  ₹{currentDisplayPrice}
                </div>
                {sessionResult && isAgreed && (
                  <div className="mt-1 font-mono text-[10px] text-[#2B7A3D] bg-[#2B7A3D]/10 border border-[#2B7A3D]/30 px-2 py-0.5 uppercase tracking-wider font-semibold">
                    AGREED // SAVED {sessionResult.discountPercentage}%
                  </div>
                )}
                {sessionResult && isStalemate && (
                  <div className="mt-1 font-mono text-[10px] text-[#DC2626] bg-[#DC2626]/10 border border-[#DC2626]/30 px-2 py-0.5 uppercase tracking-wider font-semibold">
                    DEADLOCK // CEILING REACHED
                  </div>
                )}
              </div>

              {/* Creator Agent Endpoint */}
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="w-10 h-10 border border-[#DA7756] bg-[#DA7756] flex items-center justify-center relative shadow-sm">
                  <div className="w-2 h-2 bg-[#FAF9F5] animate-ping" />
                </div>
                <div>
                  <div className="font-mono text-xs font-semibold text-[#DA7756]">CREATOR AGENT</div>
                  <div className="font-mono text-[9px] text-[#8A8780] uppercase">Store Policy Guardian</div>
                </div>
              </div>
            </div>

            {/* Connecting Protocol Line */}
            <div className="mt-4 pt-3 border-t border-[#2A2826] flex items-center justify-between text-[10px] font-mono text-[#8A8780]">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-[#FAF9F5] inline-block" />
                Zero Data Leakage: Ceilings strictly private
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-[#DA7756] inline-block" />
                Floor bounds enforced cryptographically
              </span>
            </div>
          </div>

          {/* Transcript Log Terminal */}
          <div className="border border-[#2A2826] bg-[#0E0E0D] p-4 h-48 overflow-y-auto font-mono text-xs space-y-2">
            <div className="text-[10px] text-[#8A8780] pb-1 border-b border-[#222120] uppercase tracking-wider">
              --- PROTOCOL EXECUTION TRANSCRIPT ---
            </div>

            {displayedTurns.length === 0 && !isRunning && !error && (
              <div className="text-[#8A8780] py-8 text-center text-xs">
                Configure your target parameters below and click <span className="text-[#DA7756]">"DISPATCH BUYER AGENT"</span> to initiate bilateral machine trade.
              </div>
            )}

            {displayedTurns.map((turn, idx) => {
              const isBuyer = turn.speaker === 'BUYER_AGENT';
              return (
                <div key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-[#8A8780] select-none text-[10px]">
                    [R{turn.round}]
                  </span>
                  <span
                    className={`font-semibold shrink-0 ${
                      isBuyer ? 'text-[#FAF9F5]' : 'text-[#DA7756]'
                    }`}
                  >
                    {isBuyer ? 'BUYER >' : 'CREATOR >'}
                  </span>
                  <span className="text-[#8A8780]">{turn.message}</span>
                </div>
              );
            })}

            {isRunning && (
              <div className="flex items-center gap-2 text-[#DA7756] animate-pulse">
                <span>[SYNCING SPREAD]</span>
                <span>Calculating concession matrices...</span>
              </div>
            )}

            {error && (
              <div className="text-[#DC2626] font-mono text-xs">
                [ERROR] {error}
              </div>
            )}
          </div>

          {/* Configuration Form (Before/Re-running) */}
          {!isAgreed && (
            <div className="border border-[#2A2826] bg-[#1A1918] p-4">
              <div className="text-xs font-mono font-medium text-[#FAF9F5] uppercase mb-3 flex items-center justify-between">
                <span>Buyer Strategy Controls</span>
                <span className="text-[10px] text-[#8A8780]">Asking Base: ₹{product.originalPrice}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono text-[#8A8780] uppercase mb-1">
                    Target Discount: {targetDiscount}% (₹{Math.round(product.originalPrice * (1 - targetDiscount / 100))})
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    step="5"
                    value={targetDiscount}
                    disabled={isRunning}
                    onChange={(e) => setTargetDiscount(Number(e.target.value))}
                    className="w-full accent-[#DA7756] cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] font-mono text-[#8A8780] mt-1">
                    <span>5% (Conservative)</span>
                    <span>15% (Standard)</span>
                    <span>30% (Aggressive)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[#8A8780] uppercase mb-1">
                    Max Spending Limit (INR, Optional)
                  </label>
                  <input
                    type="number"
                    placeholder={`e.g. ${product.originalPrice}`}
                    value={maxBudgetInput}
                    disabled={isRunning}
                    onChange={(e) => setMaxBudgetInput(e.target.value)}
                    className="w-full bg-[#141413] border border-[#2A2826] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#FAF9F5]"
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#2A2826] flex justify-end">
                <button
                  onClick={startNegotiation}
                  disabled={isRunning}
                  className="bg-[#DA7756] hover:bg-[#C15F3C] disabled:bg-[#33312E] text-white font-mono font-medium text-xs uppercase px-5 py-2.5 transition flex items-center gap-2"
                >
                  <span>{isRunning ? 'NEGOTIATING PROTOCOL...' : 'DISPATCH BUYER AGENT'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Agreement Settlement Box */}
          {isAgreed && sessionResult && sessionResult.finalAgreedPrice !== null && (
            <div className="border border-[#2B7A3D] bg-[#2B7A3D]/10 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-xs uppercase text-[#2B7A3D] font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#2B7A3D]" />
                    <span>HANDSHAKE PROTOCOL SEALED</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#FAF9F5] mt-1">
                    Final settlement locked at <strong className="text-white text-base">₹{sessionResult.finalAgreedPrice}</strong> (Saved ₹{product.originalPrice - sessionResult.finalAgreedPrice} / {sessionResult.discountPercentage}% discount).
                  </div>
                  <div className="font-mono text-[10px] text-[#8A8780] mt-0.5">
                    Token: {sessionResult.agreementToken?.substring(0, 16)}... (Valid for 2 hours)
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    onClick={() =>
                      onProceedToCheckout(
                        product.id,
                        sessionResult.agreementToken!,
                        sessionResult.finalAgreedPrice!
                      )
                    }
                    className="bg-[#2B7A3D] hover:bg-[#236331] text-white font-mono font-medium text-xs uppercase px-6 py-3 border border-[#2B7A3D] transition flex items-center justify-center gap-2"
                  >
                    <span>PROCEED TO DEMO PAYMENT (₹{sessionResult.finalAgreedPrice})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-[10px] text-[#8A8780]">
                    Fake / demo payment only — no real money charged
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
