import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDisclosure } from '../../hooks/useDisclosure';
import { useToast } from '../../components/ui/Toast';
import { CreateListModal } from '../../components/CreateListModal';
import { apiService } from '../../services/api';
import { WordList } from '../../types';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FaPlus, FaClock, FaArrowRight } from 'react-icons/fa';

export const Lists: React.FC = () => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const [lists, setLists] = useState<WordList[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLists(await apiService.getLists());
      } catch {
        toast({ title: 'Error fetching lists', status: 'error', duration: 5000 });
      } finally {
        setIsLoading(false);
      }
    })();
  }, [toast]);

  const handleCreateList = async (name: string, description: string, context: string) => {
    try {
      const newList = await apiService.createList({ name, description, context });
      setLists((prev) => [newList, ...prev]);
      toast({ title: 'List created!', status: 'success', duration: 3000 });
      onClose();
    } catch {
      toast({ title: 'Error creating list', status: 'error', duration: 5000 });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-10">
      <ViewHeader
        eyebrow="Your Library"
        title="A small shelf of words, kept by hand."
        description="Each list is a quiet project — words you've chosen to remember, with examples and progress over time. Start a new one, or pick up where you left off."
        action={
          <Button onClick={onOpen} variant="secondary" className="!rounded-lg !bg-[var(--surface-alt)] !border-transparent !text-[var(--text-secondary)]">
            <FaPlus className="text-xs mr-1" />
            Start a new list
          </Button>
        }
      />

      {lists.length === 0 ? (
        <EmptyState
          title="Your library is empty"
          body="Create your first list to start building your vocabulary."
          action={
            <Button onClick={onOpen} variant="primary">
              Create First List
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lists.map((list) => {
            const wordCount = list.wordCount || 0;
            const progress = list.averageProgress || 0;

            // Compute time ago rough string
            let timeAgo = 'Just now';
            if (list.lastReviewedAt) {
              const days = Math.floor((new Date().getTime() - new Date(list.lastReviewedAt).getTime()) / (1000 * 3600 * 24));
              if (days > 0) timeAgo = `${days}d ago`;
              else timeAgo = 'Today';
            }

            return (
              <Link
                key={list.id}
                to={`/lists/${list.id}`}
                className="group flex flex-col p-6 bg-white border border-[var(--border)] rounded-xl hover:border-[var(--border-strong)] hover:shadow-sm transition-all"
              >
                <div className="flex justify-between items-start mb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] line-clamp-1">
                    {list.context || 'General'}
                  </p>
                  <FaArrowRight className="text-xs text-[var(--text-muted)] -rotate-45 group-hover:text-[var(--foreground)] transition-colors" />
                </div>
                
                <h3 className="font-serif text-[22px] tracking-tight text-[var(--foreground)] line-clamp-1 mb-3">
                  {list.name}
                </h3>
                
                <p className="text-[15px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 mb-8 flex-1">
                  {list.description || 'No description provided.'}
                </p>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-[13px] text-[var(--foreground)]">
                    <span className="font-medium">{wordCount} words</span>
                    <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <FaClock className="text-[11px] text-[var(--text-muted)]" /> {timeAgo}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[13px] text-[var(--foreground)]">
                    <span className="font-medium">Learned</span>
                    <span className="font-medium">{progress}%</span>
                  </div>
                  {progress > 0 && <div className="h-0.5 w-full bg-[var(--border)] mt-1 rounded-full overflow-hidden">
                    <div className="h-full bg-[var(--destructive)] rounded-full" style={{ width: `${progress}%` }} />
                  </div>}
                </div>
              </Link>
            );
          })}
          
          <button 
            onClick={onOpen}
            className="flex flex-col p-8 border border-dashed border-[var(--border-strong)] rounded-xl hover:bg-[var(--surface-alt)] transition-colors items-center justify-center text-center gap-4 group min-h-[300px]"
          >
            <div className="w-10 h-10 rounded-full border border-[var(--border)] bg-white flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--foreground)] transition-colors">
              <FaPlus />
            </div>
            <div>
              <h3 className="font-serif text-xl tracking-tight text-[var(--foreground)] mb-2">A new list</h3>
              <p className="text-[15px] text-[var(--text-secondary)]">Start from a curated template, or build your own from scratch.</p>
            </div>
            <span className="text-[13px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors mt-2">Browse templates</span>
          </button>
        </div>
      )}

      <CreateListModal isOpen={isOpen} onClose={onClose} onCreateList={handleCreateList} />
    </div>
  );
};
