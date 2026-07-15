import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { apiService } from '../../services/api';
import { DiscoverPracticeAnalysisResult, WordList } from '../../types';
import { Modal } from '../../components/ui/Modal';
import PronunciationButton from '../../components/PronunciationButton';
import { FaCheck, FaPlus, FaSpinner, FaMagic, FaArrowLeft } from 'react-icons/fa';
import { useSafeAsync } from '../../hooks/useSafeAsync';

type PracticeState = 'loading_image' | 'writing' | 'analyzing' | 'results';

export const DiscoverImagePractice: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { run, isMounted } = useSafeAsync();

  const stateContext = location.state?.context as string | undefined;
  const stateDifficulty = location.state?.difficulty as string | undefined;

  const [state, setState] = useState<PracticeState>('loading_image');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageAlt, setImageAlt] = useState<string>('');
  
  const [userDescription, setUserDescription] = useState('');
  const [analysis, setAnalysis] = useState<DiscoverPracticeAnalysisResult | null>(null);

  // List management
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedWord, setSelectedWord] = useState<{word: string, meaning: string} | null>(null);
  const [selectedListId, setSelectedListId] = useState('');
  const [createNewList, setCreateNewList] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [addedWords, setAddedWords] = useState<Set<string>>(new Set());
  const [isImageLoaded, setIsImageLoaded] = useState(false);

  useEffect(() => {
    if (!stateContext) {
      navigate('/learn-new-words');
      return;
    }
    loadWordLists();
    fetchImage();
  }, [stateContext]);

  const loadWordLists = async () => {
    try {
      const lists = await apiService.getLists();
      if (isMounted()) {
        setWordLists(lists);
        if (lists.length > 0) setSelectedListId(lists[0].id);
      }
    } catch {
      console.error('Failed to load word lists');
    }
  };

  const fetchImage = () => {
    // Reset all previous session state before starting a new fetch
    setIsImageLoaded(false);
    setImageUrl('');
    setImageAlt('');
    setUserDescription('');
    setAnalysis(null);
    setAddedWords(new Set());
    setState('loading_image');

    run(async () => {
      try {
        const data = await apiService.startDescriptionExercise(stateContext, 'ai');
        if (isMounted()) {
          setImageUrl(data.image.url);
          setImageAlt(data.image.alt);
          setState('writing');
        }
      } catch {
        if (isMounted()) {
          toast({ title: 'Failed to generate image', status: 'error' });
          navigate('/learn-new-words');
        }
      }
    });
  };

  const handleSubmit = () => {
    if (userDescription.trim().length < 10) {
      toast({ title: 'Please write a longer description', status: 'warning' });
      return;
    }

    run(async () => {
      if (isMounted()) setState('analyzing');
      try {
        const { analysis: resultAnalysis } = await apiService.submitDiscoverPractice({
          context: stateContext!,
          imageUrl: imageUrl,
          userDescription: userDescription
        });
        if (isMounted()) {
          setAnalysis(resultAnalysis);
          setState('results');
        }
      } catch {
        if (isMounted()) {
          toast({ title: 'Failed to analyze description', status: 'error' });
          setState('writing');
        }
      }
    });
  };

  const handleOpenAddModal = (word: string, meaning: string) => {
    setSelectedWord({ word, meaning });
    setIsModalOpen(true);
  };

  const handleAddToList = async () => {
    if (!selectedWord) return;
    setIsAdding(true);
    try {
      let targetListId = selectedListId;
      
      if (createNewList) {
        const newList = await apiService.createList({
          name: `Practice: ${stateContext}`,
          description: `Words learned from image writing practice about ${stateContext}`,
          context: stateContext!
        });
        targetListId = newList.id;
      }

      await apiService.addWord(targetListId, selectedWord.word, selectedWord.meaning);
      
      if (isMounted()) {
        setAddedWords(prev => new Set(prev).add(selectedWord.word));
        toast({ title: 'Word added successfully', status: 'success' });
        setIsModalOpen(false);
      }
    } catch {
      if (isMounted()) toast({ title: 'Failed to add word', status: 'error' });
    } finally {
      if (isMounted()) setIsAdding(false);
    }
  };

  if (!stateContext) return null;

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <div className="mb-6">
        <button 
          onClick={() => navigate('/learn-new-words')}
          className="text-[var(--text-muted)] hover:text-[var(--foreground)] flex items-center gap-2 transition-colors text-sm font-medium"
        >
          <FaArrowLeft className="text-xs" /> Back to Discover
        </button>
      </div>

      <ViewHeader
        eyebrow="Writing Practice"
        title={stateContext}
        description="Describe the image below to practice your vocabulary."
      />

      {/* Full-screen overlay for loading states */}
      {(state === 'loading_image' || state === 'analyzing') && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 p-10 rounded-2xl bg-white shadow-2xl border border-[var(--border)]">
            <div className="w-10 h-10 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
            <p className="text-[15px] font-medium text-[var(--foreground)]">
              {state === 'loading_image' ? `Generating an image for "${stateContext}"…` : 'Analyzing your description…'}
            </p>
            <p className="text-[13px] text-[var(--text-muted)]">Please wait…</p>
          </div>
        </div>
      )}

      {state === 'loading_image' && (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-[var(--border)] rounded-2xl shadow-sm">
          <FaSpinner className="animate-spin text-2xl text-[var(--accent)] mb-4" />
          <p className="text-[var(--text-secondary)] font-medium">Generating an image for "{stateContext}"...</p>
        </div>
      )}

      {(state === 'writing' || state === 'analyzing' || state === 'results') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Image */}
          <div>
            <div className="sticky top-6 rounded-2xl overflow-hidden border border-[var(--border)] shadow-sm bg-[var(--surface-alt)] aspect-square relative">
              {/* Skeleton — visible while browser fetches image from pollinations */}
              {!isImageLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
                  <div
                    className="absolute inset-0"
                    style={{
                      background: 'linear-gradient(90deg, var(--surface-alt) 0%, #fff 50%, var(--surface-alt) 100%)',
                      backgroundSize: '200% 100%',
                      animation: 'shimmer 1.6s infinite',
                    }}
                  />
                  <div className="relative z-10 flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
                    <p className="text-[13px] font-medium text-[var(--text-muted)]">Generating image…</p>
                  </div>
                </div>
              )}
              <img
                src={imageUrl}
                alt={imageAlt || stateContext}
                className="w-full h-full object-cover"
                style={{ opacity: isImageLoaded ? 1 : 0, transition: 'opacity 0.5s ease' }}
                onLoad={() => setIsImageLoaded(true)}
                onError={() => {
                  // If pollinations URL fails, show a fallback placeholder
                  setIsImageLoaded(true);
                }}
              />
            </div>
          </div>

          {/* Right Column: Writing or Results */}
          <div className="flex flex-col gap-6">
            {(state === 'writing' || state === 'analyzing') && (
              <div className="bg-white border border-[var(--border)] rounded-2xl p-6 shadow-sm flex flex-col h-full">
                <h3 className="text-[15px] font-semibold text-[var(--foreground)] mb-2">
                  What do you see?
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mb-4">
                  Write a detailed description using words you know, and try to use complex vocabulary related to {stateContext}.
                </p>
                <textarea
                  value={userDescription}
                  onChange={(e) => setUserDescription(e.target.value)}
                  disabled={state === 'analyzing'}
                  placeholder="In this image, I can see..."
                  className="w-full flex-1 min-h-[200px] p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-xl resize-none focus:outline-none focus:border-[var(--accent)] text-[15px]"
                />
                <div className="mt-6 flex justify-end">
                  <Button
                    variant="primary"
                    onClick={handleSubmit}
                    disabled={userDescription.trim().length < 10 || state === 'analyzing'}
                    className="flex items-center gap-2"
                  >
                    {state === 'analyzing' ? (
                      <><FaSpinner className="animate-spin" /> Analyzing...</>
                    ) : (
                      <><FaMagic /> Submit for Review</>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {state === 'results' && analysis && (
              <div className="space-y-6">
                <div className="bg-[var(--accent)]/10 border border-[var(--accent)]/20 rounded-2xl p-6">
                  <h3 className="text-[15px] font-semibold text-[var(--foreground)] mb-2">Overall Feedback</h3>
                  <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                    {analysis.feedback}
                  </p>
                </div>

                {analysis.existing_words_used?.length > 0 && (
                  <div className="bg-white border border-[var(--border)] rounded-2xl p-6 shadow-sm">
                    <h3 className="text-[15px] font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
                      <FaCheck className="text-green-500" /> Known Words You Used Well
                    </h3>
                    <div className="space-y-4">
                      {analysis.existing_words_used.map((item, idx) => (
                        <div key={idx} className="flex gap-4">
                          <div className="font-serif font-medium text-[16px] text-[var(--foreground)] w-1/3 shrink-0">
                            {item.word}
                          </div>
                          <div className="text-[13px] text-[var(--text-secondary)]">
                            {item.review}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.new_words?.length > 0 && (
                  <div className="bg-white border border-[var(--border)] rounded-2xl p-6 shadow-sm">
                    <h3 className="text-[15px] font-semibold text-[var(--foreground)] mb-4">
                      New Words to Learn
                    </h3>
                    <div className="space-y-3">
                      {analysis.new_words.map((item, idx) => {
                        const isAdded = addedWords.has(item.word);
                        return (
                          <div key={idx} className="group flex items-start justify-between p-3 rounded-xl hover:bg-[var(--surface-alt)] transition-colors border border-transparent hover:border-[var(--border)]">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <PronunciationButton text={item.word} minimal size="sm" />
                                <span className="font-serif text-[17px] font-medium text-[var(--foreground)]">{item.word}</span>
                              </div>
                              <p className="text-[14px] text-[var(--text-secondary)] pl-8">{item.meaning}</p>
                            </div>
                            
                            <div className="shrink-0 flex items-center pt-1">
                              {isAdded ? (
                                <div className="h-8 w-8 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                                  <FaCheck className="text-[12px]" />
                                </div>
                              ) : (
                                <button
                                  onClick={() => handleOpenAddModal(item.word, item.meaning)}
                                  className="h-8 px-3 rounded-full bg-white border border-[var(--border)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-all flex items-center gap-1.5 opacity-0 group-hover:opacity-100"
                                >
                                  <FaPlus className="text-[10px]" /> Add to List
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                <div className="pt-4">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      fetchImage();
                    }}
                    className="w-full"
                  >
                    Practice with another image
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add to List Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add to Library">
        <div className="p-6">
          <p className="text-[14px] text-[var(--text-secondary)] mb-6">
            Where would you like to add <strong className="text-[var(--foreground)]">{selectedWord?.word}</strong>?
          </p>

          <div className="space-y-4">
            <label className="flex items-center gap-3 p-4 border border-[var(--border)] rounded-xl cursor-pointer hover:bg-[var(--surface-alt)] transition-colors">
              <input
                type="radio"
                checked={!createNewList}
                onChange={() => setCreateNewList(false)}
                className="text-[var(--accent)] focus:ring-[var(--accent)]"
              />
              <span className="text-[15px] font-medium text-[var(--foreground)]">Add to existing list</span>
            </label>

            {!createNewList && (
              <div className="pl-8">
                <select
                  value={selectedListId}
                  onChange={(e) => setSelectedListId(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[14px]"
                  disabled={wordLists.length === 0}
                >
                  {wordLists.length === 0 && <option value="">No lists available</option>}
                  {wordLists.map(list => (
                    <option key={list.id} value={list.id}>{list.name}</option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-3 p-4 border border-[var(--border)] rounded-xl cursor-pointer hover:bg-[var(--surface-alt)] transition-colors">
              <input
                type="radio"
                checked={createNewList}
                onChange={() => setCreateNewList(true)}
                className="text-[var(--accent)] focus:ring-[var(--accent)]"
              />
              <span className="text-[15px] font-medium text-[var(--foreground)]">Create new list for this topic</span>
            </label>
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button 
              variant="primary" 
              onClick={handleAddToList}
              disabled={isAdding || (!createNewList && !selectedListId)}
            >
              {isAdding ? 'Adding...' : 'Add Word'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
