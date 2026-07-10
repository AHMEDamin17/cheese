import React, { useState, useRef, useEffect } from 'react';
import { 
  FaMicrophone, 
  FaMicrophoneSlash, 
  FaPlay, 
  FaStop, 
  FaPaperPlane,
  FaRobot,
  FaUser,
  FaVolumeUp,
  FaInfoCircle
} from 'react-icons/fa';
import { useVoiceAgent } from './hooks';
import { VoiceAgentStatus, ConversationMessage, VoiceAgentProps } from './types';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

const StatusIndicator: React.FC<{ status: VoiceAgentStatus }> = ({ status }) => {
  const getStatusConfig = (status: VoiceAgentStatus) => {
    switch (status) {
      case 'idle':
        return { bg: 'bg-gray-100 text-gray-700', text: 'Ready to start', icon: <FaMicrophone /> };
      case 'connecting':
        return { bg: 'bg-yellow-100 text-yellow-700', text: 'Connecting...', icon: <div className="w-3 h-3 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin" /> };
      case 'connected':
        return { bg: 'bg-green-100 text-green-700', text: 'Connected', icon: <FaVolumeUp /> };
      case 'listening':
        return { bg: 'bg-blue-100 text-blue-700', text: 'Listening...', icon: <FaMicrophone /> };
      case 'speaking':
        return { bg: 'bg-purple-100 text-purple-700', text: 'Speaking', icon: <FaVolumeUp /> };
      case 'processing':
        return { bg: 'bg-orange-100 text-orange-700', text: 'Processing...', icon: <div className="w-3 h-3 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" /> };
      case 'error':
        return { bg: 'bg-red-100 text-red-700', text: 'Error', icon: <FaMicrophoneSlash /> };
      case 'disconnecting':
        return { bg: 'bg-gray-100 text-gray-700', text: 'Disconnecting...', icon: <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" /> };
      default:
        return { bg: 'bg-gray-100 text-gray-700', text: 'Unknown', icon: <FaMicrophone /> };
    }
  };

  const config = getStatusConfig(status);

  return (
    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${config.bg}`}>
      {config.icon}
      <span>{config.text}</span>
    </div>
  );
};

const MessageBubble: React.FC<{ message: ConversationMessage }> = ({ message }) => {
  const isUser = message.type === 'user';
  
  return (
    <div className={`flex items-start gap-3 w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center shadow-sm">
          <FaRobot size={14} />
        </div>
      )}
      
      <div className={`max-w-[75%] px-4 py-3 rounded-2xl ${isUser ? 'bg-blue-500 text-white rounded-tr-sm' : 'bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--foreground)] rounded-tl-sm shadow-sm'}`}>
        <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
          {message.content}
        </p>
        <div className={`text-[11px] mt-1.5 ${isUser ? 'text-blue-100' : 'text-[var(--text-muted)]'}`}>
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-sm">
          <FaUser size={14} />
        </div>
      )}
    </div>
  );
};

export const VoiceAgent: React.FC<VoiceAgentProps> = ({ config, isOpen, onClose }) => {
  const {
    status,
    conversation,
    isConnected,
    error,
    startConversation,
    endConversation,
    sendMessage,
    interrupt,
    clearError,
    clearConversation,
  } = useVoiceAgent();

  const [textInput, setTextInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation]);

  // Auto-start conversation when modal opens
  useEffect(() => {
    if (isOpen && status === 'idle') {
      handleStartConversation();
    }
  }, [isOpen]);

  const handleStartConversation = async () => {
    try {
      await startConversation(config);
    } catch (err) {
      console.error('Failed to start conversation:', err);
    }
  };

  const handleEndConversation = async () => {
    try {
      await endConversation();
      onClose();
    } catch (err) {
      console.error('Failed to end conversation:', err);
    }
  };

  const handleSendMessage = () => {
    if (textInput.trim() && isConnected) {
      sendMessage(textInput.trim());
      setTextInput('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl">
      <div className="flex flex-col h-[80vh] max-h-[800px] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] flex justify-between items-center bg-[var(--surface-alt)]">
          <div>
            <h2 className="font-serif text-[20px] font-bold text-[var(--foreground)] tracking-tight">Voice Learning Assistant</h2>
            <p className="text-[13px] text-[var(--text-secondary)] font-medium mt-0.5">{config.listName}</p>
          </div>
          <StatusIndicator status={status} />
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col p-6 overflow-hidden bg-white">
          {/* Error Display */}
          {error && (
            <div className="mb-4 flex items-start gap-3 p-3 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm">
              <FaInfoCircle className="mt-0.5 flex-shrink-0" />
              <p className="flex-1 font-medium">{error}</p>
              <button onClick={clearError} className="px-2 py-0.5 text-xs bg-red-100 hover:bg-red-200 rounded font-bold transition-colors">
                Dismiss
              </button>
            </div>
          )}

          {/* Conversation Display */}
          <div className="flex-1 overflow-y-auto mb-4 border border-[var(--border)] rounded-xl bg-gray-50/50 p-4 custom-scrollbar">
            {conversation.length === 0 && (status === 'idle' || status === 'connected') && (
              <div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]">
                <div className="w-16 h-16 rounded-full bg-white border border-[var(--border)] flex items-center justify-center shadow-sm mb-4">
                  <FaRobot size={28} className="text-gray-400" />
                </div>
                <p className="font-medium">Start speaking or type a message to begin!</p>
              </div>
            )}

            <div className="flex flex-col gap-5">
              {conversation.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Text Input */}
          {isConnected && (
            <div className="flex gap-3">
              <input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type a message or just speak..."
                className="flex-1 px-4 py-3 bg-white border border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/15 focus:border-[var(--accent)] text-[15px] shadow-sm transition-all"
              />
              <button
                onClick={handleSendMessage}
                disabled={!textInput.trim()}
                title="Send message"
                className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all ${
                  textInput.trim() 
                    ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90 shadow-sm hover:shadow active:scale-95' 
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                <FaPaperPlane />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border)] flex justify-between items-center bg-white">
          <div>
            {conversation.length > 0 && (
              <Button variant="ghost" onClick={clearConversation} className="!text-sm text-[var(--text-secondary)]">
                Clear Chat
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isConnected && status === 'speaking' && (
              <button
                onClick={interrupt}
                className="px-4 py-2 border border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg text-sm font-bold transition-colors"
              >
                Interrupt
              </button>
            )}
            
            {!isConnected && (
              <Button
                variant="primary"
                onClick={handleStartConversation}
                disabled={status === 'connecting' || status === 'disconnecting'}
                className="!bg-green-600 hover:!bg-green-700 !border-green-600 !text-sm flex items-center"
              >
                {status === 'connecting' ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                ) : (
                  <FaPlay className="mr-2" />
                )}
                {status === 'connecting' ? 'Connecting...' : 'Start Chat'}
              </Button>
            )}

            {isConnected && (
              <Button
                variant="outline"
                onClick={handleEndConversation}
                disabled={status === 'disconnecting'}
                className="!border-red-200 !text-red-600 hover:!bg-red-50 !text-sm flex items-center"
              >
                {status === 'disconnecting' ? (
                  <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin mr-2" />
                ) : (
                  <FaStop className="mr-2" />
                )}
                {status === 'disconnecting' ? 'Ending...' : 'End Chat'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default VoiceAgent;