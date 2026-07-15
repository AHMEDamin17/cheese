import React, { useState, useEffect } from 'react';
import { useToast } from '../../components/ui/Toast';
import { apiService } from '../../services/api';
import { ExerciseTypePreferences, UserPreferences } from '../../types';
import { ViewHeader } from '../../components/ui/ViewHeader';
import { FaGlobe, FaBullseye, FaCheck, FaCheckCircle } from 'react-icons/fa';

const exerciseTypeLabels = {
  multiple_choice: 'Multiple choice',
  fill_blank: 'Fill in the blank',
  matching: 'Matching',
  true_false: 'True / False',
  sentence_completion: 'Sentence completion'
};

const exerciseTypeDescriptions = {
  multiple_choice: 'Pick the right answer from four options.',
  fill_blank: 'Type the missing word in a sentence.',
  matching: 'Pair words with their meanings.',
  true_false: 'Decide if a statement is correct.',
  sentence_completion: 'Choose the word that fits best.'
};

export const Settings: React.FC = () => {
  const [preferences, setPreferences] = useState<UserPreferences>({
    exerciseTypes: {
      multiple_choice: true,
      fill_blank: true,
      matching: true,
      true_false: true,
      sentence_completion: true
    },
    baseLanguage: 'en',
    targetLanguage: 'en'
  });
  const [loading, setLoading] = useState(true);
  const [baseLanguageInput, setBaseLanguageInput] = useState('English');
  const [targetLanguageInput, setTargetLanguageInput] = useState('English');
  const toast = useToast();

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const data = await apiService.getPreferences();
      setPreferences(data);
      setBaseLanguageInput(getLanguageDisplayName(data.baseLanguage));
      setTargetLanguageInput(getLanguageDisplayName(data.targetLanguage));
    } catch {
      toast({ title: 'Error loading preferences', status: 'warning', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const getLanguageDisplayName = (code: string): string => {
    const commonLanguages: Record<string, string> = {
      'en': 'English', 'tr': 'Turkish', 'es': 'Spanish', 'de': 'German',
      'fr': 'French', 'it': 'Italian', 'pt': 'Portuguese', 'ru': 'Russian',
      'ja': 'Japanese', 'ko': 'Korean', 'zh': 'Chinese', 'ar': 'Arabic',
      'hi': 'Hindi', 'nl': 'Dutch', 'pl': 'Polish', 'sv': 'Swedish'
    };
    return commonLanguages[code] || code.toUpperCase();
  };

  const handleToggle = async (type: keyof ExerciseTypePreferences) => {
    const newExerciseTypes = { ...preferences.exerciseTypes, [type]: !preferences.exerciseTypes[type] };
    const enabledCount = Object.values(newExerciseTypes).filter(Boolean).length;
    if (enabledCount === 0) {
      toast({ title: 'At least one exercise type must be enabled.', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    const newPrefs = { ...preferences, exerciseTypes: newExerciseTypes };
    setPreferences(newPrefs);
    await savePreferences(newPrefs);
  };

  const savePreferences = async (newPrefs: UserPreferences) => {
    try {
      await apiService.updatePreferences(newPrefs);
    } catch {
      toast({ title: 'Failed to save preferences.', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const handleLanguageBlur = async (type: 'base' | 'target', val: string) => {
    if (!val.trim()) return;
    try {
      const result = await apiService.validateLanguage(val.trim());
      if (result.isValid && result.languageCode) {
        const newPrefs = { ...preferences };
        if (type === 'base') newPrefs.baseLanguage = result.languageCode;
        else newPrefs.targetLanguage = result.languageCode;
        setPreferences(newPrefs);
        await savePreferences(newPrefs);
        if (type === 'base') setBaseLanguageInput(result.standardizedName || val);
        else setTargetLanguageInput(result.standardizedName || val);
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-[720px] mx-auto pb-24">
      <ViewHeader
        eyebrow="Settings"
        title="Your learning preferences"
        description="Tell us which languages you speak and which you're learning, what kind of exercises you enjoy, and how much you'd like to do each day. You can change any of this at any time."
      />

      <div className="space-y-6">
        {/* Languages Card */}
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <div className="text-[var(--text-muted)] text-[10px] w-4 h-4 rounded-full border border-[var(--text-muted)] flex items-center justify-center">
              <FaGlobe />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)]">Languages</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="block text-[15px] font-medium text-[var(--foreground)]">I speak</label>
              <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
                Your native language — translations and explanations appear in this language.
              </p>
              <input
                type="text"
                value={baseLanguageInput}
                onChange={(e) => setBaseLanguageInput(e.target.value)}
                onBlur={(e) => handleLanguageBlur('base', e.target.value)}
                className="w-full mt-2 px-4 py-2 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] text-[15px] text-[var(--foreground)]"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-[15px] font-medium text-[var(--foreground)]">I'm learning</label>
              <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
                The language your new words will be in.
              </p>
              <input
                type="text"
                value={targetLanguageInput}
                onChange={(e) => setTargetLanguageInput(e.target.value)}
                onBlur={(e) => handleLanguageBlur('target', e.target.value)}
                className="w-full mt-2 px-4 py-2 bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] text-[15px] text-[var(--foreground)]"
              />
            </div>
          </div>
        </div>

        {/* Daily Goal Card */}
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <div className="text-[var(--text-muted)] text-[10px] w-4 h-4 rounded-full border border-[var(--text-muted)] flex items-center justify-center">
              <FaBullseye />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)]">Daily Goal</span>
          </div>

          <div className="flex justify-between items-baseline mb-4">
            <div className="font-serif text-[34px] tracking-tight text-[var(--foreground)] flex items-baseline gap-2">
              <input
                type="number"
                min="5"
                max="50"
                value={preferences.dailyGoal || 15}
                onChange={async (e) => {
                  const val = parseInt(e.target.value) || 5;
                  const newPrefs = { ...preferences, dailyGoal: val };
                  setPreferences(newPrefs);
                }}
                onBlur={async () => {
                  await savePreferences(preferences);
                }}
                className="w-20 bg-transparent border-b-2 border-transparent focus:border-[var(--accent)] focus:outline-none text-center"
              />
              <span className="font-sans text-[15px] font-normal text-[var(--foreground)]">words per day</span>
            </div>
            <div className="text-[13px] font-medium text-[var(--foreground)]">5 - 50</div>
          </div>

          <div className="relative w-full h-2 bg-[#1F1B16] rounded-full overflow-hidden mb-6">
            <div 
              className="absolute top-0 left-0 h-full bg-[var(--surface-alt)] transition-all" 
              style={{ width: `${Math.min(100, Math.max(0, ((preferences.dailyGoal || 15) - 5) / 45 * 100))}%` }}
            ></div>
          </div>

          <p className="text-[15px] text-[var(--foreground)]">
            A steady, sustainable pace. Most learners settle around 15.
          </p>
        </div>

        {/* Exercise Types Card */}
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)]">Exercise Types</span>
          </div>
          <p className="text-[15px] text-[var(--foreground)] mb-8">
            Pick the kinds of practice you'd like to see in Learn sessions. You can change this anytime.
          </p>

          <div className="space-y-0 divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {Object.entries(exerciseTypeLabels).map(([type, label]) => {
              const isActive = preferences.exerciseTypes[type as keyof ExerciseTypePreferences];
              return (
                <div key={type} className="flex justify-between items-center py-5">
                  <div className="pr-4">
                    <p className="text-[15px] font-medium text-[var(--foreground)] mb-0.5">{label}</p>
                    <p className="text-[14px] text-[var(--foreground)]">{exerciseTypeDescriptions[type as keyof typeof exerciseTypeDescriptions]}</p>
                  </div>
                  <button 
                    onClick={() => handleToggle(type as keyof ExerciseTypePreferences)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 ${isActive ? 'bg-[#1F1B16]' : 'bg-[var(--surface-alt)] border-[var(--border)]'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isActive ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-8 flex items-center gap-2 text-[14px] text-[var(--foreground)] ml-1">
        <FaCheck className="text-[var(--text-muted)] text-[10px]" /> Preferences are saved automatically.
      </div>
    </div>
  );
};
