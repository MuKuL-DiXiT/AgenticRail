import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Search, Zap, MessageSquareQuote } from 'lucide-react';
import { MarkdownNotice } from './MarkdownNotice';
import { NegotiationModal } from './NegotiationModal';

declare const Razorpay: any;

export const MarketplaceView: React.FC<{ onNavigateToLibrary: () => void }> = ({ onNavigateToLibrary }) => {
  const { user, openAuthModal } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [negotiatingProduct, setNegotiatingProduct] = useState<Product | null>(null);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await api.getMarketplaceProducts({
        type: selectedType === 'ALL' ? undefined : selectedType,
        query: searchQuery || undefined,
      });
      setProducts(data.products);
    } catch (err: any) {
      console.error('Failed to load marketplace:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [selectedType]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
  };

  const handleBuyNow = async (product: Product, agreementToken?: string) => {
    if (!user) {
      openAuthModal();
      return;
    }

    if (user.role === 'MERCHANT') {
      setNotification({
        type: 'error',
        message: 'You are signed in with a Creator profile. Please switch to a Buyer profile to purchase goods.',
      });
      return;
    }

    try {
      setPurchasingId(product.id);
      setNotification(null);

      const validation = await api.checkout(product.id, agreementToken);

      if (!validation.canProceed) {
        setNotification({
          type: 'error',
          message: validation.message,
        });
        return;
      }

      const isRealRazorpayOrder =
        typeof Razorpay !== 'undefined' &&
        Boolean(validation.razorpayOrderId?.startsWith('order_')) &&
        !validation.razorpayOrderId?.startsWith('order_mock_');

      if (isRealRazorpayOrder) {
        const options = {
          key: validation.razorpayKeyId || 'rzp_test_T8ITklQXoUXKt5',
          amount: Math.round(validation.amount * 100),
          currency: 'INR',
          name: 'BotBot Virtual Commerce',
          description: `Virtual Purchase: ${product.title}`,
          order_id: validation.razorpayOrderId,
          handler: async (response: any) => {
            const res = await api.verifyPayment({
              orderId: validation.orderId!,
              razorpayPaymentId: response.razorpay_payment_id || 'mock_pay_' + Date.now(),
              razorpaySignature: response.razorpay_signature,
            });
            setNotification({ type: 'success', message: res.message });
            fetchProducts();
            setTimeout(() => onNavigateToLibrary(), 1500);
          },
          prefill: {
            name: user.name || '',
            email: user.email,
          },
          theme: { color: '#DA7756' },
          modal: {
            ondismiss: async () => {
              try {
                await api.cancelPayment({
                  orderId: validation.orderId!,
                  reason: 'Payment modal dismissed by buyer',
                });
              } catch (e) {
                console.warn('Dismiss rollback error:', e);
              }
            },
          },
        };

        const rzp = new Razorpay(options);
        rzp.on('payment.failed', async (response: any) => {
          try {
            await api.cancelPayment({
              orderId: validation.orderId!,
              reason: response.error?.description || 'Payment failed or declined',
            });
          } catch (e) {
            console.warn('Payment failed rollback error:', e);
          }
          setNotification({
            type: 'error',
            message: `Payment failed: ${response.error?.description || 'Declined'}. Transaction rolled back and subscription access cancelled.`,
          });
        });
        rzp.open();
      } else {
        const res = await api.verifyPayment({
          orderId: validation.orderId!,
          razorpayPaymentId: 'mock_pay_' + Date.now(),
        });
        setNotification({ type: 'success', message: res.message });
        fetchProducts();
        setTimeout(() => onNavigateToLibrary(), 1500);
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Checkout failed' });
    } finally {
      setPurchasingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Clean Light Hero Banner with Blueprint Grid */}
      <div className="relative border border-[#E5E0D8] bg-[#F3EFE7] p-8 sm:p-10 overflow-hidden blueprint-card bg-grid-fine">
        <div className="absolute top-0 right-0 bg-[#1F1E1D] text-white font-mono text-[10px] font-medium px-3 py-1 uppercase tracking-wider flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-[#DA7756] animate-pulse" />
          <span>CREATOR NETWORK // AGENTIC FLOOR</span>
        </div>

        <div className="max-w-2xl relative z-10">
          <div className="text-xs font-mono font-medium text-[#DA7756] tracking-wider uppercase mb-2 flex items-center gap-2">
            <span>CURATED DIGITAL ASSETS</span>
            <span className="text-[#A8A29E]">//</span>
            <span className="text-[#78716C] text-[10px]">12ms LATENCY</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-semibold text-[#1F1E1D] tracking-tight mb-3 font-sans">
            AI-Engineered Courses, Books & Tools
          </h1>
          <p className="text-[#57534E] font-sans text-xs sm:text-sm leading-relaxed mb-6 font-normal">
            Virtual products authored with autonomous agents. Prices are governed by confidential creator caps and negotiated live between Buyer and Creator AI agents using the Handshake Protocol.
          </p>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="flex gap-2 max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A8A29E] absolute left-3 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses, guides, tools..."
                className="w-full bg-white border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none pl-9 pr-3 py-2.5 text-xs text-[#1F1E1D] font-sans placeholder-[#A8A29E]"
              />
            </div>
            <button
              type="submit"
              className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono font-medium text-xs uppercase px-5 py-2.5 border border-[#1F1E1D] transition"
            >
              FILTER
            </button>
          </form>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <MarkdownNotice
          content={notification.message}
          type={notification.type}
          onDismiss={() => setNotification(null)}
        />
      )}

      {/* Type Filter Buttons */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E0D8] pb-4">
        {['ALL', 'COURSE', 'EBOOK', 'TOOL'].map((type) => (
          <button
            key={type}
            onClick={() => setSelectedType(type)}
            className={`px-4 py-2 font-mono text-xs font-medium uppercase transition border ${
              selectedType === type
                ? 'bg-[#1F1E1D] text-white border-[#1F1E1D]'
                : 'bg-white text-[#78716C] border-[#E5E0D8] hover:border-[#1F1E1D] hover:text-[#1F1E1D]'
            }`}
          >
            {type === 'ALL' ? 'ALL GOODS' : `${type}S`}
          </button>
        ))}
      </div>

      {/* Products Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border border-[#E5E0D8] bg-white p-6 animate-pulse h-64" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="border border-[#E5E0D8] bg-white p-12 text-center">
          <div className="text-base text-[#78716C] font-semibold mb-2">NO MATCHES FOUND</div>
          <p className="font-sans text-xs text-[#78716C]">
            No published products found matching this filter. Switch to the AI Copilot to generate or browse more!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const isNegotiable = product.isNegotiable !== false;
            return (
              <div
                key={product.id}
                className="blueprint-card group border border-[#E5E0D8] hover:border-[#DA7756] bg-white p-6 flex flex-col justify-between transition duration-150 relative shadow-subtle hover:shadow-md"
              >
                {/* Blueprint technical crosshair accent in corner */}
                <div className="absolute top-2 right-2 w-3.5 h-3.5 border border-[#DA7756]/20 pointer-events-none group-hover:border-[#DA7756]/60 transition" />
                <div className="absolute top-3.5 right-3.5 w-1 h-1 bg-[#DA7756]/30 pointer-events-none" />

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-mono font-medium px-2 py-0.5 border border-[#E5E0D8] bg-[#F7F5F0] text-[#DA7756] uppercase tracking-wider">
                      [{product.type}]
                    </span>

                    {isNegotiable ? (
                      <span className="font-mono text-[10px] font-medium px-2 py-0.5 bg-[#FDF2EE] border border-[#F3C4B3] text-[#DA7756] flex items-center gap-1">
                        <MessageSquareQuote className="w-3 h-3 text-[#DA7756]" />
                        <span>AGENT NEGOTIABLE</span>
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] font-medium px-2 py-0.5 bg-[#FAF8F5] border border-[#E5E0D8] text-[#78716C]">
                        FIXED PRICE
                      </span>
                    )}
                  </div>

                  <h3 className="font-sans text-base font-semibold text-[#1F1E1D] mb-2 group-hover:text-[#DA7756] transition line-clamp-1">
                    {product.title}
                  </h3>

                  <p className="font-sans text-xs text-[#57534E] mb-4 line-clamp-3 leading-relaxed font-normal">
                    {product.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E5E0D8]">
                  <div className="flex items-center justify-between mb-3 text-[11px] font-mono text-[#78716C]">
                    <span>Creator: {product.merchant?.storeName || 'Verified Creator'}</span>
                    <span>Category: {product.category}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono text-[#8A8780] uppercase">
                        Asking Base
                      </div>
                      <div className="font-sans text-lg font-semibold text-[#1F1E1D]">
                        ₹{product.originalPrice}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isNegotiable && (
                        <button
                          onClick={() => setNegotiatingProduct(product)}
                          className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono font-medium text-[11px] uppercase px-3 py-2 border border-[#1F1E1D] transition flex items-center gap-1"
                        >
                          <MessageSquareQuote className="w-3.5 h-3.5 text-[#DA7756]" />
                          <span>Negotiate</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleBuyNow(product)}
                        disabled={purchasingId === product.id}
                        className="bg-[#DA7756] hover:bg-[#C86543] disabled:bg-[#D6D0C4] text-white font-mono font-medium text-[11px] uppercase px-3 py-2 border border-[#DA7756] transition flex items-center gap-1"
                      >
                        <Zap className="w-3 h-3 fill-white" />
                        <span>{purchasingId === product.id ? 'Checking...' : 'Buy Asking'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bilateral AI Negotiation Modal */}
      {negotiatingProduct && (
        <NegotiationModal
          product={negotiatingProduct}
          onClose={() => setNegotiatingProduct(null)}
          onProceedToCheckout={(_productId, token) => {
            setNegotiatingProduct(null);
            handleBuyNow(negotiatingProduct, token);
          }}
        />
      )}
    </div>
  );
};
