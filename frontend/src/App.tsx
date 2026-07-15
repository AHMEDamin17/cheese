import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import { AnimatePresence, motion } from 'framer-motion';

import { Lists } from './features/vocabulary/Lists';
import { ListDetail } from './features/vocabulary/ListDetail';
import { Learn } from './features/learn/Learn';
import { Quiz } from './features/learn/Quiz';
import { TemplateLibrary } from './features/core/TemplateLibrary';
import { WordDetailPage } from './features/vocabulary/WordDetail';
import { Settings } from './features/core/Settings';
import { ImageDescription } from './features/vision/ImageDescription';
import { GetNewWords } from './features/vocabulary/GetNewWords';
import { WordLearningSession } from './features/learn/WordLearningSession';
import { DiscoverImagePractice } from './features/vision/DiscoverImagePractice';
import { ReadingPage } from './features/core/ReadingPage';
import { VoiceChat } from './features/voice/VoiceChat';
import { AppHeader } from './components/AppHeader';
import { Sidebar } from './components/Sidebar';
import './styles/globals.css';

const pageVariants = {
  initial: { opacity: 0 },
  in: { opacity: 1 },
  out: { opacity: 0 },
};

const pageTransition = {
  type: 'tween',
  ease: 'easeInOut',
  duration: 0.2,
};

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial="initial"
        animate="in"
        exit="out"
        variants={pageVariants}
        transition={pageTransition}
        className="w-full"
      >
        <Routes location={location}>
          <Route path="/" element={<Navigate to="/lists" replace />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/lists/:id" element={<ListDetail />} />
          <Route path="/learn/:id" element={<Learn />} />
          <Route path="/quiz/:id" element={<Quiz />} />
          <Route path="/templates" element={<TemplateLibrary />} />
          <Route path="/words/:wordId" element={<WordDetailPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/describe" element={<ImageDescription />} />
          <Route path="/learn-new-words" element={<GetNewWords />} />
          <Route path="/learn-new-words/session" element={<WordLearningSession />} />
          <Route path="/learn-new-words/image-practice" element={<DiscoverImagePractice />} />
          <Route path="/reading/:listId" element={<ReadingPage />} />
          <Route path="/voice-chat/:listId" element={<VoiceChat />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

function App() {
  return (
    <ToastProvider>
      <Router>
        <div className="flex flex-col min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)]">
          <AppHeader />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <main className="flex-1 overflow-y-auto overflow-x-hidden">
              <div className="w-full py-10 md:py-14 px-6 md:px-10">
                <AnimatedRoutes />
              </div>
            </main>
          </div>
        </div>
      </Router>
    </ToastProvider>
  );
}

export default App;
