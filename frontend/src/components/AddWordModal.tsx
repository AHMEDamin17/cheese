import { useState } from 'react';
import { motion } from 'framer-motion';
import { FaSearch, FaSeedling } from 'react-icons/fa';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

interface AddWordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddWord: (word: string) => Promise<void>;
  listName?: string;
}

export const AddWordModal = ({ isOpen, onClose, onAddWord, listName }: AddWordModalProps) => {
  const [word, setWord] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const toast = useToast();

  const handleSubmit = async () => {
    if (!word.trim()) {
      toast({ title: 'Word is required', status: 'error', duration: 2000 });
      return;
    }
    setIsLoading(true);
    try {
      await onAddWord(word.trim());
      setWord('');
      onClose();
    } catch (error) {
      toast({
        title: 'Failed to add word',
        description: error instanceof Error ? error.message : 'Unknown error',
        status: 'error',
        duration: 2000,
      });
    } finally { 
      setIsLoading(false); 
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { 
      e.preventDefault(); 
      handleSubmit(); 
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <div className="p-6">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-10 h-10 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center shrink-0">
            <FaSearch className="text-[16px] text-[var(--foreground)]" />
          </div>
          <div>
            <h2 className="font-serif text-[20px] tracking-tight text-[var(--foreground)] mb-1">
              Find a Word 🪵
            </h2>
            {listName && (
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                Adding to: {listName}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[var(--foreground)]">
              Word to Add <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="Type any word..."
              value={word}
              onChange={e => setWord(e.target.value)}
              onKeyPress={handleKeyPress}
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[16px] font-medium text-[var(--foreground)] shadow-sm"
              autoFocus
            />
            <p className="text-[12px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              AI will find the definition based on your list's context.
            </p>
          </div>
        </div>

        <div className="flex gap-3 mt-8">
          <Button
            variant="ghost"
            onClick={onClose}
            className="flex-1 font-medium text-[var(--text-secondary)]"
          >
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={handleSubmit}
            disabled={!word.trim() || isLoading}
            className="flex-[2] !bg-[var(--foreground)] !text-[var(--background)] !border-[var(--foreground)] font-medium !rounded-lg justify-center"
          >
            <FaSeedling className="text-xs mr-2" />
            {isLoading ? 'Finding...' : 'Add Word'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
