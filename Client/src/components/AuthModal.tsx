import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { X, Send, Bot, User as UserIcon, Sparkles } from 'lucide-react';

interface DialogueMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
  options?: { label: string; value: string }[];
  hintCode?: string;
}

type AuthStep =
  | 'EMAIL'
  | 'LOGIN_PASSWORD'
  | 'SIGNUP_PASSWORD'
  | 'SIGNUP_OTP'
  | 'SIGNUP_ROLE'
  | 'SIGNUP_NAME'
  | 'SIGNUP_DETAILS';

export const AuthModal: React.FC = () => {
  const { isAuthModalOpen, closeAuthModal, setSession } = useAuth();

  const [step, setStep] = useState<AuthStep>('EMAIL');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [role, setRole] = useState<'BUYER' | 'MERCHANT'>('BUYER');
  const [name, setName] = useState('');

  const [messages, setMessages] = useState<DialogueMessage[]>([
    {
      id: 'msg-init',
      sender: 'agent',
      text: "Greetings. I am the Claude Code Identity Agent for Agentic Rail. Please enter your email address to begin.",
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isAuthModalOpen) {
      setStep('EMAIL');
      setInput('');
      setEmail('');
      setPassword('');
      setOtpCode('');
      setRole('BUYER');
      setName('');
      setMessages([
        {
          id: 'msg-init',
          sender: 'agent',
          text: "Greetings. I am the Claude Code Identity Agent for Agentic Rail. Please enter your email address to authenticate or create a new workspace.",
        },
      ]);
    }
  }, [isAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const pushMessage = (msg: Omit<DialogueMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: Math.random().toString(36).substring(7) }]);
  };

  const handleSendMessage = async (customValue?: string) => {
    const value = (customValue ?? input).trim();
    if (!value && step !== 'SIGNUP_DETAILS') return;

    const isPasswordField = step === 'LOGIN_PASSWORD' || step === 'SIGNUP_PASSWORD';
    pushMessage({
      sender: 'user',
      text: isPasswordField ? '••••••••••••' : value,
    });
    setInput('');
    setLoading(true);

    try {
      if (step === 'EMAIL') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          pushMessage({
            sender: 'agent',
            text: "That does not appear to be a valid email format. Please enter a valid address (e.g. alex@domain.com).",
          });
          setLoading(false);
          return;
        }

        const trimmedEmail = value.toLowerCase();
        setEmail(trimmedEmail);

        const res = await api.checkEmail(trimmedEmail);

        if (res.exists) {
          setStep('LOGIN_PASSWORD');
          pushMessage({
            sender: 'agent',
            text: `Welcome back${res.user?.name ? `, ${res.user.name}` : ''}! An account exists for ${trimmedEmail}. Please enter your password to authenticate.`,
          });
        } else {
          setStep('SIGNUP_PASSWORD');
          pushMessage({
            sender: 'agent',
            text: `I did not find an existing account for ${trimmedEmail}. Let's register your workspace. First, choose a secure password (at least 6 characters).`,
          });
        }
      } else if (step === 'LOGIN_PASSWORD') {
        try {
          const res = await api.login({ email, password: value });
          pushMessage({
            sender: 'agent',
            text: "Cryptographic hash verified! Access granted. Opening your workspace...",
          });
          setTimeout(() => {
            setSession(res.user, res.token);
          }, 800);
        } catch (err: any) {
          pushMessage({
            sender: 'agent',
            text: `Authentication failed: ${err.message || 'Incorrect password'}. Please re-enter your password.`,
          });
        }
      } else if (step === 'SIGNUP_PASSWORD') {
        if (value.length < 6) {
          pushMessage({
            sender: 'agent',
            text: "Password must be at least 6 characters long for security. Please provide a stronger password.",
          });
          setLoading(false);
          return;
        }

        setPassword(value);
        const otpRes = await api.sendOtp(email);
        setStep('SIGNUP_OTP');

        pushMessage({
          sender: 'agent',
          text: `Password secured for bcrypt hashing. A 6-digit verification code has been dispatched to ${email}. Please enter the code below.`,
          hintCode: otpRes.devCode,
        });
      } else if (step === 'SIGNUP_OTP') {
        try {
          await api.verifyOtp(email, value);
          setOtpCode(value);
          setStep('SIGNUP_NAME');

          pushMessage({
            sender: 'agent',
            text: "Identity confirmed! What is your full name or creator handle?",
          });
        } catch (err: any) {
          pushMessage({
            sender: 'agent',
            text: `Verification failed: ${err.message || 'Invalid code'}. Please re-check the 6-digit code.`,
          });
        }
      } else if (step === 'SIGNUP_NAME') {
        setName(value);
        setStep('SIGNUP_ROLE');

        pushMessage({
          sender: 'agent',
          text: `Pleased to meet you, ${value}. Are you onboarding as a BUYER (to discover & purchase virtual goods) or a CREATOR (to author & publish courses/eBooks)?`,
          options: [
            { label: 'BUYER [Discover & Learn]', value: 'BUYER' },
            { label: 'CREATOR [Author & Publish]', value: 'MERCHANT' },
          ],
        });
      } else if (step === 'SIGNUP_ROLE') {
        const chosenRole = value.toUpperCase().includes('CREATOR') || value.toUpperCase().includes('MERCHANT') ? 'MERCHANT' : 'BUYER';
        setRole(chosenRole);
        setStep('SIGNUP_DETAILS');

        if (chosenRole === 'MERCHANT') {
          pushMessage({
            sender: 'agent',
            text: "Excellent. What is the name of your Creator Studio or Publishing Brand?",
          });
        } else {
          pushMessage({
            sender: 'agent',
            text: "Configuring Buyer Profile. Would you like to set a maximum budget constraint in INR (e.g. ₹1000)? Type an amount, or enter '0' to skip.",
          });
        }
      } else if (step === 'SIGNUP_DETAILS') {
        let storeName: string | undefined;
        let budgetMax: number | undefined;

        if (role === 'MERCHANT') {
          storeName = value || `${name} Academy`;
        } else {
          const parsed = parseFloat(value);
          if (!isNaN(parsed) && parsed > 0) {
            budgetMax = parsed;
          }
        }

        const res = await api.signup({
          email,
          password,
          code: otpCode,
          role,
          name,
          storeName,
          budgetMax,
        });

        pushMessage({
          sender: 'agent',
          text: `Workspace initialized for ${role} profile! Cryptographic JWT minted. Entering Agentic Rail...`,
        });

        setTimeout(() => {
          setSession(res.user, res.token);
        }, 900);
      }
    } catch (err: any) {
      pushMessage({
        sender: 'agent',
        text: `Error processing request: ${err.message}. Please try again.`,
      });
    } finally {
      setLoading(false);
    }
  };

  const isPasswordInput = step === 'LOGIN_PASSWORD' || step === 'SIGNUP_PASSWORD';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1D]/60 backdrop-blur-sm p-4">
      <div className="auth-modal-card relative w-full max-w-lg bg-[#FAF8F5] border border-[#1F1E1D] dark:border-[#2D2C29] flex flex-col h-[580px] shadow-2xl">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E5E0D8] bg-[#F3EFE7] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 bg-[#DA7756]" />
            <div>
              <span className="text-xs font-semibold text-[#1F1E1D] tracking-tight">
                IDENTITY AGENT
              </span>
              <span className="ml-2 text-[10px] font-mono text-[#DA7756] font-medium uppercase">
                {step.replace('_', ' ')}
              </span>
            </div>
          </div>
          <button
            onClick={closeAuthModal}
            className="text-[#78716C] hover:text-[#1F1E1D] p-1 hover:bg-[#EAE4D8] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dialogue Scroll Window */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF8F5]">
          {messages.map((m) => {
            const isAgent = m.sender === 'agent';
            return (
              <div
                key={m.id}
                className={`flex gap-3 max-w-[85%] ${isAgent ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
              >
                <div
                  className={`w-7 h-7 flex-shrink-0 flex items-center justify-center border font-mono text-xs ${
                    isAgent
                      ? 'bg-white text-[#DA7756] border-[#E5E0D8]'
                      : 'bg-[#1F1E1D] text-white border-[#1F1E1D]'
                  }`}
                >
                  {isAgent ? <Bot className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
                </div>

                <div
                  className={`p-3.5 text-xs font-sans leading-relaxed border ${
                    isAgent
                      ? 'bg-white border-[#E5E0D8] text-[#1F1E1D]'
                      : 'bg-[#FDF2EE] border-[#F3C4B3] text-[#DA7756] font-mono font-medium'
                  }`}
                >
                  <div>{m.text}</div>

                  {m.hintCode && (
                    <div className="mt-2.5 pt-2 border-t border-[#E5E0D8] flex items-center justify-between">
                      <span className="text-[10px] font-mono text-[#78716C]">
                        Dispatched Code: <strong className="text-[#DA7756] font-mono">{m.hintCode}</strong>
                      </span>
                      <button
                        onClick={() => handleSendMessage(m.hintCode)}
                        className="text-[10px] font-mono text-white bg-[#DA7756] px-2 py-0.5 font-medium hover:bg-[#C86543] transition border border-[#1F1E1D]"
                      >
                        Auto-Fill
                      </button>
                    </div>
                  )}

                  {m.options && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.options.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => handleSendMessage(opt.value)}
                          className="text-[11px] font-mono font-medium px-3 py-1.5 border border-[#1F1E1D] bg-white text-[#1F1E1D] hover:bg-[#DA7756] hover:text-white transition flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3 h-3 text-[#DA7756]" />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-2.5 mr-auto items-center text-xs font-mono text-[#78716C] bg-white border border-[#E5E0D8] px-3.5 py-2">
              <Sparkles className="w-3.5 h-3.5 text-[#DA7756] animate-spin" />
              <span>Identity Agent processing...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input & Dispatcher */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-3 border-t border-[#E5E0D8] bg-[#F3EFE7] flex gap-2"
        >
          <input
            type={isPasswordInput ? 'password' : 'text'}
            autoFocus
            disabled={loading}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isPasswordInput
                ? 'Enter your password...'
                : step === 'SIGNUP_OTP'
                ? 'Enter 6-digit verification code...'
                : 'Type your message or answer...'
            }
            className="flex-1 bg-white border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none px-3.5 py-2.5 text-xs text-[#1F1E1D] font-sans placeholder-[#A8A29E]"
          />

          <button
            type="submit"
            disabled={loading || (!input.trim() && step !== 'SIGNUP_DETAILS')}
            className="bg-[#DA7756] hover:bg-[#C86543] disabled:bg-[#D6D0C4] text-white font-mono font-medium text-xs px-4 py-2.5 transition flex items-center gap-1.5 border border-[#1F1E1D]"
          >
            <Send className="w-3.5 h-3.5" />
            SEND
          </button>
        </form>
      </div>
    </div>
  );
};
