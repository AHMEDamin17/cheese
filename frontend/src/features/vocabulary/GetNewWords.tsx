import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { Button } from '../../components/ui/Button';
import { apiService } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { FaRandom, FaImage } from 'react-icons/fa';

const DIFFICULTY_OPTIONS = [
  { value: 'basic', label: 'Basic', desc: 'Common, everyday words' },
  { value: 'intermediate', label: 'Intermediate', desc: 'Sophisticated words' },
  { value: 'advanced', label: 'Advanced', desc: 'Complex, nuanced words' },
] as const;

export const GetNewWords: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [topic, setTopic] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'basic' | 'intermediate' | 'advanced'>('intermediate');
  const [isGeneratingTopic, setIsGeneratingTopic] = useState(false);

  const handleStartSession = () => {
    if (!topic.trim()) return;
    navigate('/learn-new-words/session', {
      state: { context: topic.trim(), difficulty: selectedDifficulty }
    });
  };

  const handleStartImagePractice = () => {
    if (!topic.trim()) return;
    navigate('/learn-new-words/image-practice', {
      state: { context: topic.trim(), difficulty: selectedDifficulty }
    });
  };

  const handleAutoGenerateTopic = async () => {
    setIsGeneratingTopic(true);
    try {
      const { suggestions } = await apiService.getContextSuggestions();
      if (suggestions && suggestions.length > 0) {
        setTopic(suggestions[0]);
      } else {
        toast({ title: 'No topics generated', status: 'warning' });
      }
    } catch {
      toast({ title: 'Failed to generate topic', status: 'error' });
    } finally {
      setIsGeneratingTopic(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <ViewHeader
        eyebrow="Discover"
        title="Find new words"
        description="Tell us what you're interested in, and we'll find relevant vocabulary for you to learn."
      />

      <div className="flex flex-col gap-6 mb-12">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1 space-y-2">
            <div className="flex justify-between items-end">
              <label className="block text-[13px] font-medium text-[var(--foreground)]">
                Topic or context
              </label>
              <button 
                onClick={handleAutoGenerateTopic}
                disabled={isGeneratingTopic}
                className="text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] flex items-center gap-1.5 transition-colors"
              >
                <FaRandom className="text-[10px]" />
                {isGeneratingTopic ? 'Generating...' : 'Surprise me'}
              </button>
            </div>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleStartSession();
              }}
              placeholder="e.g. Psychology, Space exploration..."
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] placeholder-[var(--text-muted)] shadow-sm"
            />
          </div>
          
          <div className="w-full md:w-64 space-y-2">
            <label className="block text-[13px] font-medium text-[var(--foreground)]">
              Difficulty level
            </label>
            <div className="relative">
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value as any)}
                className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] shadow-sm appearance-none"
              >
                {DIFFICULTY_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-muted)] text-[10px]">
                ▼
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-4">
          <Button
            variant="primary"
            onClick={handleStartSession}
            disabled={!topic.trim()}
            className="h-[46px] px-8 !rounded-lg shadow-sm font-medium flex-1 sm:flex-none"
          >
            Start Interactive Session
          </Button>
          
          <Button
            variant="secondary"
            onClick={handleStartImagePractice}
            disabled={!topic.trim()}
            className="h-[46px] px-8 !rounded-lg shadow-sm font-medium flex items-center gap-2 flex-1 sm:flex-none bg-white"
          >
            <FaImage className="text-[var(--text-muted)]" />
            Practice via Image Writing
          </Button>
        </div>
      </div>
    </div>
  );
};
