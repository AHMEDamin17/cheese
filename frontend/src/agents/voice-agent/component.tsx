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

// ── Agent UI (inside LiveKitRoom) ──────────────────────────────────────
const AgentUI: React.FC<{ listName: string }> = ({ listName }) => {
  const connectionState = useConnectionState();

  // FIXED: wrap useVoiceAssistant in try/catch boundary
  // If the agent protocol isn't fully compatible, this hook can throw
  // and crash the entire component — killing all audio.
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
      case 'thinking': return 'Agent is thinking...';
      case 'speaking': return 'Agent is speaking';
      default: return 'Connected';
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50">
      <div className="flex flex-col items-center justify-center max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
        <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-6 transition-all duration-500 shadow-md
          ${agentState === 'speaking' ? 'bg-purple-100 ring-4 ring-purple-50' :
            agentState === 'listening' ? 'bg-blue-100 ring-4 ring-blue-50' :
              agentState === 'thinking' ? 'bg-orange-100 animate-pulse' :
                'bg-green-100'}`}
        >
          <FaRobot size={40} className={
            agentState === 'speaking' ? 'text-purple-600' :
              agentState === 'listening' ? 'text-blue-600' :
                agentState === 'thinking' ? 'text-orange-600' :
                  'text-green-600'
          } />
        </div>
        <h3 className="text-xl font-bold text-gray-800 mb-2">LiveKit Voice Tutor</h3>
        <p className="text-gray-500 font-medium mb-8 text-center">Topic: {listName}</p>
        <div className="flex items-center gap-2 mb-8 bg-gray-50 px-4 py-2 rounded-full border border-gray-200">
          <div className={`w-2.5 h-2.5 rounded-full ${connectionState === ConnectionState.Connected ? 'bg-green-500' :
              connectionState === ConnectionState.Connecting ? 'bg-yellow-500 animate-pulse' :
                'bg-red-500'
            }`} />
          <span className="text-sm font-semibold text-gray-700 tracking-wide uppercase">
            {getStatusDisplay()}
          </span>
        </div>
        {audioTrack && (
          <div className="h-16 w-full flex items-center justify-center opacity-80 mb-6">
            <BarVisualizer state={agentState} barCount={7} trackRef={audioTrack} />
          </div>
        )}
        <div className="w-full flex justify-center">
          <VoiceAssistantControlBar controls={{ leave: false, microphone: true }} />
        </div>
      </div>
    </div>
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
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white shadow-sm z-10">
          <div>
            <h2 className="font-serif text-[20px] font-bold text-gray-900 tracking-tight">Gemini Voice Assistant</h2>
            <p className="text-[13px] text-gray-500 font-medium mt-0.5">LiveKit Realtime Architecture</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <FaTimes />
          </button>
        </div>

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
            <AgentUI listName={config.listName} />
            <AgentAudioRenderer />
          </LiveKitRoom>
        )}
      </div>
    </Modal>
  );
};

export default VoiceAgent;