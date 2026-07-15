import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaCheck, FaTimes, FaRobot, FaCamera, FaPlus, FaArrowLeft, FaRedo } from 'react-icons/fa';
import { apiService } from '../../services/api';
import { VocabularyWord, WordList } from '../../types';
import PronunciationButton from '../../components/PronunciationButton';
import { useToast } from '../../components/ui/Toast';
import { Modal } from '../../components/ui/Modal';
import { useDisclosure } from '../../hooks/useDisclosure';
import { Button } from '../../components/ui/Button';

export const WordLearningSession: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isOpen, onOpen, onClose: originalOnClose } = useDisclosure();
  
  const onClose = () => {
    setCreateNewList(false);
    originalOnClose();
  };
  
  const context = location.state?.context as string;
  const difficulty = location.state?.difficulty as 'basic' | 'intermediate' | 'advanced' || 'intermediate';
  
  const [vocabularyWords, setVocabularyWords] = useState<VocabularyWord[]>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [currentWordDetails, setCurrentWordDetails] = useState<VocabularyWord | null>(null);
  const [showWordDetails, setShowWordDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingWordDetails, setLoadingWordDetails] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<{ url: string; alt: string; source: 'ai' | 'stock' } | null>(null);
  const [generatingImage, setGeneratingImage] = useState<string | null>(null);
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [selectedListId, setSelectedListId] = useState('');
  const [addingToList, setAddingToList] = useState(false);
  const [createNewList, setCreateNewList] = useState(false);
  
  const [wordsLearned, setWordsLearned] = useState(0);
  const [wordsKnown, setWordsKnown] = useState(0);
  const [isInitialized, setIsInitialized] = useState(false);
  
  const toast = useToast();

  useEffect(() => {
    if (!context) {
      navigate('/learn-new-words');
      return;
    }
    if (isInitialized) return;
    
    const initialize = async () => {
      setIsInitialized(true);
      setLoading(true);
      
      try {
        const [listsResponse, vocabResponse] = await Promise.all([
          apiService.getLists(),
          apiService.generateVocabularyWords(context, difficulty, 15)
        ]);
        
        setWordLists(listsResponse);
        if (listsResponse.length > 0) {
          setSelectedListId(listsResponse[0].id);
        }
        
        setVocabularyWords(vocabResponse.words);
        setCurrentWordIndex(0);
        
        toast({
          title: 'Learning Session Started!',
          description: `Generated ${vocabResponse.words.length} ${difficulty} level words for "${context}"${vocabResponse.excludedWords > 0 ? ` (excluded ${vocabResponse.excludedWords} words you already know)` : ''}`,
          status: 'success',
          duration: 4000,
        });
      } catch (error) {
        console.error('Failed to initialize session:', error);
        toast({
          title: 'Error',
          description: 'Failed to generate vocabulary words. Please try again.',
          status: 'error',
          duration: 3000,
        });
        navigate('/learn-new-words');
      } finally {
        setLoading(false);
      }
    };
    
    initialize();
  }, [context, difficulty, navigate, isInitialized, toast]);

  const currentWord = vocabularyWords[currentWordIndex];
  
  const handleKnowWord = () => {
    setWordsKnown(prev => prev + 1);
    moveToNextWord();
  };

  const handleDontKnowWord = async () => {
    if (!currentWord) return;
    setLoadingWordDetails(true);
    setShowWordDetails(true);
    try {
      const details = await apiService.getVocabularyWordDetails(currentWord.word, context);
      setCurrentWordDetails(details);
    } catch (error) {
      console.error('Failed to get word details:', error);
      toast({ title: 'Error', description: 'Failed to load word details', status: 'error', duration: 3000 });
    } finally {
      setLoadingWordDetails(false);
    }
  };

  const moveToNextWord = () => {
    if (currentWordIndex < vocabularyWords.length - 1) {
      setCurrentWordIndex(prev => prev + 1);
      setShowWordDetails(false);
      setGeneratedImage(null);
      setCurrentWordDetails(null);
    } else {
      toast({ title: 'Session Completed!', description: `Great job! You've completed all ${vocabularyWords.length} words.`, status: 'success', duration: 5000 });
      navigate('/learn-new-words');
    }
  };

  const handleGenerateImage = async (imageSource: 'ai' | 'stock') => {
    if (!currentWordDetails) return;
    setGeneratingImage(imageSource);
    try {
      const combinedPrompt = `${currentWordDetails.word} in ${context} context`;
      const data = await apiService.startDescriptionExercise(combinedPrompt, imageSource);
      setGeneratedImage({ url: data.image.url, alt: data.image.alt, source: imageSource });
      toast({ title: `${imageSource === 'ai' ? 'AI Image' : 'Stock Photo'} Generated!`, description: `Generated image for "${currentWordDetails.word}"`, status: 'success', duration: 3000 });
    } catch (error) {
      console.error(`Error generating ${imageSource} image:`, error);
      toast({ title: 'Error', description: `Failed to generate ${imageSource === 'ai' ? 'AI image' : 'stock photo'}`, status: 'error', duration: 3000 });
    } finally {
      setGeneratingImage(null);
    }
  };

  const handleAddToList = async () => {
    if (!currentWordDetails) return;
    if (!createNewList && !selectedListId) {
      toast({ title: 'Error', description: 'Please select a word list', status: 'warning', duration: 3000 });
      return;
    }
    setAddingToList(true);
    try {
      let targetListId = selectedListId;
      if (createNewList) {
        const listName = `📚 ${context}`;
        const newList = await apiService.createList({ name: listName, description: `Vocabulary words learned from "${context}" context`, context: context });
        setWordLists(prev => [...prev, newList]);
        targetListId = newList.id;
        toast({ title: 'List Created!', description: `Created new list: "${listName}"`, status: 'success', duration: 2000 });
      }
      await apiService.addWord(targetListId, currentWordDetails.word, currentWordDetails.meaning);
      setWordsLearned(prev => prev + 1);
      toast({ title: 'Word Added!', description: `"${currentWordDetails.word}" has been added to your word list`, status: 'success', duration: 3000 });
      onClose();
      moveToNextWord();
    } catch (error) {
      console.error('Failed to add word to list:', error);
      toast({ title: 'Error', description: 'Failed to add word to your list', status: 'error', duration: 3000 });
    } finally {
      setAddingToList(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
        <p className="ml-4 text-[var(--text-secondary)] font-medium">Generating vocabulary words...</p>
      </div>
    );
  }

  if (!currentWord) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <p className="text-[var(--text-secondary)] font-medium">No words available. Please try again.</p>
      </div>
    );
  }

  const progress = ((currentWordIndex + 1) / vocabularyWords.length) * 100;

  return (
    <div className="max-w-4xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
        <button onClick={() => navigate('/learn-new-words')} className="flex items-center text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors">
          <FaArrowLeft className="mr-2 text-xs" /> Back to Context
        </button>
        <div className="flex-1 max-w-sm text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <span className="text-lg font-bold text-[var(--accent)]">Learning: {context}</span>
            <span className="px-2.5 py-1 bg-[var(--surface-alt)] border border-[var(--border)] rounded-md text-[12px] font-medium text-[var(--text-secondary)]">
              {difficulty === 'basic' ? '🌱 Basic' : difficulty === 'intermediate' ? '🌳 Intermediate' : '🦅 Advanced'}
            </span>
          </div>
          <div className="h-2 w-full bg-[var(--border)] rounded-full overflow-hidden mb-1">
            <div className="h-full bg-[var(--accent)] rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {currentWordIndex + 1} of {vocabularyWords.length} words
          </p>
        </div>
        <div className="flex gap-2">
          <span className="px-3 py-1 bg-green-50 text-green-700 border border-green-200 rounded-md text-sm font-medium">Known: {wordsKnown}</span>
          <span className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-sm font-medium">Learned: {wordsLearned}</span>
        </div>
      </div>

      <div className="bg-white border border-[var(--border)] rounded-2xl shadow-sm overflow-hidden">
        <div className="flex justify-between items-center p-4 bg-[var(--surface-alt)] border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--text-secondary)] font-medium">Word {currentWordIndex + 1}</span>
            <span className="px-2.5 py-1 bg-white border border-[var(--border)] rounded-md text-[12px] font-medium text-[var(--foreground)]">
              {currentWord.difficulty_level === 'basic' ? '🌱 Basic' : currentWord.difficulty_level === 'intermediate' ? '🌳 Intermediate' : '🦅 Advanced'}
            </span>
          </div>
          <button onClick={() => navigate('/learn-new-words')} className="flex items-center text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors">
            <FaRedo className="mr-2 text-xs" /> New Session
          </button>
        </div>
        
        <div className="p-8 md:p-12">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-4 mb-4">
              <h2 className="text-4xl md:text-5xl font-serif tracking-tight text-[var(--accent)]">
                {currentWord.word}
              </h2>
              {/* Note: PronunciationButton is kept as is, assume it doesn't use Chakra if we rewrite it later */}
              <PronunciationButton text={currentWord.word} type="word" language="en" />
            </div>
            <p className="text-lg text-[var(--text-secondary)] mb-8">Do you know this word?</p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button onClick={handleKnowWord} variant="primary" className="!bg-green-600 !border-green-600 hover:!bg-green-700 px-8 py-3 !rounded-xl !text-lg">
                <FaCheck className="mr-2" /> I Know This
              </Button>
              <Button onClick={handleDontKnowWord} disabled={loadingWordDetails} variant="secondary" className="px-8 py-3 !rounded-xl !text-lg bg-orange-50 text-orange-600 border-orange-200 hover:bg-orange-100">
                <FaTimes className="mr-2" /> I Don't Know This
              </Button>
            </div>
          </div>

          {showWordDetails && currentWordDetails && (
            <div className="space-y-8 border-t border-[var(--border)] pt-8">
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xl font-bold text-[var(--accent)]">📖 Definition</h3>
                  <PronunciationButton text={currentWordDetails.word} type="word" language="en" />
                </div>
                <div className="p-5 bg-[var(--surface-alt)] rounded-xl text-[var(--foreground)] text-lg leading-relaxed border border-[var(--border)]">
                  {currentWordDetails.meaning}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xl font-bold text-green-600">💡 Example</h3>
                  <PronunciationButton text={currentWordDetails.example} type="sentence" language="en" />
                </div>
                <div className="p-5 bg-green-50 rounded-xl text-green-900 text-lg leading-relaxed italic border border-green-200">
                  "{currentWordDetails.example}"
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold text-purple-600">🎨 Visual Learning</h3>
                  <div className="flex gap-3">
                    <Button variant="secondary" onClick={() => handleGenerateImage('ai')} disabled={generatingImage === 'ai'} className="!text-sm px-4">
                      <FaRobot className="mr-2" /> Generate AI Image
                    </Button>
                    <Button variant="secondary" onClick={() => handleGenerateImage('stock')} disabled={generatingImage === 'stock'} className="!text-sm px-4">
                      <FaCamera className="mr-2" /> Find Stock Photo
                    </Button>
                  </div>
                </div>
                {generatedImage && (
                  <div className="mt-4">
                    <p className="text-sm text-[var(--text-secondary)] mb-3">
                      Generated {generatedImage.source === 'ai' ? 'AI Image' : 'Stock Photo'} for "{currentWordDetails.word}":
                    </p>
                    <div className="rounded-xl overflow-hidden border-2 border-purple-200 max-w-sm mx-auto shadow-md">
                      <img src={generatedImage.url} alt={generatedImage.alt} className="w-full object-contain" />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-center gap-4 pt-6 border-t border-[var(--border)]">
                <Button onClick={onOpen} variant="primary" className="px-6 py-2.5 !rounded-lg !text-base">
                  <FaPlus className="mr-2" /> Add to My List
                </Button>
                <Button onClick={moveToNextWord} variant="ghost" className="px-6 py-2.5 !rounded-lg !text-base">
                  Skip for Now
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={isOpen} onClose={onClose} title="Add to Library">
        <div className="p-6">
          <p className="text-[14px] text-[var(--text-secondary)] mb-6">
            Where would you like to add <strong className="text-[var(--foreground)]">{currentWordDetails?.word}</strong>?
          </p>

          <div className="space-y-4 mb-8">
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
                <div className="relative">
                  <select
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[14px] shadow-sm appearance-none"
                    disabled={wordLists.length === 0}
                  >
                    {wordLists.length === 0 && <option value="">No lists available</option>}
                    {wordLists.length > 0 && <option value="" disabled>Choose a list...</option>}
                    {wordLists.map(list => (
                      <option key={list.id} value={list.id}>{list.name}</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-muted)] text-[10px]">
                    ▼
                  </div>
                </div>
              </div>
            )}

            <label className="flex items-center gap-3 p-4 border border-[var(--border)] rounded-xl cursor-pointer hover:bg-[var(--surface-alt)] transition-colors">
              <input
                type="radio"
                checked={createNewList}
                onChange={() => setCreateNewList(true)}
                className="text-[var(--accent)] focus:ring-[var(--accent)]"
              />
              <div>
                <span className="block text-[15px] font-medium text-[var(--foreground)]">Create new list</span>
                <span className="block text-[13px] text-[var(--text-secondary)] mt-1">
                  "📚 {context.length > 30 ? context.substring(0, 27) + '...' : context}"
                </span>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
            <Button variant="ghost" onClick={onClose} className="font-medium text-[var(--text-secondary)]">Cancel</Button>
            <Button 
              variant="primary" 
              onClick={handleAddToList} 
              disabled={addingToList || (!createNewList && !selectedListId)}
              className="font-medium shadow-sm"
            >
              {addingToList ? 'Adding...' : 'Add Word'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
