import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import {
  FaMicrophone,
  FaRobot,
  FaArrowLeft,
  FaStop,
  FaPause,
  FaShare,
  FaTrophy,
  FaFire,
  FaStar,
  FaHeart,
} from 'react-icons/fa';
import { useVoiceAgent, VoiceAgentConfig, VoiceAgentStatus, ConversationMessage } from '../../agents';

// ── Keyframe CSS injected once ────────────────────────────────────────────────
const globalStyles = `
  @keyframes cosmicPulse {
    0%, 100% { opacity: 0.18; transform: scale(1); }
    50%       { opacity: 0.38; transform: scale(1.12); }
  }
  @keyframes waveBar {
    0%, 100% { transform: scaleY(0.3); }
    50%       { transform: scaleY(1); }
  }
  @keyframes micGlow {
    0%, 100% { box-shadow: 0 0 0 0 rgba(124,58,237,0.55), 0 8px 32px rgba(124,58,237,0.45); }
    50%       { box-shadow: 0 0 0 18px rgba(124,58,237,0.0), 0 8px 32px rgba(124,58,237,0.45); }
  }
  @keyframes micGlowActive {
    0%, 100% { box-shadow: 0 0 0 0 rgba(14,165,233,0.7); }
    50%       { box-shadow: 0 0 0 16px rgba(14,165,233,0.0); }
  }
  @keyframes floatY {
    0%, 100% { transform: translateY(0px); }
    50%       { transform: translateY(-12px); }
  }
  @keyframes orb1 {
    0%   { transform: translate(0,0) scale(1); }
    33%  { transform: translate(40px,-30px) scale(1.1); }
    66%  { transform: translate(-20px,20px) scale(0.9); }
    100% { transform: translate(0,0) scale(1); }
  }
  @keyframes orb2 {
    0%   { transform: translate(0,0) scale(1); }
    50%  { transform: translate(-50px,30px) scale(1.15); }
    100% { transform: translate(0,0) scale(1); }
  }
  @keyframes progressGlow {
    0%, 100% { box-shadow: 0 0 8px rgba(124,58,237,0.4); }
    50%       { box-shadow: 0 0 20px rgba(16,185,129,0.6); }
  }
`;

// ── Waveform ──────────────────────────────────────────────────────────────────
const Waveform: React.FC<{ active: boolean; color?: string }> = ({
  active,
  color = '#7C3AED',
}) => (
  <div className="flex gap-1 items-center h-9">
    {Array.from({ length: 10 }).map((_, i) => (
      <div
        key={i}
        className="w-1 h-9 rounded-full transition-all duration-300"
        style={{
          background: `linear-gradient(180deg, ${color}, ${color}88)`,
          transformOrigin: 'center',
          animation: active
            ? `waveBar ${0.6 + (i % 5) * 0.12}s ease-in-out ${i * 0.07}s infinite`
            : 'none',
          transform: active ? undefined : 'scaleY(0.25)',
          opacity: active ? 1 : 0.35,
        }}
      />
    ))}
  </div>
);

// ── Status pill ───────────────────────────────────────────────────────────────
interface StatusCfg {
  dotColor: string;
  label: string;
  bg: string;
  border: string;
  pulse: boolean;
  spinner: boolean;
}

const getStatusCfg = (status: VoiceAgentStatus): StatusCfg => {
  switch (status) {
    case 'idle': return { dotColor: '#94a3b8', label: 'Not Connected', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)', pulse: false, spinner: false };
    case 'connecting': return { dotColor: '#F59E0B', label: 'Connecting…', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)', pulse: false, spinner: true };
    case 'connected': return { dotColor: '#10B981', label: 'Connected & Ready', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.4)', pulse: true, spinner: false };
    case 'listening': return { dotColor: '#0EA5E9', label: 'Listening…', bg: 'rgba(14,165,233,0.12)', border: 'rgba(14,165,233,0.4)', pulse: true, spinner: false };
    case 'speaking': return { dotColor: '#7C3AED', label: 'AI Speaking', bg: 'rgba(124,58,237,0.12)', border: 'rgba(124,58,237,0.4)', pulse: true, spinner: false };
    case 'processing': return { dotColor: '#F59E0B', label: 'AI Thinking…', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)', pulse: false, spinner: true };
    case 'error': return { dotColor: '#F43F5E', label: 'Connection Error', bg: 'rgba(244,63,94,0.12)', border: 'rgba(244,63,94,0.4)', pulse: false, spinner: false };
    case 'disconnecting': return { dotColor: '#94a3b8', label: 'Disconnecting…', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)', pulse: false, spinner: true };
    default: return { dotColor: '#94a3b8', label: 'Unknown', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)', pulse: false, spinner: false };
  }
};

const StatusDisplay: React.FC<{ status: VoiceAgentStatus; isConnected: boolean }> = ({ status }) => {
  const cfg = getStatusCfg(status);
  return (
    <div
      className="flex items-center gap-2 px-4 py-2 rounded-full backdrop-blur-md transition-all duration-300"
      style={{ background: cfg.bg, border: `1.5px solid ${cfg.border}` }}
    >
      {cfg.spinner ? (
        <div className="w-3 h-3 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${cfg.dotColor} transparent transparent transparent` }} />
      ) : (
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: cfg.dotColor, animation: cfg.pulse ? 'cosmicPulse 1.4s ease-in-out infinite' : 'none' }}
        />
      )}
      <span className="text-xs font-bold text-gray-700 tracking-wide">{cfg.label}</span>
    </div>
  );
};

// ── Message Bubble ────────────────────────────────────────────────────────────
const MessageBubble: React.FC<{ message: ConversationMessage; index: number }> = ({ message }) => (
  <div className="flex items-start mb-4 animate-in slide-in-from-bottom-4 fade-in duration-500">
    <div className="mr-3 shrink-0" style={{ animation: 'floatY 3.5s ease-in-out infinite' }}>
      <div 
        className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-lg"
        style={{ background: 'linear-gradient(135deg, #7C3AED, #10B981)', boxShadow: '0 0 16px rgba(124,58,237,0.45)' }}
      >
        <FaRobot size={14} />
      </div>
    </div>
    
    <div className="relative max-w-[82%] px-5 py-4 rounded-2xl bg-white shadow-sm border border-[var(--border)]">
      <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl" style={{ background: 'linear-gradient(90deg, #7C3AED, #10B981)' }} />
      <p className="text-[var(--foreground)] leading-relaxed font-medium mt-1">
        {message.content}
      </p>
      <p className="text-xs text-[var(--text-secondary)] mt-2">
        {message.timestamp.toLocaleTimeString()}
      </p>
      
      {/* Tail */}
      <div 
        className="absolute top-[18px] -left-[7px] w-0 h-0"
        style={{
          borderTop: '7px solid transparent',
          borderBottom: '7px solid transparent',
          borderRight: '7px solid var(--border)',
        }}
      />
      <div 
        className="absolute top-[18px] -left-[6px] w-0 h-0"
        style={{
          borderTop: '7px solid transparent',
          borderBottom: '7px solid transparent',
          borderRight: '7px solid white',
        }}
      />
    </div>
  </div>
);

// ── Main Page ─────────────────────────────────────────────────────────────────
interface LocationState {
  config: VoiceAgentConfig;
  listName: string;
}

export const VoiceChat: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const state = location.state as LocationState;
  const config = state?.config;
  const listName = state?.listName;

  const {
    status,
    conversation,
    isConnected,
    error,
    startConversation,
    endConversation,
    interrupt,
    clearError,
    startListening,
  } = useVoiceAgent();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const assistantMessages = useMemo(
    () => conversation.filter((m) => m.type === 'assistant'),
    [conversation]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation]);

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="flex flex-col items-center gap-6">
          <p className="text-xl text-red-500 font-bold">Voice chat configuration missing</p>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 px-6 py-3 rounded-full text-white font-medium"
            style={{ background: 'linear-gradient(135deg, #7C3AED, #10B981)' }}
          >
            <FaArrowLeft /> Go Back
          </button>
        </div>
      </div>
    );
  }

  const handleStartChat = async () => {
    if (isStarting || isConnected || status === 'connecting') return;
    setIsStarting(true);
    if (!hasStartedOnce) setHasStartedOnce(true);
    try {
      await startConversation(config);
    } catch (err) {
      console.error('Failed to start conversation:', err);
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndChat = async () => {
    await endConversation();
    setHasStartedOnce(false);
    navigate(-1);
  };

  const handleInterrupt = () => {
    interrupt();
    toast({ title: 'Interrupted', description: 'AI has been interrupted', status: 'info', duration: 2000 });
  };

  const shareProgress = () => {
    toast({ title: 'Share feature coming soon!', description: 'Share your learning progress with friends', status: 'info', duration: 3000 });
  };

  const isSpeaking = status === 'speaking';
  const isListeningActive = status === 'listening';

  return (
    <>
      <style>{globalStyles}</style>

      <div className="min-h-screen relative overflow-hidden bg-[var(--background)]">
        {/* Background Orbs */}
        <div className="absolute -top-[120px] -left-[100px] w-[500px] h-[500px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)', animation: 'orb1 18s ease-in-out infinite' }} />
        <div className="absolute -bottom-[80px] -right-[80px] w-[420px] h-[420px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%)', animation: 'orb2 22s ease-in-out infinite' }} />
        <div className="absolute top-[45%] left-[60%] w-[280px] h-[280px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.06) 0%, transparent 70%)', animation: 'orb1 14s ease-in-out 4s infinite' }} />

        <div className="absolute top-[8%] left-[4%] w-[160px] h-[160px] opacity-[0.06] pointer-events-none" style={{ animation: 'floatY 5s ease-in-out infinite' }}>
          <img src="/wordpecker-moscot.png" alt="" className="w-full h-full object-contain" />
        </div>
        <div className="absolute bottom-[18%] right-[5%] w-[110px] h-[110px] opacity-[0.05] pointer-events-none" style={{ animation: 'floatY 6s ease-in-out 1.5s infinite' }}>
          <img src="/wordpecker-moscot.png" alt="" className="w-full h-full object-contain" />
        </div>

        <div className="max-w-5xl mx-auto py-4 h-screen relative z-10 flex flex-col gap-5 p-4 md:p-6">
          {/* Header */}
          <div className="w-full flex justify-between items-center bg-white/50 backdrop-blur-md p-4 rounded-3xl border border-[var(--border)]">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => navigate(-1)}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[var(--surface-alt)] transition-colors text-[var(--foreground)]"
              >
                <FaArrowLeft />
              </button>
              <div className="flex flex-col">
                <h1 className="text-xl md:text-2xl font-bold font-serif" style={{ background: 'linear-gradient(90deg, #A78BFA, #10B981)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  Voice Learning
                </h1>
                <p className="text-sm text-[var(--text-secondary)] font-medium">{listName || config.listName}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={shareProgress} className="w-10 h-10 flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors" title="Share progress">
                <FaShare />
              </button>
              <StatusDisplay status={status} isConnected={isConnected} />
            </div>
          </div>

          {/* Main Card */}
          <div className="flex-1 w-full flex flex-col bg-white/80 backdrop-blur-xl border border-[var(--border)] shadow-sm rounded-3xl overflow-hidden relative">
            <div className="h-1 w-full" style={{ background: 'linear-gradient(90deg, #7C3AED, #0EA5E9, #10B981)' }} />

            {/* Messages */}
            <div className="flex-1 w-full overflow-y-auto px-6 py-5">
              {assistantMessages.length === 0 ? (
                <div className="text-center py-16 flex flex-col items-center gap-8">
                  <div className="relative w-40 h-40">
                    <div className="absolute -inset-5 rounded-full" style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.3) 0%, transparent 70%)', animation: 'cosmicPulse 2.5s ease-in-out infinite' }} />
                    <div className="w-full h-full" style={{ animation: 'floatY 4s ease-in-out infinite' }}>
                      <img src="/wordpecker-moscot.png" alt="WordPecker Assistant" className="w-full h-full object-contain" />
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-3 items-center">
                    <h2 className="text-xl md:text-2xl font-bold font-serif" style={{ background: 'linear-gradient(90deg, #A78BFA, #10B981)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                      AI Voice Learning Assistant
                    </h2>
                    <p className="text-[var(--text-secondary)] text-center max-w-sm">
                      {!isConnected ? "Click 'Start Conversation' to begin your voice learning session!" : "I'm ready! Start speaking whenever you're ready."}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 justify-center">
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-orange-200 bg-orange-50/50 text-orange-600">
                      <FaFire size={12} /> <span className="text-xs font-bold text-gray-800">Voice Interactive</span>
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-sky-200 bg-sky-50/50 text-sky-600">
                      <FaStar size={12} /> <span className="text-xs font-bold text-gray-800">AI Powered</span>
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-purple-200 bg-purple-50/50 text-purple-600">
                      <FaTrophy size={12} /> <span className="text-xs font-bold text-gray-800">Progress Tracking</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col">
                  {assistantMessages.map((msg, i) => <MessageBubble key={msg.id} message={msg} index={i} />)}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            <div className="w-full h-px bg-gradient-to-r from-transparent via-purple-300/30 to-transparent" />

            {/* Controls */}
            <div className="w-full px-6 py-5 shrink-0 bg-white">
              <div className="flex flex-col gap-5">
                {error && (
                  <div className="flex justify-between items-center w-full px-5 py-3 rounded-xl bg-red-50 border border-red-200">
                    <span className="text-red-500 text-sm font-semibold">{error}</span>
                    <button onClick={clearError} className="text-xs text-red-400 hover:text-red-600 font-medium">Dismiss</button>
                  </div>
                )}

                <div className="flex flex-col gap-4 w-full items-center">
                  {isConnected && (
                    <div className="flex gap-5 justify-center">
                      <Waveform active={isListeningActive} color="#0EA5E9" />
                      <Waveform active={isSpeaking} color="#7C3AED" />
                    </div>
                  )}

                  {!isConnected ? (
                    <button
                      onClick={handleStartChat}
                      disabled={isStarting || status === 'connecting'}
                      className="flex items-center justify-center gap-2 px-14 py-4 rounded-full text-white font-bold text-lg hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg, #7C3AED, #10B981)', animation: !isStarting ? 'micGlow 2s ease-in-out infinite' : 'none' }}
                    >
                      <FaMicrophone /> {isStarting || status === 'connecting' ? 'Connecting...' : 'Start Conversation'}
                    </button>
                  ) : (
                    <div className="flex items-center justify-center gap-4">
                      <button
                        onClick={startListening}
                        disabled={status !== 'connected'}
                        className="flex items-center gap-2 px-8 py-4 rounded-full text-white font-bold text-lg hover:opacity-90 active:scale-[0.96] transition-all disabled:opacity-50"
                        style={{ background: 'linear-gradient(135deg, #0EA5E9, #0284c7)', boxShadow: '0 8px 24px rgba(14,165,233,0.35)', animation: isListeningActive ? 'micGlowActive 1s ease-in-out infinite' : 'none' }}
                      >
                        <FaMicrophone /> {status === 'listening' ? 'Listening...' : status === 'processing' ? 'Thinking...' : 'Push to Talk'}
                      </button>

                      {isSpeaking && (
                        <button
                          onClick={handleInterrupt}
                          title="Interrupt AI"
                          className="w-14 h-14 rounded-full flex items-center justify-center text-white bg-orange-400 border border-orange-500 hover:bg-orange-500 transition-colors animate-in zoom-in"
                        >
                          <FaPause />
                        </button>
                      )}

                      <button
                        onClick={handleEndChat}
                        disabled={status === 'disconnecting'}
                        className="flex items-center gap-2 px-8 py-4 rounded-full text-red-500 font-bold text-lg bg-red-50 border border-red-200 hover:bg-red-100 active:scale-[0.96] transition-all disabled:opacity-50"
                      >
                        <FaStop /> {status === 'disconnecting' ? 'Ending...' : 'End Chat'}
                      </button>
                    </div>
                  )}
                </div>

                {assistantMessages.length > 0 && (
                  <div className="w-full flex flex-col gap-2 mt-2">
                    <div className="flex justify-between w-full items-center">
                      <span className="text-xs text-[var(--text-secondary)] font-bold tracking-wider uppercase">Conversation Progress</span>
                      <div className="flex items-center gap-1">
                        <FaHeart className="text-red-500 w-3 h-3" />
                        <span className="text-xs text-[var(--text-secondary)]">{assistantMessages.length} AI responses</span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--surface-alt)] overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${Math.min(assistantMessages.length * 15, 100)}%`, background: 'linear-gradient(90deg, #7C3AED, #10B981)' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
