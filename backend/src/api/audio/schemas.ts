import { z } from 'zod';

const SUPPORTED_LANGUAGES = ['en', 'tr', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar'] as const;

const languageCode = z.enum(SUPPORTED_LANGUAGES).optional();

export const generateAudioSchema = {
  body: z.object({
    text: z.string().min(1).max(2500),
    voice: z.string().min(1).max(100).optional(),
    language: languageCode,
    speed: z.number().min(0.5).max(2.0).optional(),
  }),
};

export const cacheKeySchema = {
  params: z.object({
    cacheKey: z.string().length(32).regex(/^[a-f0-9]{32}$/),
  }),
};

export const voicesSchema = {
  query: z.object({
    language: languageCode,
  }),
};

export const wordPronunciationSchema = {
  body: z.object({
    word: z.string().min(1).max(100),
    language: languageCode,
    context: z.string().max(500).optional(),
  }),
};

export const sentencePronunciationSchema = {
  body: z.object({
    sentence: z.string().min(1).max(1000),
    language: languageCode,
    speed: z.number().min(0.5).max(2.0).optional(),
  }),
};
