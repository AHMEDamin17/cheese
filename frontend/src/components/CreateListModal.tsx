import { useState } from 'react';
import { motion } from 'framer-motion';
import { FaLeaf } from 'react-icons/fa';
import { GiTreeBranch } from 'react-icons/gi';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

interface CreateListModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateList: (name: string, description: string, context: string) => Promise<void>;
}

export const CreateListModal = ({ isOpen, onClose, onCreateList }: CreateListModalProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [context, setContext] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const toast = useToast();

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast({ title: 'Name is required', status: 'error', duration: 2000 });
      return;
    }
    setIsLoading(true);
    try {
      await onCreateList(name, description, context);
      onClose();
      setName(''); setDescription(''); setContext('');
    } catch (error) {
      toast({
        title: 'Failed to create list',
        description: error instanceof Error ? error.message : 'Unknown error',
        status: 'error',
        duration: 3000,
      });
    } finally { 
      setIsLoading(false); 
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <div className="p-6">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center shrink-0">
            <GiTreeBranch className="text-xl text-[var(--foreground)]" />
          </div>
          <div>
            <h2 className="font-serif text-[22px] tracking-tight text-[var(--foreground)] mb-1">
              Plant New Word Tree
            </h2>
            <p className="text-[13px] font-medium text-[var(--text-secondary)]">
              Create a vocabulary list to start learning
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[var(--foreground)]">
              Tree Name <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="e.g., Harry Potter Vocabulary"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyPress={handleKeyPress}
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] shadow-sm"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[var(--foreground)]">
              Description <span className="text-[var(--text-muted)] font-normal ml-1">(optional)</span>
            </label>
            <textarea
              placeholder="What's this list about?"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] shadow-sm resize-none"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[var(--foreground)]">
              Context / Topic <span className="text-[var(--text-muted)] font-normal ml-1">(recommended)</span>
            </label>
            <textarea
              placeholder="e.g., Medical Terms, Computer Science..."
              value={context}
              onChange={e => setContext(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] text-[15px] text-[var(--foreground)] shadow-sm resize-none"
              rows={2}
            />
            <div className="mt-2 p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-lg">
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                💡 Context helps AI understand each word's specific meaning. "bank" in <em>Financial Terms</em> means something different than in <em>Geography</em>.
              </p>
            </div>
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
            disabled={isLoading}
            className="flex-[2] !bg-[var(--foreground)] !text-[var(--background)] !border-[var(--foreground)] font-medium !rounded-lg justify-center"
          >
            <FaLeaf className="text-xs mr-2" />
            {isLoading ? 'Planting...' : 'Plant Tree'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
