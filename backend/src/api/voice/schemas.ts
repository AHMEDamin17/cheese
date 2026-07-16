import { z } from 'zod';

export const voiceSessionSchema = {
  body: z.object({
    listId: z.string().min(1),
  }),
};

export const voiceChatSchema = {
  body: z.object({
    message: z.string(),
    history: z.array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    ).optional(),
    context: z.record(z.unknown()).optional(),
  }),
};
