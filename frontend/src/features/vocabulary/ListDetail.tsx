import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import { useDisclosure } from '../../hooks/useDisclosure';
import { apiService } from '../../services/api';
import { Word, WordList, UserPreferences } from '../../types';
import { AddWordModal } from '../../components/AddWordModal';
import { BackLink } from '../../components/ui/BackLink';
import { Button } from '../../components/ui/Button';
import { ProgressTrack } from '../../components/ui/ProgressTrack';
import { Pill } from '../../components/ui/Pill';
import { FaVolumeUp, FaPlus, FaSearch, FaTrash } from 'react-icons/fa';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { PronunciationButton } from '../../components/PronunciationButton';
import { VoiceAgent } from '../../agents/voice-agent/component';

export const ListDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [list, setList] = useState<WordList | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isVoiceAgentOpen, setIsVoiceAgentOpen] = useState(false);
  const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteList = async () => {
    if (!list) return;
    if (deleteConfirmName !== list.name) {
      toast({ title: 'List name does not match', status: 'error', duration: 3000, isClosable: true });
      return;
    }
    setIsDeleting(true);
    try {
      await apiService.deleteList(id!);
      toast({ title: 'List deleted successfully', status: 'success', duration: 3000, isClosable: true });
      navigate('/lists');
    } catch {
      toast({ title: 'Error deleting list', status: 'error', duration: 5000, isClosable: true });
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    const fetchListDetails = async () => {
      if (!id) return;
      try {
        const [listData, wordsData, prefsData] = await Promise.all([
          apiService.getList(id),
          apiService.getWords(id),
          apiService.getPreferences()
        ]);
        setList(listData);
        setWords(wordsData);
        setUserPreferences(prefsData);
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
  const wordCount = words.length;
  const averageProgress = words.length > 0 
    ? Math.round(words.reduce((sum, w) => sum + (w.learnedPoint || 0), 0) / words.length) 
    : 0;

  let timeAgo = 'Never';
  if (list.lastReviewedAt) {
    const days = Math.floor((new Date().getTime() - new Date(list.lastReviewedAt).getTime()) / (1000 * 3600 * 24));
    if (days > 0) timeAgo = `${days}d ago`;
    else timeAgo = 'Today';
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
          <Link to={`/reading/${list.id}`}>
            <Button variant="secondary" className="!rounded-lg px-6 py-2 bg-[var(--surface-alt)] font-medium shadow-none border-transparent text-[var(--text-secondary)] hover:text-[var(--foreground)]">
              <span className="opacity-70 mr-1">📖</span> Read
            </Button>
          </Link>
          <Button 
            variant="secondary" 
            onClick={() => setIsVoiceAgentOpen(true)}
            className="!rounded-lg px-6 py-2 bg-[var(--surface-alt)] font-medium shadow-none border-transparent text-[var(--text-secondary)] hover:text-[var(--foreground)]"
          >
            <span className="opacity-70 mr-1">🗣️</span> Voice Chat
          </Button>
          <button 
            onClick={() => setIsDeleteModalOpen(true)}
            className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-red-50 text-[var(--text-muted)] hover:text-red-500 transition-colors ml-2 border border-transparent hover:border-red-100"
            title="Delete List"
          >
            <FaTrash className="text-sm" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-6 border-y border-[var(--border)] mb-10">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Words</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{wordCount}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Learned</span>
          <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{averageProgress}%</span>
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
                <Link 
                  to={`/words/${word.id}`} 
                  key={word.id} 
                  className="grid grid-cols-[minmax(150px,1fr)_minmax(200px,2fr)_minmax(120px,1fr)_minmax(200px,1fr)] gap-4 px-6 py-4 items-center bg-white hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors inline-flex">
                      <PronunciationButton text={word.value} type="word" size="sm" minimal={true} />
                    </div>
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
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <AddWordModal isOpen={isOpen} onClose={onClose} onAddWord={handleAddWord} listName={list.name} />

      {/* Delete List Modal */}
      <Modal isOpen={isDeleteModalOpen} onClose={() => { setIsDeleteModalOpen(false); setDeleteConfirmName(''); }} title="Delete List">
        <div className="p-6 space-y-6">
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-800 font-medium">
              Warning: This action cannot be undone. This will permanently delete the <strong>{list.name}</strong> list and remove all its words from your library.
            </p>
          </div>
          <div className="space-y-3">
            <label className="block text-sm font-medium text-[var(--foreground)]">
              Please type <strong>{list.name}</strong> to confirm.
            </label>
            <input
              type="text"
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 text-sm shadow-sm"
              placeholder={list.name}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
            <Button variant="ghost" onClick={() => { setIsDeleteModalOpen(false); setDeleteConfirmName(''); }} className="text-[var(--text-secondary)]">
              Cancel
            </Button>
            <Button 
              variant="primary" 
              onClick={handleDeleteList}
              disabled={isDeleting || deleteConfirmName !== list.name}
              className="!bg-red-600 !border-red-600 hover:!bg-red-700"
            >
              {isDeleting ? 'Deleting...' : 'Delete this list'}
            </Button>
          </div>
        </div>
      </Modal>

      {isVoiceAgentOpen && list && (
        <VoiceAgent 
          isOpen={isVoiceAgentOpen} 
          onClose={() => setIsVoiceAgentOpen(false)} 
          config={{
            listId: list.id,
            listName: list.name,
            listContext: list.context,
            userLanguages: {
              baseLanguage: userPreferences?.baseLanguage || 'en',
              targetLanguage: userPreferences?.targetLanguage || 'fr',
            }
          }} 
        />
      )}
    </div>
  );
};
