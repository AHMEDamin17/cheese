import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import { LightReading } from '../../types';
import { BackLink } from '../../components/ui/BackLink';
import { Button } from '../../components/ui/Button';
import { FaClock, FaBookOpen } from 'react-icons/fa';
import { apiService } from '../../services/api';

export const ReadingPage: React.FC = () => {
  const { listId } = useParams<{ listId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  
  const [reading, setReading] = useState<LightReading | null>(null);
  const [listName, setListName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  
  // State for active word popover
  const [activeWordId, setActiveWordId] = useState<string | null>(null);

  useEffect(() => {
    const state = location.state as { reading?: LightReading; list?: any; level?: string };
    
    if (state?.reading) {
      setReading(state.reading);
      if (state.list?.name) {
        setListName(state.list.name);
      }
      setLoading(false);
    } else {
      const fetchReading = async () => {
        try {
          const readingData = await apiService.generateLightReading(listId || 'all', 'intermediate');
          setReading(readingData);
          setListName(listId === 'all' ? 'All words' : 'Your List');
        } catch (e: any) {
          toast({
            title: 'Failed to generate reading',
            description: e?.response?.data?.message || 'Could not fetch reading data.',
            status: 'error',
            duration: 3000,
            isClosable: true,
          });
          navigate(listId === 'all' ? '/lists' : `/lists/${listId}`);
        } finally {
          setLoading(false);
        }
      };
      
      fetchReading();
    }
  }, [location.state, listId, navigate, toast]);

  const escapeHtml = (text: string): string => {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const renderHighlightedContent = () => {
    if (!reading) return '';
    let processedText = escapeHtml(reading.text);
    const sortedWords = [...reading.highlighted_words].sort((a, b) => b.word.length - a.word.length);
    
    sortedWords.forEach((hw, i) => {
      const escapedWord = escapeHtml(hw.word);
      const escapedRegexWord = escapedWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRegex = new RegExp(`\\b${escapedRegexWord}\\b`, 'gi');
      processedText = processedText.replace(wordRegex, (match) => 
        `<span class="relative inline-block cursor-pointer underline decoration-dotted decoration-[var(--text-muted)] underline-offset-4 decoration-2 hover:text-[var(--foreground)] transition-colors" data-word-id="word-${i}">${match}</span>`
      );
    });
    
    return processedText;
  };


  if (loading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!reading) return null;

  return (
    <div className="max-w-4xl mx-auto pb-32">
      <BackLink to={listId === 'all' ? '/lists' : `/lists/${listId}`} className="mb-12">Library</BackLink>

      <div className="mb-10">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[12px] font-medium text-[var(--text-muted)]">{listName || 'Word List'}</span>
          <span className="text-[12px] font-medium text-[var(--foreground)] border border-[var(--border)] rounded-full px-3 py-1 capitalize">
            {reading.difficulty_level}
          </span>
        </div>
        
        <h1 className="font-serif text-[38px] md:text-[44px] leading-tight tracking-tight text-[var(--foreground)] mb-6">
          {reading.title}
        </h1>
        
        <div className="flex flex-wrap items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)]">
          <span className="flex items-center gap-1.5"><FaClock className="text-[var(--text-muted)] text-[11px]" /> {Math.max(1, Math.ceil(reading.word_count / 200))} min read</span>
          <span>{reading.word_count} words</span>
          <span className="flex items-center gap-1.5"><FaBookOpen className="text-[var(--text-muted)] text-[11px]" /> {reading.highlighted_words.length} highlighted</span>
        </div>
      </div>

      <div className="pl-4 border-l-2 border-[var(--foreground)] text-[15px] text-[var(--foreground)] italic mb-10">
        Words from your list are underlined. Tap one to see its meaning.
      </div>

      <div
        className="font-serif text-[20px] md:text-[22px] leading-[1.8] text-[var(--foreground)] mb-16 relative"
        dangerouslySetInnerHTML={{ __html: renderHighlightedContent() }}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          const wordId = target.getAttribute('data-word-id');
          if (wordId) {
            setActiveWordId(prev => prev === wordId ? null : wordId);
          }
        }}
      />
      
      {activeWordId && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-[var(--foreground)] text-[var(--background)] px-6 py-4 rounded-xl shadow-xl max-w-sm w-[90%] text-center animate-in fade-in slide-in-from-bottom-4 duration-200">
          {(() => {
            const index = parseInt(activeWordId.replace('word-', ''), 10);
            const word = reading.highlighted_words[index];
            return (
              <>
                <p className="font-serif text-lg font-bold mb-1">{word.word}</p>
                <p className="text-sm opacity-90">{word.definition}</p>
                <button onClick={() => setActiveWordId(null)} className="absolute top-2 right-3 text-white/50 hover:text-white">✕</button>
              </>
            );
          })()}
        </div>
      )}

      <div className="border-t border-[var(--border)] pt-12 mb-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] mb-8">
          WORDS IN THIS PASSAGE
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
          {reading.highlighted_words.map((hw, i) => (
            <div key={i} className="pl-4 border-l-2 border-[var(--foreground)] py-1">
              <p className="font-medium text-[15px] text-[var(--foreground)] mb-0.5">{hw.word}</p>
              <p className="text-[14px] text-[var(--text-secondary)]">{hw.definition}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <Button variant="ghost" onClick={() => navigate(listId === 'all' ? '/lists' : `/lists/${listId}`)} className="w-full sm:w-auto text-[var(--foreground)] font-medium">
          ← Back to library
        </Button>
        <Button variant="secondary" onClick={() => navigate(listId === 'all' ? '/lists' : `/learn/${listId}`)} className="w-full sm:w-auto !rounded-lg bg-[var(--surface-alt)] border-transparent shadow-none font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)]">
          Practice these words
        </Button>
      </div>
    </div>
  );
};
