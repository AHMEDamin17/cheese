import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import { apiService } from '../services/api';
import { WordDetail, SentenceExample, WordList } from '../types';
import { Button } from '../components/ui/Button';
import { BackLink } from '../components/ui/BackLink';
import { FaVolumeUp, FaQuoteLeft, FaLayerGroup, FaBookOpen, FaMagic } from 'react-icons/fa';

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
            <button className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors mt-2">
              <FaVolumeUp className="text-xl" />
            </button>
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

      <hr className="border-[var(--border)] mb-10" />

      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-[14px] text-[var(--text-secondary)]">
          Added to {listName} {timeAgo}.
        </p>
        <div className="flex gap-3 w-full md:w-auto">
          <Button variant="secondary" className="flex-1 md:flex-none !rounded-lg bg-white border border-[var(--border)] shadow-sm font-medium text-[var(--foreground)] px-5">
            <FaBookOpen className="text-xs text-[var(--text-secondary)] mr-2" />
            Read in context
          </Button>
          <Button variant="secondary" disabled className="flex-1 md:flex-none !rounded-lg bg-[var(--surface-alt)] border-transparent font-medium text-[var(--text-secondary)] shadow-none px-5 opacity-60 cursor-not-allowed">
            <FaMagic className="text-xs mr-2" />
            Find related words
          </Button>
        </div>
      </div>
    </div>
  );
};