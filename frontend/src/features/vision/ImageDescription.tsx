import React, { useState, useEffect } from 'react';
import { useToast } from '../../components/ui/Toast';
import { apiService } from '../../services/api';
import { ImageDescriptionAnalysis, WordList } from '../../types';
import PronunciationButton from '../../components/PronunciationButton';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { Button } from '../../components/ui/Button';

type ExerciseState = 'setup' | 'describing' | 'results';

export const ImageDescription: React.FC = () => {
  const [state, setState] = useState<ExerciseState>('setup');
  const [context, setContext] = useState('');
  const [sessionContext, setSessionContext] = useState('');
  const [image, setImage] = useState<{ url: string; alt: string; id: string } | null>(null);
  const [instructions, setInstructions] = useState('');
  const [userDescription, setUserDescription] = useState('');
  const [analysis, setAnalysis] = useState<ImageDescriptionAnalysis | null>(null);
  const [exerciseId, setExerciseId] = useState('');
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [generatingContext, setGeneratingContext] = useState(false);

  // Modal states for adding words
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [selectedListId, setSelectedListId] = useState('');
  const [createNewList, setCreateNewList] = useState(false);

  const toast = useToast();

  useEffect(() => {
    loadWordLists();
  }, []);

  const loadWordLists = async () => {
    try {
      const lists = await apiService.getLists();
      setWordLists(lists);
      if (lists.length > 0) {
        setSelectedListId(lists[0].id);
      }
    } catch {
      // ignore
    }
  };

  const handleGenerateRandomContext = async () => {
    setGeneratingContext(true);
    try {
      const { suggestions } = await apiService.getContextSuggestions();
      if (suggestions.length > 0) {
        setContext(suggestions[0]);
      }
    } catch {
      toast({ title: 'Error generating context', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setGeneratingContext(false);
    }
  };

  const startExercise = async (useSessionContext = false) => {
    const exerciseContext = useSessionContext ? sessionContext : (context.trim() || undefined);
    setLoading(true);
    try {
      const data = await apiService.startDescriptionExercise(exerciseContext, 'ai');
      setImage(data.image);
      setInstructions(data.instructions);
      
      if (!useSessionContext) {
        setSessionContext(data.context);
      }
      
      setState('describing');
    } catch {
      toast({ title: 'Failed to load image', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const submitDescription = async () => {
    if (!userDescription.trim() || userDescription.trim().length < 10) {
      toast({ title: 'Description too short', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    if (!image) return;

    setAnalyzing(true);
    try {
      const data = await apiService.submitDescription({
        context: sessionContext,
        imageUrl: image.url,
        imageAlt: image.alt,
        userDescription: userDescription.trim()
      });
      setAnalysis(data.analysis);
      setExerciseId(data.exerciseId);
      setState('results');
    } catch {
      toast({ title: 'Analysis failed', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setAnalyzing(false);
    }
  };

  const addWordsToList = async () => {
    if (!analysis || selectedWords.length === 0) return;
    if (!createNewList && !selectedListId) return;

    try {
      const wordsToAdd = analysis.recommendations
        .filter(rec => selectedWords.includes(rec.word))
        .map(rec => ({ word: rec.word, meaning: rec.meaning }));

      const data = await apiService.addWordsToList({
        exerciseId,
        listId: createNewList ? undefined : selectedListId,
        selectedWords: wordsToAdd,
        createNewList
      });

      toast({ title: data.message, status: 'success', duration: 4000, isClosable: true });
      if (data.createdNewList) await loadWordLists();
      
      setIsModalOpen(false);
      setSelectedWords([]);
      setCreateNewList(false);
    } catch {
      toast({ title: 'Failed to add words', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const resetExercise = () => {
    setState('setup');
    setContext('');
    setSessionContext('');
    setImage(null);
    setUserDescription('');
    setAnalysis(null);
    setExerciseId('');
    setSelectedWords([]);
    setCreateNewList(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20 relative">
      <ViewHeader
        title="Vision Garden"
        description="Grow your vocabulary by exploring images. Describe what you see, and discover new words."
      />

      {state === 'setup' && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 md:p-10 shadow-sm space-y-8">
          <div className="space-y-4">
            <label className="block font-serif text-2xl text-[var(--foreground)]">
              What do you want to see?
            </label>
            <p className="text-[var(--text-secondary)] text-sm">
              Choose a context to explore, or let AI generate a random adventure.
            </p>
            <div className="flex flex-col md:flex-row gap-3">
              <input
                type="text"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="e.g., A busy street market, outer space..."
                className="flex-1 px-4 py-3 bg-[var(--background)] border border-[var(--border)] rounded-xl focus:outline-none focus:border-[var(--accent)] text-lg text-[var(--foreground)] placeholder:text-[var(--text-muted)] transition-colors"
              />
              <Button
                variant="secondary"
                onClick={handleGenerateRandomContext}
                disabled={generatingContext}
                className="md:w-auto w-full justify-center h-[54px]"
              >
                {generatingContext ? 'Generating...' : 'Surprise Me'}
              </Button>
            </div>
            
            {wordLists.filter(l => l.context).length > 0 && (
              <div className="pt-4 space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Use existing context
                </p>
                <div className="flex flex-wrap gap-2">
                  {wordLists.filter(l => l.context).map((list) => (
                    <button
                      key={list.id}
                      onClick={() => setContext(list.context || '')}
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] transition-colors"
                    >
                      {list.context}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 flex flex-col sm:flex-row justify-end gap-3 border-t border-[var(--border)]">
            {context.trim() && (
              <Button
                variant="secondary"
                onClick={() => { setContext(''); startExercise(); }}
                disabled={loading}
                className="w-full sm:w-auto px-8 py-4 text-lg"
              >
                Random Instead
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => startExercise()}
              disabled={loading}
              className="w-full sm:w-auto px-8 py-4 text-lg"
            >
              {loading ? 'Generating Image...' : context.trim() ? 'Generate Image' : 'Random Adventure'}
            </Button>
          </div>
        </div>
      )}

      {state === 'describing' && image && (
        <div className="space-y-6">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-alt)] flex items-center gap-3">
              <span className="bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wider">
                {sessionContext}
              </span>
              <p className="text-sm text-[var(--text-secondary)] italic">
                {instructions}
              </p>
            </div>
            <div className="p-4 bg-[var(--background)]">
              <img
                src={image.url}
                alt={image.alt}
                className="w-full max-h-[500px] object-contain rounded-xl"
              />
            </div>
            <div className="p-6 border-t border-[var(--border)] space-y-4">
              <label className="block font-serif text-xl text-[var(--foreground)]">
                Describe this image
              </label>
              <textarea
                value={userDescription}
                onChange={(e) => setUserDescription(e.target.value)}
                placeholder="Describe everything you see: objects, people, colors, emotions..."
                className="w-full min-h-[150px] p-4 bg-[var(--background)] border border-[var(--border)] rounded-xl focus:outline-none focus:border-[var(--accent)] text-[var(--foreground)] placeholder:text-[var(--text-muted)] resize-y"
              />
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--text-muted)]">
                  {userDescription.length} characters (min 10)
                </span>
                <div className="flex gap-3">
                  <Button variant="secondary" onClick={resetExercise}>
                    Start Over
                  </Button>
                  <Button
                    variant="primary"
                    onClick={submitDescription}
                    disabled={userDescription.trim().length < 10 || analyzing}
                  >
                    {analyzing ? 'Analyzing...' : 'Submit'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {state === 'results' && analysis && image && (
        <div className="space-y-6">
          <div className="flex gap-4 p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-2xl items-start">
            <img src={image.url} alt={image.alt} className="w-32 h-32 object-cover rounded-xl shadow-sm" />
            <div className="space-y-1 py-1">
              <span className="bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider inline-block">
                {sessionContext}
              </span>
              <p className="text-[var(--foreground)] text-sm line-clamp-4">{userDescription}</p>
            </div>
          </div>

          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 md:p-8 shadow-sm space-y-8">
            <div>
              <h3 className="font-serif text-xl text-[var(--foreground)] mb-3">Feedback</h3>
              <p className="text-[var(--text-secondary)] text-sm leading-relaxed p-4 bg-[var(--surface-alt)] rounded-xl border border-[var(--border)]">
                {analysis.feedback}
              </p>
            </div>

            {(analysis.user_strengths.length > 0 || analysis.missed_concepts.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {analysis.user_strengths.length > 0 && (
                  <div>
                    <h3 className="font-serif text-lg text-[var(--foreground)] mb-3 text-green-700">Strengths</h3>
                    <ul className="space-y-2">
                      {analysis.user_strengths.map((s, i) => (
                        <li key={i} className="text-sm text-[var(--text-secondary)] flex gap-2">
                          <span className="text-green-500">✓</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysis.missed_concepts.length > 0 && (
                  <div>
                    <h3 className="font-serif text-lg text-[var(--foreground)] mb-3 text-orange-700">Missed Details</h3>
                    <ul className="space-y-2">
                      {analysis.missed_concepts.map((c, i) => (
                        <li key={i} className="text-sm text-[var(--text-secondary)] flex gap-2">
                          <span className="text-orange-500">!</span> {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div>
              <h3 className="font-serif text-xl text-[var(--foreground)] mb-4">Vocabulary Recommendations</h3>
              <div className="space-y-4">
                {analysis.recommendations.map((rec, i) => (
                  <div key={i} className="p-5 border border-[var(--border)] rounded-xl bg-[var(--background)] hover:border-[var(--border-strong)] transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-serif text-xl text-[var(--foreground)]">{rec.word}</h4>
                      <PronunciationButton
                        text={rec.word}
                        type="word"
                        language="en"
                        size="sm"
                        colorScheme="green"
                      />
                      {rec.difficulty_level && (
                        <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--text-secondary)]">
                          {rec.difficulty_level}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] mb-3">{rec.meaning}</p>
                    <div className="flex items-start gap-2 p-3 bg-[var(--surface-alt)] rounded-lg text-sm text-[var(--text-secondary)]">
                      <span className="font-medium">Example:</span>
                      <span className="italic flex-1">{rec.example}</span>
                      <PronunciationButton
                        text={rec.example}
                        type="sentence"
                        language="en"
                        size="sm"
                        colorScheme="blue"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border)] pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex gap-3 w-full sm:w-auto">
                <Button variant="secondary" onClick={resetExercise} className="flex-1 sm:flex-none justify-center">
                  New Context
                </Button>
                <Button variant="secondary" onClick={() => { setState('setup'); startExercise(true); }} disabled={loading} className="flex-1 sm:flex-none justify-center">
                  Same Context
                </Button>
              </div>
              <Button
                variant="primary"
                onClick={() => setIsModalOpen(true)}
                disabled={analysis.recommendations.length === 0}
                className="w-full sm:w-auto justify-center px-8"
              >
                Save Words
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Save Words Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--foreground)]/20 backdrop-blur-sm">
          <div className="bg-[var(--surface)] text-[var(--foreground)] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-[var(--border)]">
            <div className="p-6 border-b border-[var(--border)]">
              <h3 className="font-serif text-2xl">Save Words</h3>
            </div>
            
            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
              <div className="space-y-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createNewList}
                    onChange={(e) => setCreateNewList(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--border)] text-[var(--accent)] focus:ring-[var(--accent)]"
                  />
                  <span className="text-sm text-[var(--foreground)] font-medium">Create new list for "{sessionContext}"</span>
                </label>
                
                {!createNewList && (
                  <div className="space-y-2">
                    <label className="block text-sm text-[var(--text-secondary)]">Or add to existing list</label>
                    <select
                      value={selectedListId}
                      onChange={(e) => setSelectedListId(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-md focus:outline-none focus:border-[var(--accent)] text-sm text-[var(--foreground)]"
                    >
                      {wordLists.map((list) => (
                        <option key={list.id} value={list.id}>{list.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              
              <div className="space-y-3 pt-2">
                <p className="text-sm font-medium text-[var(--foreground)]">Select words to save</p>
                {analysis?.recommendations.map((rec) => (
                  <label
                    key={rec.word}
                    className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                      selectedWords.includes(rec.word) ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedWords.includes(rec.word)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedWords([...selectedWords, rec.word]);
                        else setSelectedWords(selectedWords.filter(w => w !== rec.word));
                      }}
                      className="mt-1 w-4 h-4 rounded border-[var(--border)] text-[var(--accent)] focus:ring-[var(--accent)]"
                    />
                    <div>
                      <span className="block font-serif text-lg text-[var(--foreground)] mb-1">{rec.word}</span>
                      <span className="block text-xs text-[var(--text-secondary)]">{rec.meaning}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-[var(--border)] bg-[var(--surface-alt)] flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={addWordsToList} disabled={selectedWords.length === 0}>
                Save {selectedWords.length} Word{selectedWords.length !== 1 ? 's' : ''}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
