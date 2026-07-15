import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useDisclosure } from '../../hooks/useDisclosure';
import { apiService } from '../../services/api';
import { Template } from '../../types';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { Button } from '../../components/ui/Button';
import { FaBriefcase, FaGraduationCap, FaLaptopCode, FaHeartbeat, FaUtensils, FaBookOpen } from 'react-icons/fa';
import { EmptyState } from '../../components/ui/EmptyState';

const categoryIcons: Record<string, React.ElementType> = {
  'Business': FaBriefcase,
  'Academic': FaGraduationCap,
  'IT': FaLaptopCode,
  'Medical': FaHeartbeat,
  'Culinary': FaUtensils,
  'General': FaBookOpen
};

export const TemplateLibrary: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [customName, setCustomName] = useState('');
  const [isCloning, setIsCloning] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const templatesData = await apiService.getTemplates();
        setTemplates(templatesData);
      } catch (error) {
        toast({ title: 'Error loading templates', status: 'error', duration: 5000, isClosable: true });
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [toast]);

  const handleViewTemplate = async (template: Template) => {
    try {
      const fullTemplate = await apiService.getTemplate(template.id);
      setSelectedTemplate(fullTemplate);
      setCustomName(`${fullTemplate.name}`);
      onOpen();
    } catch {
      toast({ title: 'Error loading template details', status: 'error', duration: 5000, isClosable: true });
    }
  };

  const handleCloneTemplate = async () => {
    if (!selectedTemplate) return;
    setIsCloning(true);
    try {
      const newList = await apiService.cloneTemplate(selectedTemplate.id, customName);
      toast({ title: 'Template cloned successfully!', status: 'success', duration: 3000, isClosable: true });
      onClose();
      navigate(`/lists/${newList.id}`);
    } catch {
      toast({ title: 'Error cloning template', status: 'error', duration: 5000, isClosable: true });
    } finally {
      setIsCloning(false);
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
    <div className="max-w-5xl mx-auto pb-20">
      <ViewHeader
        eyebrow="Templates"
        title="Start from a curated list"
        description="These are starting points. Pick one, and then add, remove, or change words however you like."
      />

      {templates.length === 0 ? (
        <EmptyState
          title="No templates found"
          body="Try adjusting your search terms or filters to discover more vocabulary collections."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template) => {
            const Icon = categoryIcons[template.category] || FaBookOpen;
            
            return (
              <div
                key={template.id}
                onClick={() => handleViewTemplate(template)}
                className="group cursor-pointer flex flex-col bg-white border border-[var(--border)] p-7 rounded-xl hover:border-[var(--border-strong)] hover:shadow-sm transition-all"
              >
                <div className="w-10 h-10 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] mb-5 group-hover:text-[var(--foreground)] transition-colors">
                  <Icon className="text-sm" />
                </div>
                
                <h3 className="font-serif text-[22px] tracking-tight text-[var(--foreground)] line-clamp-1 mb-2">
                  {template.name}
                </h3>
                
                <p className="text-[15px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 mb-8 flex-1">
                  {template.description}
                </p>
                
                <div className="flex items-center text-[13px] font-medium text-[var(--foreground)]">
                  {template.wordCount || 0} words
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={isOpen} onClose={onClose} size="lg" title={selectedTemplate?.name}>
        <div className="p-6">
          <div className="space-y-4 mb-8">
            <p className="text-[15px] leading-relaxed text-[var(--foreground)]">
              {selectedTemplate?.description}
            </p>
            <div className="flex gap-2">
              <span className="px-2.5 py-1 bg-[var(--surface-alt)] border border-[var(--border)] rounded-md text-[12px] font-medium text-[var(--text-secondary)]">
                {selectedTemplate?.wordCount} words
              </span>
              <span className="px-2.5 py-1 bg-[var(--surface-alt)] border border-[var(--border)] rounded-md text-[12px] font-medium text-[var(--text-secondary)]">
                {selectedTemplate?.category}
              </span>
            </div>
          </div>
          
          <div className="flex justify-end gap-3 pt-6 border-t border-[var(--border)]">
            <Button variant="ghost" onClick={onClose} className="font-medium text-[var(--text-secondary)]">
              Cancel
            </Button>
            <Button 
              variant="primary" 
              onClick={handleCloneTemplate} 
              disabled={isCloning}
            >
              {isCloning ? 'Adding...' : 'Add to My Lists'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
