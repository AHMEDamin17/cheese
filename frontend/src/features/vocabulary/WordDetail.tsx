import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import { apiService } from '../../services/api';
import { WordDetail, SentenceExample, WordList } from '../../types';
import { Button } from '../../components/ui/Button';
import { BackLink } from '../../components/ui/BackLink';
import { FaVolumeUp, FaQuoteLeft, FaLayerGroup, FaBookOpen, FaMagic, FaImage, FaPlus, FaCheck, FaTimes } from 'react-icons/fa';
import { PronunciationButton } from '../../components/PronunciationButton';

export const WordDetailPage: React.FC = () => {
  const { wordId } = useParams<{ wordId: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  
  const [wordDetail, setWordDetail] = useState<WordDetail | null>(null);
  const [sentences, setSentences] = useState<SentenceExample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [listName, setListName] = useState<string>('Library');

  const [imageUrl, setImageUrl] = useState<{url: string, alt: string} | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  
  const [similarWords, setSimilarWords] = useState<{
    synonyms: Array<{ word: string; meaning?: string; definition?: string; example: string; usage_note?: string }>;
    interchangeable_words: Array<{ word: string; meaning?: string; definition?: string; example: string; usage_note?: string }>;
  } | null>(null);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [showSimilar, setShowSimilar] = useState(false);
  const [addedWords, setAddedWords] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchData = async () => {
      if (!wordId) return;
      setLoading(true);
      setError(null);
      try {
        const [detailData, listsData] = await Promise.all([
          apiService.getWordDetails(wordId),
          apiService.getLists()
        ]);
        
        setWordDetail(detailData);
        setWordLists(listsData);
        
        // Find the list name if this word belongs to any list (for back link)
        if (detailData.contexts.length > 0) {
          const matchedList = listsData.find(l => l.name === detailData.contexts[0].listName);
          if (matchedList) setListName(matchedList.name);
          else setListName(detailData.contexts[0].listName);
        }

        // Try to generate a few sentences automatically
        try {
          const sents = await apiService.generateWordSentences(wordId, 0);
          setSentences(sents.examples);
        } catch (e) {
          console.error("Could not generate sentences immediately");
        }
      } catch (err) {
        setError('Failed to load word details');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [wordId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !wordDetail) {
    return (
      <div className="max-w-4xl mx-auto p-4">
        <div className="bg-red-50 text-red-500 p-4 rounded-xl border border-red-200">
          {error || 'Word not found'}
        </div>
      </div>
    );
  }

  const handleGenerateImage = async (source: 'ai' | 'stock') => {
    if (!wordId) return;
    setImageLoading(true);
    try {
      const res = await apiService.generateWordImage(wordId, source, 0);
      setImageUrl(res.image);
      toast({ title: source === 'ai' ? 'AI Image generated successfully' : 'Stock photo found', status: 'success' });
    } catch (err) {
      toast({ title: 'Failed to fetch image', status: 'error' });
    } finally {
      setImageLoading(false);
    }
  };

  const handleDiscoverSimilar = async () => {
    if (!wordId) return;
    
    if (showSimilar) {
      setShowSimilar(false);
      return;
    }

    // Only use cached results if we actually have words to show
    if (similarWords && (similarWords.synonyms.length > 0 || similarWords.interchangeable_words.length > 0)) {
      setShowSimilar(true);
      return;
    }
    
    setShowSimilar(true);
    setSimilarLoading(true);
    try {
      const res = await apiService.generateSimilarWords(wordId, 0);
      setSimilarWords(res.similar_words);
    } catch (err) {
      toast({ title: 'Failed to load similar words', status: 'error' });
      setShowSimilar(false);
    } finally {
      setSimilarLoading(false);
    }
  };

  const handleAddSimilarWord = async (word: string, meaning: string) => {
    try {
      if (wordLists.length > 0) {
        const listContext = wordDetail?.contexts[0];
        const list = wordLists.find(l => l.name === listContext?.listName || l.id === listContext?.listId);
        if (list) {
          await apiService.addWord(list.id, word, meaning);
          setAddedWords(prev => new Set(prev).add(word));
          toast({ title: 'Added to list', status: 'success' });
        } else {
          toast({ title: 'Could not find list to add word to', status: 'error' });
        }
      }
    } catch (error) {
      toast({ title: 'Failed to add word', status: 'error' });
    }
  };


  // Assuming we use the first context for mastery progress
  const mainContext = wordDetail.contexts[0];
  const progress = mainContext?.learnedPoint || 0;
  
  let masteryText = "New";
  if (progress > 75) masteryText = "Well established";
  else if (progress > 40) masteryText = "Growing";

  const timeAgo = "2 weeks ago"; // Mocking time ago since not available in API

  return (
    <div className="max-w-4xl mx-auto pb-32">
      <BackLink to=".." className="mb-12">{listName}</BackLink>

      <div className="flex flex-col md:flex-row justify-between items-start gap-8 mb-16">
        <div className="flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] mb-4">
            ADJECTIVE
          </p>
          <div className="flex items-center gap-4 mb-2">
            <h1 className="font-serif text-[48px] md:text-[56px] leading-none tracking-tight text-[var(--foreground)]">
              {wordDetail.value}
            </h1>
            <div className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors mt-2 inline-flex">
              <PronunciationButton text={wordDetail.value} type="word" size="lg" minimal={true} />
            </div>
          </div>
          <p className="text-[17px] font-serif text-[var(--text-secondary)] mb-6">
            /ɪˈfɛm(ə)rəl/
          </p>
          <p className="text-[20px] text-[var(--foreground)] leading-relaxed">
            {wordDetail.contexts[0]?.meaning || 'lasting for a very short time'}
          </p>
        </div>

        <div className="w-full md:w-64 pt-2">
          <div className="flex justify-between items-center text-[13px] text-[var(--foreground)] mb-2">
            <span className="font-medium">Mastery</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div className="h-0.5 w-full bg-[var(--border)] rounded-full overflow-hidden mb-2">
            <div className="h-full bg-[var(--foreground)] rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {masteryText}
          </p>
        </div>
      </div>

      <hr className="border-[var(--border)] mb-12" />

      {sentences.length > 0 && (
        <div className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <FaQuoteLeft className="text-[var(--text-muted)] text-[10px]" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              IN A SENTENCE
            </p>
          </div>

          <div className="space-y-4">
            {sentences.slice(0, 2).map((sentence, i) => (
              <div key={i} className="p-7 rounded-xl border border-[var(--border)] bg-white shadow-sm space-y-3">
                <p className="font-serif text-[18px] text-[var(--foreground)] leading-relaxed">
                  {sentence.sentence}
                </p>
                {sentence.translation && (
                  <p className="text-[15px] text-[var(--text-secondary)] italic font-serif">
                    {sentence.translation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {wordDetail.contexts.length > 0 && (
        <div className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <FaLayerGroup className="text-[var(--text-muted)] text-[10px]" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              USED IN YOUR LISTS
            </p>
          </div>

          <div className="space-y-4">
            {wordDetail.contexts.map((ctx, i) => (
              <div key={i} className="p-7 rounded-xl border border-[var(--border)] bg-white shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-4">
                  {ctx.listContext || 'General'}
                </p>
                <p className="font-serif text-[18px] text-[var(--foreground)] leading-relaxed mb-2">
                  His ephemeral fame vanished within a season.
                </p>
                <p className="text-[15px] text-[var(--text-secondary)] italic font-serif">
                  Onun geçici şöhreti bir mevsim içinde yok oldu.
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visual Context Section */}
      <hr className="border-[var(--border)] mb-12" />
      <div className="mb-16">
        <div className="flex items-center gap-3 mb-8">
          <FaImage className="text-[var(--text-muted)] text-[10px]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            VISUAL CONTEXT
          </p>
        </div>

        {!imageUrl ? (
          <div className="p-7 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] flex flex-col items-center justify-center text-center space-y-4">
            <p className="text-[14px] text-[var(--text-secondary)]">Generate a visual representation of this word to help you remember it better.</p>
            <div className="flex gap-3">
              <Button 
                variant="secondary" 
                onClick={() => handleGenerateImage('ai')}
                disabled={imageLoading}
                className="bg-white"
              >
                {imageLoading ? <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mr-1" /> : <FaMagic className="mr-1 text-[var(--accent)]" />}
                Generate AI Image
              </Button>
              <Button 
                variant="secondary" 
                onClick={() => handleGenerateImage('stock')}
                disabled={imageLoading}
                className="bg-white"
              >
                {imageLoading ? <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mr-1" /> : <FaImage className="mr-1 text-[var(--text-secondary)]" />}
                Find Stock Photo
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] overflow-hidden bg-white shadow-sm">
            <img 
              src={imageUrl.url} 
              alt={imageUrl.alt} 
              className="w-full max-h-[400px] object-cover"
            />
            <div className="p-4 flex justify-between items-center border-t border-[var(--border)] bg-[var(--surface-alt)]">
              <p className="text-[12px] text-[var(--text-secondary)]">{imageUrl.alt}</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => handleGenerateImage('ai')} disabled={imageLoading} className="!text-xs">
                  <FaMagic className="mr-1" /> AI
                </Button>
                <Button variant="ghost" onClick={() => handleGenerateImage('stock')} disabled={imageLoading} className="!text-xs">
                  <FaImage className="mr-1" /> Stock
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Similar Words Section */}
      {showSimilar && (
        <>
          <hr className="border-[var(--border)] mb-12" />
          <div className="mb-16">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <FaLayerGroup className="text-[var(--text-muted)] text-[10px]" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  SIMILAR WORDS
                </p>
              </div>
              <Button variant="ghost" onClick={() => setShowSimilar(false)} className="!text-xs">
                <FaTimes className="mr-1" /> Close
              </Button>
            </div>

            {similarLoading ? (
              <div className="flex justify-center p-8">
                <div className="w-6 h-6 border-2 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
              </div>
            ) : similarWords ? (
              <div className="space-y-6">
                <div>
                  <h3 className="font-serif text-[20px] text-[var(--foreground)] mb-4 tracking-tight">Synonyms</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {similarWords.synonyms.map((syn, idx) => (
                      <div key={idx} className="p-5 rounded-xl border border-[var(--border)] bg-white shadow-sm flex flex-col h-full">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-serif text-[18px] text-[var(--foreground)]">{syn.word}</h4>
                          <Button 
                            variant="ghost" 
                            onClick={() => handleAddSimilarWord(syn.word, syn.meaning || syn.definition || '')}
                            disabled={addedWords.has(syn.word)}
                            className={addedWords.has(syn.word) ? '!text-green-600' : ''}
                          >
                            {addedWords.has(syn.word) ? <FaCheck /> : <FaPlus />}
                          </Button>
                        </div>
                        <p className="text-[14px] text-[var(--foreground)] mb-2">{syn.meaning || syn.definition}</p>
                        <p className="text-[13px] text-[var(--text-secondary)] italic mt-auto">"{syn.example}"</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                {similarWords.interchangeable_words.length > 0 && (
                  <div>
                    <h3 className="font-serif text-[20px] text-[var(--foreground)] mb-4 tracking-tight mt-8">Interchangeable Words</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {similarWords.interchangeable_words.map((syn, idx) => (
                        <div key={idx} className="p-5 rounded-xl border border-[var(--border)] bg-white shadow-sm flex flex-col h-full">
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="font-serif text-[18px] text-[var(--foreground)]">{syn.word}</h4>
                            <Button 
                              variant="ghost" 
                              onClick={() => handleAddSimilarWord(syn.word, syn.meaning || syn.definition || '')}
                              disabled={addedWords.has(syn.word)}
                              className={addedWords.has(syn.word) ? '!text-green-600' : ''}
                            >
                              {addedWords.has(syn.word) ? <FaCheck /> : <FaPlus />}
                            </Button>
                          </div>
                          <p className="text-[14px] text-[var(--foreground)] mb-2">{syn.meaning || syn.definition}</p>
                          <p className="text-[13px] text-[var(--text-secondary)] italic mt-auto">"{syn.example}"</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[var(--text-secondary)]">No similar words found.</p>
            )}
          </div>
        </>
      )}

      <hr className="border-[var(--border)] mb-10" />

      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-[14px] text-[var(--text-secondary)]">
          Added to {listName} {timeAgo}.
        </p>
        <div className="flex gap-3 w-full md:w-auto">
          <Button 
            variant="secondary" 
            className="flex-1 md:flex-none !rounded-lg bg-white border border-[var(--border)] shadow-sm font-medium text-[var(--foreground)] px-5"
            onClick={() => {
              const listContext = wordDetail?.contexts[0];
              const listId = listContext?.listId || 'all';
              navigate(`/reading/${listId}`);
            }}
          >
            <FaBookOpen className="text-xs text-[var(--text-secondary)] mr-2" />
            Read in context
          </Button>
          <Button 
            variant="primary" 
            onClick={handleDiscoverSimilar}
            className={`flex-1 md:flex-none !rounded-lg font-medium shadow-sm px-5 transition-all ${showSimilar ? 'bg-[#234B3C]' : ''}`}
          >
            <FaMagic className="text-xs mr-2" />
            {showSimilar ? 'Hide related words' : 'Find related words'}
          </Button>
        </div>
      </div>
    </div>
  );
};
