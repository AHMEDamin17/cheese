import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { useDisclosure } from '../hooks/useDisclosure';
import { apiService } from '../services/api';
import { ViewHeader } from '../components/ui/ViewHeader';
import { Button } from '../components/ui/Button';
import { Pill } from '../components/ui/Pill';
import { FaPlus, FaCheck, FaVolumeUp } from 'react-icons/fa';

const DIFFICULTY_OPTIONS = [
  { value: 'basic', label: 'Basic', desc: 'Common, everyday words' },
  { value: 'intermediate', label: 'Intermediate', desc: 'Sophisticated words' },
  { value: 'advanced', label: 'Advanced', desc: 'Complex, nuanced words' },
] as const;

export const GetNewWords: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [topic, setTopic] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'basic' | 'intermediate' | 'advanced'>('intermediate');
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [generatedWords, setGeneratedWords] = useState<Array<{word: string, meaning: string, pos?: string}>>([]);
  const [addedWords, setAddedWords] = useState<Set<string>>(new Set());
  
  const [listName, setListName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [wordsToAdd, setWordsToAdd] = useState<Array<{word: string, meaning: string}>>([]);

  const handleGenerateWords = async () => {
    if (!topic.trim()) return;
    setIsGenerating(true);
    try {
      const response = await apiService.generateVocabularyWords(topic.trim(), selectedDifficulty, 10);
      setGeneratedWords(response.words.map(w => ({
        word: w.word,
        meaning: w.meaning,
        pos: w.partOfSpeech || ''
      })));
      setAddedWords(new Set());
    } catch {
      toast({ title: 'Error generating words', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setIsGenerating(false);
    }
  };

  const openAddModal = (words: Array<{word: string, meaning: string}>) => {
    setWordsToAdd(words);
    setListName(`Words about ${topic}`);
    onOpen();
  };

  const handleAddToList = async () => {
    if (!listName.trim() || wordsToAdd.length === 0) return;
    setIsAdding(true);
    try {
      // First create a list
      const newList = await apiService.createList({ 
        name: listName.trim(), 
        description: `Generated words about ${topic}`,
        context: topic 
      });
      
      // Add words to it sequentially
      for (const w of wordsToAdd) {
        await apiService.addWord(newList.id, w.word, w.meaning);
        setAddedWords(prev => new Set(prev).add(w.word));
      }
      
      toast({ title: 'Words added to library', status: 'success', duration: 3000, isClosable: true });
      onClose();
      // Optional: navigate(`/lists/${newList.id}`);
    } catch {
      toast({ title: 'Error adding words', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <ViewHeader
        eyebrow="Discover"
        title="Find new words"
        description="Tell us what you're interested in, and we'll find relevant vocabulary for you to learn."
      />

      <div className="flex flex-col md:flex-row gap-6 mb-12">
        <div className="flex-1 space-y-2">
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Topic or context
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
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

        <div className="flex items-end">
          <Button
            variant="secondary"
            onClick={handleGenerateWords}
            disabled={!topic.trim() || isGenerating}
            className="h-[46px] px-6 !rounded-lg bg-white shadow-sm font-medium"
          >
            {isGenerating ? 'Generating...' : 'Generate words'}
          </Button>
        </div>
      </div>

      {generatedWords.length > 0 && (
        <div className="pt-8 border-t border-[var(--border)]">
          <div className="flex justify-between items-center mb-6">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] flex items-center gap-2">
              FOUND {generatedWords.length} WORDS FOR <span className="text-[var(--foreground)] ml-1">→ {topic}</span>
            </div>
            
            <Button 
              variant="secondary" 
              onClick={() => openAddModal(generatedWords)}
              className="!rounded-lg px-4 py-2 bg-[var(--surface-alt)] font-medium shadow-none border-transparent text-[var(--text-secondary)]"
            >
              <FaPlus className="text-[10px] mr-1.5" />
              Add all to library
            </Button>
          </div>

          <div className="border border-[var(--border)] rounded-xl bg-white overflow-hidden shadow-sm divide-y divide-[var(--border)]">
            {generatedWords.map((word, i) => {
              const isAdded = addedWords.has(word.word);
              
              return (
                <div key={i} className="flex items-center gap-4 px-6 py-4 bg-white hover:bg-[var(--surface-alt)] transition-colors">
                  <button className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors shrink-0">
                    <FaVolumeUp className="text-sm" />
                  </button>
                  <div className="w-32 shrink-0">
                    <span className="font-serif text-[17px] text-[var(--foreground)]">{word.word}</span>
                  </div>
                  <div className="flex-1 text-[14px] text-[var(--foreground)] line-clamp-2 leading-relaxed">
                    {word.meaning}
                  </div>
                  <div className="w-28 shrink-0 flex justify-end">
                    {word.pos && (
                      <Pill tone="neutral" className="!px-3 py-1 font-normal text-[12px] capitalize !bg-transparent border-[var(--border-strong)]">
                        {word.pos}
                      </Pill>
                    )}
                  </div>
                  <div className="shrink-0 ml-4">
                    {isAdded ? (
                      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-green-50 text-green-600">
                        <FaCheck className="text-xs" />
                      </div>
                    ) : (
                      <button 
                        onClick={() => openAddModal([word])}
                        className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-all bg-white"
                        title="Add to library"
                      >
                        <FaPlus className="text-[10px]" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal isOpen={isOpen} onClose={onClose} size="md" title="Add to library">
        <div className="p-6">
          <div className="space-y-4 text-[15px] text-[var(--foreground)]">
            <p className="text-[var(--text-secondary)] mb-6">
              We'll create a new list for {wordsToAdd.length === 1 ? 'this word' : `these ${wordsToAdd.length} words`}. You can review them in your library later.
            </p>
            <div className="space-y-2">
              <label className="block text-[13px] font-medium text-[var(--foreground)]">
                List name
              </label>
              <input
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] shadow-sm"
              />
            </div>
          </div>
          
          <div className="flex justify-end gap-3 pt-8">
            <Button variant="ghost" onClick={onClose} className="font-medium text-[var(--text-secondary)]">
              Cancel
            </Button>
            <Button 
              variant="secondary" 
              onClick={handleAddToList} 
              disabled={isAdding || !listName.trim()} 
              className="!bg-[var(--surface-alt)] !border-transparent text-[var(--foreground)] shadow-none font-medium"
            >
              {isAdding ? 'Adding...' : 'Add words'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
