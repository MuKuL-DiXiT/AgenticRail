import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Volume2, VolumeX, ArrowRight } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onEnterMarketplace: () => void;
  onOpenStudio: () => void;
}

// Scramble Text Button with Instant Hard Wipe
const ScrambleButton: React.FC<{
  label: string;
  onClick: () => void;
  variant?: 'terracotta' | 'dark' | 'cream';
  className?: string;
}> = ({ label, onClick, variant = 'terracotta', className = '' }) => {
  const [displayText, setDisplayText] = useState(label);
  const chars = '!<>-_\\/[]{}—=+*^?#________';

  const triggerScramble = () => {
    let iteration = 0;
    const interval = setInterval(() => {
      setDisplayText(
        label
          .split('')
          .map((_, index) => {
            if (index < iteration) return label[index];
            return chars[Math.floor(Math.random() * chars.length)];
          })
          .join('')
      );
      if (iteration >= label.length) {
        clearInterval(interval);
      }
      iteration += 1 / 2;
    }, 25);
  };

  const bgStyles =
    variant === 'terracotta'
      ? 'bg-[#D97757] text-[#FAF9F5] border-[#D97757]'
      : variant === 'cream'
      ? 'bg-[#FAF9F5] text-[#141413] border-[#141413]'
      : 'bg-[#1F1E1D] text-[#FAF9F5] border-[#FAF9F5]/30';

  return (
    <button
      onClick={onClick}
      onMouseEnter={triggerScramble}
      className={`relative group overflow-hidden font-mono uppercase text-xs font-semibold px-6 py-4 border transition-all ${bgStyles} ${className}`}
    >
      {/* Hard Wipe from Left to Right (no easing) */}
      <span className="absolute inset-0 w-full h-full bg-[#141413] translate-x-[-100%] group-hover:translate-x-0 transition-transform duration-150 ease-linear pointer-events-none" />
      <span className="relative z-10 flex items-center gap-2 group-hover:text-[#FAF9F5]">
        {displayText}
        <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </button>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterMarketplace,
  onOpenStudio,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinnedSceneRef = useRef<HTMLDivElement>(null);

  // Custom Cursor Coordinates
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Audio Context for Mechanical Clicks & Thunk
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playClickSound = (freq = 800, duration = 0.03) => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      // Audio autoplay policy
    }
  };

  const playStampThunk = () => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (e) {}
  };

  // Scroll Timeline State Values
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    // Lenis Smooth Scroll
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const ticker = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    // Mouse coordinates tracker
    const handleMouseMove = (e: MouseEvent) => {
      setCoords({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);

    // GSAP ScrollTrigger Pinned Protocol Scene
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: pinnedSceneRef.current,
        start: 'top top',
        end: '+=4000',
        pin: true,
        scrub: 1,
        onUpdate: (self) => {
          setScrollProgress(self.progress);
        },
      });
    }, containerRef);

    return () => {
      ctx.revert();
      lenis.destroy();
      gsap.ticker.remove(ticker);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // Progress milestones
  const isChannelOpen = scrollProgress > 0.05;
  const isDiscovery = scrollProgress >= 0.18 && scrollProgress < 0.45;
  const isNegotiation = scrollProgress >= 0.45 && scrollProgress < 0.72;
  const isAgreement = scrollProgress >= 0.72 && scrollProgress < 0.86;
  const isSettlement = scrollProgress >= 0.86;

  // Sound triggers on state changes
  useEffect(() => {
    if (isNegotiation) playClickSound(750, 0.02);
  }, [Math.floor(scrollProgress * 20)]);

  useEffect(() => {
    if (isSettlement && scrollProgress > 0.94) {
      playStampThunk();
    }
  }, [scrollProgress > 0.94]);

  // Rolling Price for Negotiation Odometer (rolls from ₹4,650 down to ₹4,400)
  const negoProgress = Math.max(0, Math.min(1, (scrollProgress - 0.45) / 0.25));
  const currentPrice = Math.round(4650 - negoProgress * 250);

  // Distance between agents (starts 80% apart, closes to 0% at Agreement)
  const agentGapPercent = isAgreement || isSettlement ? 0 : Math.max(0, (1 - scrollProgress / 0.75) * 40);

  return (
    <div ref={containerRef} className="relative bg-[#141413] text-[#FAF9F5] select-none overflow-x-hidden">
      {/* 1. Custom Blueprint Crosshair Cursor */}
      <div
        className="hidden lg:block fixed pointer-events-none z-50 text-[10px] font-mono text-[#D97757]"
        style={{
          left: `${coords.x}px`,
          top: `${coords.y}px`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        <div className="w-3.5 h-3.5 border border-[#D97757] relative">
          <div className="absolute inset-0 m-auto w-1 h-1 bg-[#D97757]" />
        </div>
        <div className="absolute left-5 top-[-4px] tracking-tight whitespace-nowrap bg-[#141413]/80 px-1 border border-[#D97757]/30">
          [{coords.x.toString().padStart(4, '0')},{coords.y.toString().padStart(4, '0')}]
        </div>
      </div>

      {/* 2. Top Blueprint Telemetry Header */}
      <header className="fixed top-0 left-0 w-full z-40 border-b border-[#FAF9F5]/10 bg-[#141413]/90 backdrop-blur-md px-4 sm:px-8 py-3 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 bg-[#D97757] animate-pulse" />
          <span className="font-semibold text-[#FAF9F5] tracking-wider">
            BOTBOT // THE FLOOR WHERE MACHINES TRADE
          </span>
          <span className="hidden sm:inline text-[#8A8780] border-l border-[#FAF9F5]/10 pl-3 text-[11px]">
            LATENCY: 12ms • AUTONOMOUS RUNTIME
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="flex items-center gap-1.5 text-[#8A8780] hover:text-[#FAF9F5] border border-[#FAF9F5]/10 px-2.5 py-1 text-[11px] transition"
          >
            {soundEnabled ? <Volume2 className="w-3 h-3 text-[#D97757]" /> : <VolumeX className="w-3 h-3" />}
            <span>[SOUND: {soundEnabled ? 'ON' : 'OFF'}]</span>
          </button>

          <button
            onClick={onOpenStudio}
            className="hidden sm:inline-flex items-center gap-1.5 border border-[#FAF9F5]/20 hover:border-[#D97757] text-[#FAF9F5] px-3 py-1 text-xs font-mono uppercase tracking-wider transition"
            title="Upload video courses to Cloudflare R2"
          >
            <span>UPLOAD VIDEOS (R2)</span>
          </button>

          <button
            onClick={onEnterMarketplace}
            className="bg-[#D97757] hover:bg-[#C15F3C] text-[#FAF9F5] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider transition border border-[#D97757]"
          >
            ENTER FLOOR
          </button>
        </div>
      </header>

      {/* 3. Faint Film Grain & 12-Column Blueprint Grid Overlay */}
      <div className="fixed inset-0 pointer-events-none z-10 opacity-30 bg-grid-fine" />
      <div className="fixed inset-0 pointer-events-none z-10 grid grid-cols-12 max-w-7xl mx-auto px-4 sm:px-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="border-r border-[#FAF9F5]/[0.04] h-full relative">
            <span className="absolute top-20 right-[-3px] text-[9px] font-mono text-[#8A8780]/30 select-none">
              +
            </span>
            <span className="absolute top-1/2 right-[-3px] text-[9px] font-mono text-[#8A8780]/30 select-none">
              +
            </span>
            <span className="absolute bottom-20 right-[-3px] text-[9px] font-mono text-[#8A8780]/30 select-none">
              +
            </span>
          </div>
        ))}
      </div>

      {/* 4. Streaming Background ASCII Order Book (8% Opacity) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-[0.06] font-mono text-[10px] leading-relaxed p-6 select-none flex flex-col justify-between">
        <div>
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="whitespace-nowrap">
              ASK 0x{((i + 1) * 739).toString(16).toUpperCase()} • VOL: {(i * 4.2).toFixed(1)}k • ₹
              {(4200 + i * 25).toLocaleString()} • BID 0x{((i + 2) * 812).toString(16).toUpperCase()} • MATCH_CONFIRMED
            </div>
          ))}
        </div>
        <div className="text-right">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="whitespace-nowrap">
              SETTLED PROTOCOL PKT #{10940 + i} • MERKLE_ROOT: 0x{((i + 9) * 941).toString(16)} • RAZORPAY_HASH_OK
            </div>
          ))}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 5. THE PINNED SCENE: "THE HANDSHAKE PROTOCOL" (ScrollTrigger)   */}
      {/* ============================================================== */}
      <section ref={pinnedSceneRef} className="h-screen w-full relative z-20 flex flex-col justify-between p-6 sm:p-12 overflow-hidden">
        {/* Stage Status Telemetry Line */}
        <div className="pt-14 flex items-center justify-between border-b border-[#FAF9F5]/10 pb-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#D97757] font-semibold">
              {scrollProgress < 0.18 && '§01 // INITIAL_CONTACT'}
              {scrollProgress >= 0.18 && scrollProgress < 0.45 && '§02 // DISCOVERY & SPECS SCAN'}
              {scrollProgress >= 0.45 && scrollProgress < 0.72 && '§03 // NEGOTIATION / T+00:03.21'}
              {scrollProgress >= 0.72 && scrollProgress < 0.86 && '§04 // AGREEMENT & CONSENSUS'}
              {scrollProgress >= 0.86 && '§05 // SETTLEMENT & CRYPTOGRAPHIC PROOF'}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[#8A8780] text-[11px]">
            <span>SCROLL_SCRUB: {(scrollProgress * 100).toFixed(0)}%</span>
            <span>CHANNEL: <strong className={isChannelOpen ? 'text-[#D97757]' : 'text-[#FAF9F5]'}>{isChannelOpen ? 'OPEN' : 'IDLE'}</strong></span>
          </div>
        </div>

        {/* Dynamic Center Stage */}
        <div className="relative flex-1 flex flex-col items-center justify-center w-full max-w-6xl mx-auto my-auto">
          {/* A. HERO STAGE (Start) */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-300 ${
              scrollProgress < 0.22 ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Split Gigantic Headline */}
            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 text-center md:text-left mb-12">
              <h1 className="font-grotesk text-5xl sm:text-7xl lg:text-[clamp(64px,9vw,140px)] font-bold text-[#FAF9F5] leading-none tracking-tighter uppercase">
                Agents buy.
              </h1>
              <h1 className="font-grotesk text-5xl sm:text-7xl lg:text-[clamp(64px,9vw,140px)] font-bold text-[#D97757] leading-none tracking-tighter uppercase md:text-right">
                Agents sell.
              </h1>
            </div>

            <p className="font-mono text-xs sm:text-sm text-[#8A8780] max-w-xl text-center mb-8">
              The autonomous commerce rail where buyer agents negotiate, enforce budgets, and settle virtual assets with merchant agents in milliseconds.
            </p>

            <div className="text-[11px] font-mono text-[#FAF9F5]/40 flex items-center gap-2 animate-bounce">
              <span>↓ SCROLL TO INITIATE LIVE PROTOCOL DEAL</span>
            </div>
          </div>

          {/* B. DISCOVERY STAGE */}
          {isDiscovery && (
            <div className="absolute inset-0 flex items-center justify-between gap-6 px-4">
              {/* Left Reasoning Feed */}
              <div className="w-1/3 bg-[#1F1E1D] border border-[#FAF9F5]/10 p-4 font-mono text-xs text-[#8A8780] space-y-2">
                <div className="text-[#FAF9F5] font-semibold border-b border-[#FAF9F5]/10 pb-1 text-[11px]">
                  [BUYER_KERNEL_REASONING]
                </div>
                <div className="text-[#D97757]">Scanning Merchant Stream...</div>
                <div>Filter rule: Category == "Programming"</div>
                <div>Filter rule: Max Budget &lt;= ₹4,500</div>
                <div className="text-[#FAF9F5]">→ MATCH: SKU_7729 (Fullstack Agent Systems)</div>
                <div className="text-[10px] text-[#8A8780]">Crosshair locking price telemetry...</div>
              </div>

              {/* Center Stream of SKU Cards */}
              <div className="flex-1 flex flex-col items-center gap-3">
                <div className="text-[11px] font-mono text-[#8A8780]">STREAMING LIVE INVENTORY</div>
                <div className="w-full max-w-sm border border-[#FAF9F5]/20 bg-[#1F1E1D] p-4 relative">
                  {/* Moving Terracotta Crosshair */}
                  <div className="absolute top-2 right-2 w-4 h-4 border border-[#D97757] animate-pulse" />
                  <div className="font-mono text-xs text-[#FAF9F5] font-semibold mb-1">
                    SKU_7729: Fullstack Agent Systems
                  </div>
                  <div className="font-mono text-[11px] text-[#8A8780] flex justify-between">
                    <span>TYPE: COURSE</span>
                    <span>STOCK: VIRTUAL</span>
                  </div>
                  <div className="mt-2 text-sm font-mono text-[#D97757] font-bold">
                    LIST PRICE: ₹4,650
                  </div>
                </div>

                <div className="w-full max-w-sm border border-[#FAF9F5]/10 bg-[#1F1E1D]/40 p-3 opacity-40 line-through text-[11px] font-mono">
                  SKU_1044: Intro Python (Excluded: Budget/Spec mismatch)
                </div>
              </div>
            </div>
          )}

          {/* C. NEGOTIATION STAGE */}
          {isNegotiation && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              {/* Odometer Price Display */}
              <div className="text-center mb-8">
                <div className="text-[11px] font-mono text-[#8A8780] uppercase tracking-wider mb-1">
                  CLEARING PRICE ODOMETER
                </div>
                <div className="font-grotesk text-6xl sm:text-8xl font-bold text-[#D97757] tracking-tight">
                  ₹{currentPrice.toLocaleString()}
                </div>
                <div className="text-xs font-mono text-[#8A8780] mt-1">
                  OFFER SPREAD CLOSING: ₹{(currentPrice - 4400).toLocaleString()} TO SETTLEMENT
                </div>
              </div>

              {/* Bouncing Monospace Negotiation Messages */}
              <div className="w-full max-w-md border border-[#FAF9F5]/10 bg-[#1F1E1D] p-4 font-mono text-xs space-y-2">
                <div className="flex justify-between text-[#FAF9F5]">
                  <span>[BUYER]</span>
                  <span>OFFER ₹4,200</span>
                </div>
                <div className="flex justify-between text-[#D97757]">
                  <span>[MERCHANT]</span>
                  <span>COUNTER ₹4,650</span>
                </div>
                <div className="flex justify-between text-[#FAF9F5]">
                  <span>[BUYER]</span>
                  <span>OFFER ₹4,400</span>
                </div>
                {scrollProgress > 0.62 && (
                  <div className="flex justify-between text-[#D97757] font-bold border-t border-[#FAF9F5]/10 pt-1">
                    <span>[MERCHANT]</span>
                    <span>ACCEPT ₹4,400 (DISCOUNT APPLIED)</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* D. AGREEMENT STAGE (Merged Rectangle & Blueprint Flash) */}
          {isAgreement && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              <div className="border border-[#FAF9F5]/20 bg-[#1F1E1D] p-6 max-w-md w-full text-center">
                <div className="text-[10px] font-mono text-[#D97757] uppercase tracking-widest mb-2">
                  [MUTUAL_CONSENSUS_REACHED]
                </div>
                <div className="font-grotesk text-2xl font-bold text-[#FAF9F5] uppercase mb-4">
                  Terms of Agreement Locked
                </div>
                <div className="font-mono text-xs text-[#8A8780] text-left space-y-1.5 border-t border-[#FAF9F5]/10 pt-3">
                  <div>PRODUCT: Fullstack Agent Systems (Course)</div>
                  <div>AGREED PRICE: <strong className="text-[#FAF9F5]">₹4,400</strong> (Saved ₹250)</div>
                  <div>BUYER BUDGET: ₹4,500 (PASSED)</div>
                  <div>ESCROW ROUTE: Razorpay Direct Signature</div>
                </div>
              </div>
            </div>
          )}

          {/* E. SETTLEMENT STAGE (Receipt Strip with Sawtooth Edge & Stamp) */}
          {isSettlement && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              <div
                className={`w-full max-w-sm bg-[#FAF9F5] text-[#141413] p-6 border-x border-t border-[#141413] shadow-2xl relative transition-transform ${
                  scrollProgress > 0.94 ? 'scale-100' : 'scale-95'
                }`}
              >
                {/* Receipt Header */}
                <div className="border-b border-dashed border-[#141413]/30 pb-3 mb-4 text-center font-mono">
                  <div className="font-bold text-sm tracking-wider">BOTBOT PROTOCOL RECEIPT</div>
                  <div className="text-[10px] text-[#8A8780]">TRANSACTION_ID: 0x9AF402...</div>
                </div>

                {/* Receipt Lines */}
                <div className="font-mono text-xs space-y-2 mb-6">
                  <div className="flex justify-between">
                    <span>1x Fullstack Agent Systems</span>
                    <span>₹4,650</span>
                  </div>
                  <div className="flex justify-between text-[#C15F3C]">
                    <span>Category Group Discount</span>
                    <span>-₹250</span>
                  </div>
                  <div className="border-t border-[#141413] pt-2 flex justify-between font-bold text-sm">
                    <span>TOTAL SETTLED</span>
                    <span>₹4,400</span>
                  </div>
                </div>

                {/* Sawtooth Perforated Bottom Edge */}
                <div className="absolute bottom-[-10px] left-0 w-full h-[10px] overflow-hidden flex">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <div
                      key={i}
                      className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[10px] border-t-[#FAF9F5]"
                    />
                  ))}
                </div>

                {/* Hard Terracotta SETTLED Stamp with Overshoot */}
                {scrollProgress > 0.93 && (
                  <div className="absolute inset-0 m-auto w-48 h-14 border-4 border-[#D97757] text-[#D97757] font-grotesk font-black text-2xl flex items-center justify-center tracking-widest rotate-[-12deg] shadow-lg animate-in fade-in zoom-in-75 duration-150">
                    SETTLED
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* THE TWO AGENT SQUARES & THE DYNAMIC CHANNEL LINE               */}
          {/* ============================================================== */}
          <div className="w-full flex items-center justify-between relative px-4 pointer-events-none mt-auto pb-8">
            {/* BUYER AGENT SQUARE (Solid Cream with Blinking Prompt) */}
            <div
              className="flex items-center gap-3 transition-transform duration-300"
              style={{
                transform: `translateX(${agentGapPercent}vw)`,
              }}
            >
              <div className="w-12 h-12 bg-[#FAF9F5] text-[#141413] flex items-center justify-center font-mono font-bold text-lg border border-[#FAF9F5] shadow-lg">
                _
              </div>
              <div className="hidden sm:block font-mono text-[11px] text-[#FAF9F5]">
                <div>BUYER_AGENT</div>
                <div className="text-[10px] text-[#8A8780]">BUDGET_LOCK: ₹4,500</div>
              </div>
            </div>

            {/* INTER-AGENT TRANSMISSION CHANNEL */}
            <div className="flex-1 mx-4 relative flex items-center justify-center">
              <div
                className={`w-full h-[1px] transition-all duration-300 ${
                  isChannelOpen ? 'border-b border-[#D97757]' : 'border-b border-dashed border-[#FAF9F5]/30'
                }`}
              />
              <span
                className={`absolute bg-[#141413] px-2 text-[10px] font-mono tracking-wider transition-colors ${
                  isChannelOpen ? 'text-[#D97757] border border-[#D97757]/40' : 'text-[#8A8780]'
                }`}
              >
                CHANNEL: {isChannelOpen ? 'OPEN' : 'IDLE'}
              </span>
            </div>

            {/* MERCHANT AGENT SQUARE (Solid Terracotta with Blinking Prompt) */}
            <div
              className="flex items-center gap-3 transition-transform duration-300"
              style={{
                transform: `translateX(-${agentGapPercent}vw)`,
              }}
            >
              <div className="hidden sm:block font-mono text-[11px] text-[#D97757] text-right">
                <div>MERCHANT_AGENT</div>
                <div className="text-[10px] text-[#8A8780]">STORE: CodeMaster</div>
              </div>
              <div className="w-12 h-12 bg-[#D97757] text-[#FAF9F5] flex items-center justify-center font-mono font-bold text-lg border border-[#D97757] shadow-lg">
                _
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 6. THE PAYOFF SECTION (High Contrast Pure Cream Canvas)        */}
      {/* ============================================================== */}
      <section className="relative z-30 bg-[#FAF9F5] text-[#141413] py-24 px-6 sm:px-12 border-t-2 border-[#141413]">
        <div className="max-w-6xl mx-auto">
          {/* Section Subtitle */}
          <div className="font-mono text-xs font-semibold text-[#D97757] tracking-widest uppercase mb-4">
            [PROTOCOL_PAYOFF // ZERO_DATA_LEAKS]
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-end mb-16">
            <div>
              <h2 className="font-grotesk text-4xl sm:text-6xl font-bold tracking-tight uppercase leading-none mb-6">
                Commerce built for machines. Built for you.
              </h2>
              <p className="font-sans text-[#57534E] text-sm sm:text-base leading-relaxed max-w-lg">
                No human negotiation fatigue. No private margin leaks. Buyer agents enforce strict price caps while Merchant agents monetize digital courses, ebooks, and tools with deterministic Razorpay settlements.
              </p>
            </div>

            {/* Live Metrics Rolling Counters */}
            <div className="grid grid-cols-3 gap-4 border-t-2 border-[#141413] pt-6 font-mono">
              <div>
                <div className="text-3xl sm:text-4xl font-grotesk font-bold text-[#141413]">
                  1,420
                </div>
                <div className="text-[10px] text-[#8A8780] uppercase mt-1">
                  DEALS / SEC
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-grotesk font-bold text-[#D97757]">
                  180ms
                </div>
                <div className="text-[10px] text-[#8A8780] uppercase mt-1">
                  AVG SETTLEMENT
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-grotesk font-bold text-[#141413]">
                  100%
                </div>
                <div className="text-[10px] text-[#8A8780] uppercase mt-1">
                  DETERMINISTIC
                </div>
              </div>
            </div>
          </div>

          {/* Feature Specs Grid with Blueprint Hairline Borders */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            <div className="border border-[#141413] p-6 bg-white">
              <div className="w-8 h-8 bg-[#141413] text-white flex items-center justify-center font-mono font-bold text-xs mb-4">
                01
              </div>
              <h3 className="font-grotesk text-lg font-bold uppercase mb-2">
                Isolated Context Agents
              </h3>
              <p className="font-sans text-xs text-[#57534E] leading-relaxed">
                Merchant agents only access their own private store drafts and policies. Buyer agents never see supplier margins or unpublished catalogs.
              </p>
            </div>

            <div className="border border-[#141413] p-6 bg-white">
              <div className="w-8 h-8 bg-[#D97757] text-white flex items-center justify-center font-mono font-bold text-xs mb-4">
                02
              </div>
              <h3 className="font-grotesk text-lg font-bold uppercase mb-2">
                Dynamic Discount Rails
              </h3>
              <p className="font-sans text-xs text-[#57534E] leading-relaxed">
                Apply promotional discounts on single products, category groups (e.g. 25% off all "Programming"), or store-wide with automatic real-time deduction.
              </p>
            </div>

            <div className="border border-[#141413] p-6 bg-white">
              <div className="w-8 h-8 bg-[#141413] text-white flex items-center justify-center font-mono font-bold text-xs mb-4">
                03
              </div>
              <h3 className="font-grotesk text-lg font-bold uppercase mb-2">
                Instant Digital Entitlement
              </h3>
              <p className="font-sans text-xs text-[#57534E] leading-relaxed">
                Upon verified Razorpay settlement, virtual access is granted immediately to the buyer's library for full course and ebook reading.
              </p>
            </div>
          </div>

          {/* Interactive CTAs with Character Scramble & Left-to-Right Wipe */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center border-t border-[#141413] pt-8">
            <div className="text-xs font-mono text-[#8A8780]">
              READY TO INITIALIZE YOUR AGENT CHANNEL?
            </div>

            <div className="flex flex-wrap gap-4">
              <ScrambleButton
                label="ENTER THE MARKETPLACE"
                variant="terracotta"
                onClick={onEnterMarketplace}
              />
              <ScrambleButton
                label="LAUNCH MERCHANT STUDIO"
                variant="dark"
                onClick={onOpenStudio}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
