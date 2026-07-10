import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import { useDisclosure } from '../hooks/useDisclosure';
import { apiService } from '../services/api';
import { Word, WordList, UserPreferences } from '../types';
import { AddWordModal } from '../components/AddWordModal';
import { BackLink } from '../components/ui/BackLink';
import { Button } from '../components/ui/Button';
import { ProgressTrack } from '../components/ui/ProgressTrack';
import { Pill } from '../components/ui/Pill';
import { FaVolumeUp, FaPlus, FaSearch } from 'react-icons/fa';
import { EmptyState } from '../components/ui/EmptyState';

export const ListDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [list, setList] = useState<WordList | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchListDetails = async () => {
      if (!id) return;
      try {
        const [listData, wordsData] = await Promise.all([
          apiService.getList(id),
          apiService.getWords(id)
        ]);
        setList(listData);
        setWords(wordsData);
      } catch (error) {
        toast({ title: 'Error loading list', status: 'error', duration: 5000, isClosable: true });
        navigate('/lists');
      } finally {
        setIsLoading(false);
      }
    };
    fetchListDetails();
  }, [id, navigate, toast]);

  const handleAddWord = async (word: string) => {
    try {
      const newWord = await apiService.addWord(id!, word);
      setWords((prev) => [newWord, ...prev]);
      toast({ title: 'Word added', status: 'success', duration: 3000, isClosable: true });
      onClose();
    } catch {
      toast({ title: 'Error adding word', status: 'error', duration: 5000, isClosable: true });
    }
  };

  const filteredWords = words.filter(w => w.value.toLowerCase().includes(searchQuery.toLowerCase()) || w.meaning?.toLowerCase().includes(searchQuery.toLowerCase()));

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!list) return null;

  const toReviewCount = words.filter(w => (w.learnedPoint || 0) < 50).length;

  let timeAgo = 'Just now';
  if (list.lastReviewedAt) {
    const days = Math.floor((new Date().getTime() - new Date(list.lastReviewedAt).getTime()) / (1000 * 3600 * 24));
    if (days > 0) timeAgo = `${days}d ago`;
    else timeAgo = 'Today';
  } else {
    timeAgo = 'Never';
  }

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <BackLink to="/lists">Library</BackLink>

      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between mb-12">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] mb-3">
            {list.context || 'General'}
          </p>
          <h1 className="font-serif text-[34px] leading-tight tracking-tight text-[var(--foreground)] mb-4">
            {list.name}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
            {list.description || 'No description provided.'}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 md:mt-12">
          <Link to={`/learn/${list.id}`}>
            <Button variant="secondary" className="!rounded-lg px-6 py-2 bg-white font-medium shadow-sm">
              <span className="opacity-70 mr-1">🎓</span> Learn
            </Button>
          </Link>
          <Link to={`/quiz/${list.id}`}>
            <Button variant="secondary" className="!rounded-lg px-6 py-2 bg-[var(--surface-alt)] font-medium shadow-none border-transparent text-[var(--text-secondary)]">
              <span className="opacity-70 mr-1">🎯</span> Quiz yourself
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-6 border-y border-[var(--border)] mb-10">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Words</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{list.wordCount || 0}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Learned</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{list.averageProgress || 0}%</span>
          <span className="text-xs text-[var(--text-secondary)]">Average across all words</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Last opened</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{timeAgo}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">To review</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{toReviewCount}</span>
          <span className="text-xs text-[var(--text-secondary)]">Words below 50% mastery</span>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
        <div className="relative w-full md:w-80">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input 
            type="text" 
            placeholder="Find a word in this list..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[var(--border)] rounded-lg text-sm text-[var(--foreground)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/15 focus:border-[var(--accent)] transition-all shadow-sm"
          />
        </div>
        <Button onClick={onOpen} variant="secondary" className="w-full md:w-auto !rounded-lg bg-white shadow-sm font-medium px-5">
          <FaPlus className="text-xs text-[var(--text-secondary)] mr-1" />
          Add a word
        </Button>
      </div>

      {words.length === 0 ? (
        <EmptyState
          title="This list is empty"
          body="Start adding words to build your vocabulary collection."
          action={<Button onClick={onOpen}>Add First Word</Button>}
        />
      ) : (
        <div className="border border-[var(--border)] rounded-xl bg-white overflow-hidden shadow-sm">
          <div className="grid grid-cols-[minmax(150px,1fr)_minmax(200px,2fr)_minmax(120px,1fr)_minmax(200px,1fr)] gap-4 px-6 py-3 border-b border-[var(--border)] bg-white text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <div>Word</div>
            <div>Meaning</div>
            <div>Part of speech</div>
            <div>Mastery</div>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {filteredWords.map((word) => {
              const p = word.learnedPoint || 0;
              let mStatus = "New";
              if (p >= 70) mStatus = "Strong";
              else if (p >= 30) mStatus = "Growing";

              return (
                <div key={word.id} className="grid grid-cols-[minmax(150px,1fr)_minmax(200px,2fr)_minmax(120px,1fr)_minmax(200px,1fr)] gap-4 px-6 py-4 items-center bg-white hover:bg-[var(--surface-alt)] transition-colors">
                  <div className="flex items-center gap-3">
                    <button className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors">
                      <FaVolumeUp className="text-sm" />
                    </button>
                    <span className="font-serif text-[17px] text-[var(--foreground)]">{word.value}</span>
                  </div>
                  <div className="text-[14px] text-[var(--foreground)] line-clamp-2 pr-4 leading-relaxed">
                    {word.meaning || '-'}
                  </div>
                  <div>
                    {word.partOfSpeech ? (
                      <Pill tone="neutral" className="!px-3 py-1 font-normal text-[12px] capitalize !bg-transparent border-[var(--border-strong)]">{word.partOfSpeech}</Pill>
                    ) : (
                      <span className="text-[var(--text-muted)] text-sm">-</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 pr-2">
                    <span className="text-[13px] font-medium text-[var(--foreground)] w-16">{mStatus}</span>
                    <div className="flex-1 max-w-[120px] flex items-center gap-3">
                      <ProgressTrack value={p} />
                      <span className="text-[13px] font-medium text-[var(--text-secondary)] w-8 text-right">{p}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AddWordModal isOpen={isOpen} onClose={onClose} onAddWord={handleAddWord} listName={list.name} />
    </div>
  );
};
