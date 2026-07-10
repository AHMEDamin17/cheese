import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface ToastOptions {
  title: string;
  description?: string;
  status?: 'info' | 'success' | 'warning' | 'error';
  duration?: number;
  isClosable?: boolean;
}

interface ToastContextType {
  toast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context.toast;
};

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<(ToastOptions & { id: string })[]>([]);

  const toast = useCallback((options: ToastOptions) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { ...options, id }]);
    
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, options.duration || 3000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
              className={`pointer-events-auto p-4 rounded-xl shadow-lg border backdrop-blur-md flex justify-between items-start ${
                t.status === 'success' ? 'bg-green-50/90 border-green-200 text-green-800' :
                t.status === 'error' ? 'bg-red-50/90 border-red-200 text-red-800' :
                t.status === 'warning' ? 'bg-amber-50/90 border-amber-200 text-amber-800' :
                'bg-[var(--surface)]/90 border-[var(--border)] text-[var(--foreground)]'
              }`}
            >
              <div className="flex-1 pr-4">
                <h4 className="font-semibold text-[14px] leading-tight mb-1">{t.title}</h4>
                {t.description && <p className="text-[13px] opacity-90">{t.description}</p>}
              </div>
              {t.isClosable !== false && (
                <button 
                  onClick={() => removeToast(t.id)}
                  className="shrink-0 text-current opacity-50 hover:opacity-100 transition-opacity"
                >
                  ✕
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
