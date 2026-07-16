import React, { useState, useEffect, useRef } from 'react';
import {
  LiveKitRoom,
  VoiceAssistantControlBar,
  useConnectionState,
  useVoiceAssistant,
  useRoomContext,
  BarVisualizer,
} from '@livekit/components-react';
import '@livekit/components-styles';
import { ConnectionState, Room, TrackEvent, Track, RoomEvent, RemoteParticipant, TrackPublication } from 'livekit-client';
import type { AgentState } from '@livekit/components-react';
import { FaRobot, FaTimes } from 'react-icons/fa';
import { VoiceAgentProps } from './types';
import { Modal } from '../../components/ui/Modal';

const globalStyles = `
  @keyframes gentlePulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(14, 165, 233, 0.15); }
    50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(124, 58, 237, 0.25); }
  }
  @keyframes activeShake {
    0% { transform: scale(1.1) translate(0, 0); box-shadow: 0 0 60px rgba(124, 58, 237, 0.3); }
    25% { transform: scale(1.12) translate(1px, 2px); box-shadow: 0 0 80px rgba(14, 165, 233, 0.4); }
    50% { transform: scale(1.08) translate(-1px, -1px); box-shadow: 0 0 50px rgba(124, 58, 237, 0.3); }
    75% { transform: scale(1.11) translate(-2px, 1px); box-shadow: 0 0 90px rgba(14, 165, 233, 0.45); }
    100% { transform: scale(1.1) translate(0, 0); box-shadow: 0 0 60px rgba(124, 58, 237, 0.3); }
  }
  @keyframes thinkingPulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 30px rgba(245, 158, 11, 0.2); }
    50% { transform: scale(1.02); box-shadow: 0 0 50px rgba(245, 158, 11, 0.4); }
  }
`;

const AgentAudioRenderer: React.FC = () => {
  const room = useRoomContext();
  const audioRef = useRef<HTMLAudioElement>(null);
  const attachedTrackRef = useRef<string | null>(null);

  useEffect(() => {
    if (!room) return;

    const handleTrackSubscribed = (track: Track, _pub: unknown, _participant: unknown) => {
      if (track.kind !== Track.Kind.Audio) return;
      // Avoid re-attaching the same track on duplicate events.
      const sid = track.sid ?? null;
      if (attachedTrackRef.current === sid) return;

      console.log('[AgentAudio] Audio track subscribed:', track.sid, track.source);
      const el = audioRef.current;
      if (!el) return;

      const mediaStream = new MediaStream();
      const mediaTrack = track.mediaStreamTrack;
      if (!mediaTrack) return;

      mediaStream.addTrack(mediaTrack);
      el.srcObject = mediaStream;
      el.play().catch((e) => {
        console.warn('[AgentAudio] Autoplay blocked, will retry on interaction:', e);
      });
      attachedTrackRef.current = sid;
      console.log('[AgentAudio] ✅ Audio playing from track:', sid);
    };

    const handleTrackUnsubscribed = (track: Track) => {
      if (track.kind === Track.Kind.Audio && audioRef.current) {
        console.log('[AgentAudio] Audio track unsubscribed:', track.sid);
        audioRef.current.srcObject = null;
        attachedTrackRef.current = null;
      }
    };

    const handleDisconnect = () => {
      if (audioRef.current) {
        audioRef.current.srcObject = null;
        attachedTrackRef.current = null;
      }
    };

    // Also attach any already-subscribed tracks (agent might join before this effect)
    room.remoteParticipants.forEach((participant) => {
      participant.trackPublications.forEach((pub: TrackPublication) => {
        if (pub.track && pub.track.kind === Track.Kind.Audio) {
          console.log('[AgentAudio] Found existing audio track:', pub.track.sid);
          handleTrackSubscribed(pub.track, pub, participant);
        }
      });
    });

    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed as any);
    room.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed as any);
    room.on(RoomEvent.Disconnected, handleDisconnect);

    return () => {
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed as any);
      room.off(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed as any);
      room.off(RoomEvent.Disconnected, handleDisconnect);
      if (audioRef.current) {
        audioRef.current.srcObject = null;
      }
    };
  }, [room]);

  // Hidden audio element — this is the fallback speaker
  return <audio ref={audioRef} autoPlay playsInline style={{ display: 'none' }} />;
};

const AgentUI: React.FC<{ listName: string, onClose: () => void }> = ({ listName, onClose }) => {
  const connectionState = useConnectionState();

  let agentState: AgentState | undefined = 'initializing' as AgentState;
  let audioTrack: any = undefined;

  try {
    const va = useVoiceAssistant();
    agentState = va.state || ('initializing' as AgentState);
    audioTrack = va.audioTrack;
  } catch (e) {
    console.warn('[AgentUI] useVoiceAssistant not available (non-fatal):', e);
    agentState = 'connected' as AgentState;
  }

  const getStatusDisplay = () => {
    if (connectionState === ConnectionState.Connecting) return 'Connecting to room...';
    if (connectionState === ConnectionState.Disconnected) return 'Disconnected';
    switch (agentState) {
      case 'initializing': return 'Agent is waking up...';
      case 'listening': return 'Listening...';
      case 'thinking': return 'Thinking...';
      case 'speaking': return 'Speaking...';
      default: return "I'm ready! Tap the microphone to start.";
    }
  };

  const isSpeaking = agentState === 'speaking';
  const isListeningActive = agentState === 'listening';
  const isThinking = agentState === 'thinking';
  
  let animationName = 'gentlePulse 4s ease-in-out infinite';
  if (isSpeaking || isListeningActive) {
      animationName = 'activeShake 1s ease-in-out infinite';
  } else if (isThinking) {
      animationName = 'thinkingPulse 2s ease-in-out infinite';
  }

  let orbBackground = 'linear-gradient(135deg, #0EA5E9, #7C3AED)';
  if (isThinking) {
      orbBackground = 'linear-gradient(135deg, #F59E0B, #F97316)';
  } else if (connectionState === ConnectionState.Connecting || agentState === 'initializing') {
      orbBackground = 'linear-gradient(135deg, #94A3B8, #CBD5E1)';
  }

  return (
    <>
      <style>{globalStyles}</style>
      <div className="flex-1 flex flex-col items-center justify-center bg-[#FAFAFA] overflow-hidden relative w-full h-full">
        {/* Background Gradients (Light theme) */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ background: 'radial-gradient(circle at top right, rgba(14, 165, 233, 0.05), transparent 50%), radial-gradient(circle at bottom left, rgba(124, 58, 237, 0.05), transparent 50%)' }} />

        {/* Central Orb Area */}
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-4xl z-10 p-8">
            <div className="relative mb-16">
              {/* Outer Glow */}
              <div 
                className="absolute inset-0 rounded-full blur-3xl opacity-60"
                style={{
                  background: orbBackground,
                  animation: animationName,
                }}
              />
              {/* Inner Orb */}
              <div 
                  className="relative w-40 h-40 md:w-56 md:h-56 rounded-full flex items-center justify-center transition-all duration-500 overflow-hidden"
                  style={{
                      background: orbBackground,
                      animation: animationName,
                      boxShadow: 'inset -15px -15px 40px rgba(0,0,0,0.15), inset 15px 15px 40px rgba(255,255,255,0.5), 0 20px 40px rgba(0,0,0,0.05)'
                  }}
              >
                {/* 3D Glass Effect Overlay */}
                <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.6) 0%, transparent 60%)' }} />
              </div>
            </div>

            <h2 className="text-xl md:text-2xl font-medium text-gray-800 text-center max-w-lg transition-all duration-300 leading-relaxed min-h-[60px]">
                {getStatusDisplay()}
            </h2>
            <p className="text-sm text-gray-500 font-medium mt-2">Topic: {listName}</p>
        </div>

        {/* Bottom Controls Pill */}
        <div className="mb-8 z-10 flex items-center gap-6 bg-white px-8 py-3 rounded-[40px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">
            <button 
                onClick={onClose}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-gray-50 hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                title="Close"
            >
                <FaTimes size={18} />
            </button>
            
            <div className="relative">
              <VoiceAssistantControlBar controls={{ leave: false, microphone: true }} />
            </div>
        </div>
      </div>
    </>
  );
};

// ── Main exported component ─────────────────────────────────────────────
export const VoiceAgent: React.FC<VoiceAgentProps> = ({ config, isOpen, onClose }) => {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Resolve the LiveKit server URL from env. No hardcoded fallback — if it
  // isn't configured we surface a clear error instead of connecting to a
  // stranger's LiveKit project.
  const livekitUrl = import.meta.env.VITE_LIVEKIT_URL as string | undefined;

  useEffect(() => {
    if (isOpen) {
      setToken(null);
      setError(null);
      fetch(`/api/voice/token?listId=${config.listId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'user-id': localStorage.getItem('wordpecker-user-id') || 'anonymous'
        }
      })
        .then(res => res.json())
        .then(data => {
          if (data.token) {
            setToken(data.token);
          } else {
            setError(data.error || 'Received empty token from server.');
          }
        })
        .catch(err => {
          console.error('Failed to get token:', err);
          setError('Failed to connect to voice server. Please try again.');
        });
    } else {
      setToken(null);
    }
  }, [isOpen, config.listId]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <div className="flex flex-col h-[70vh] max-h-[700px] overflow-hidden bg-white">
        {/* Body */}
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gray-50">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <FaTimes className="text-red-500" size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Connection Failed</h3>
            <p className="text-gray-500 max-w-sm">{error}</p>
          </div>
        ) : !token ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gray-500 font-medium">Securing room connection...</p>
          </div>
        ) : !livekitUrl ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gray-50">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <FaTimes className="text-red-500" size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Not configured</h3>
            <p className="text-gray-500 max-w-sm">
              VITE_LIVEKIT_URL is not set. Ask your administrator to configure the voice server URL.
            </p>
          </div>
        ) : (
          <LiveKitRoom
            serverUrl={livekitUrl}
            token={token}
            connect={true}
            audio={true}
            video={false}
            className="flex-1 flex flex-col h-full w-full"
            onDisconnected={() => {
              console.log('Disconnected from room');
            }}
          >
            <AgentUI listName={config.listName} onClose={onClose} />
            <AgentAudioRenderer />
          </LiveKitRoom>
        )}
      </div>
    </Modal>
  );
};

export default VoiceAgent;