import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { openai } from '../../config/openai';
import { getUserLanguages } from '../../utils/getUserLanguages';
import { WordList } from '../lists/model';

const router = Router();

// Rate limiting for voice session creation
const voiceSessionLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 voice sessions per windowMs
  message: {
    error: 'Too many voice session requests. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * POST /api/voice/session
 * Generate ephemeral token for voice agent
 */
router.post('/session',
  voiceSessionLimit,
  [
    body('listId')
      .isString()
      .isLength({ min: 1 })
      .withMessage('List ID is required'),
  ],
  async (req: Request, res: Response) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
      }

      const { listId } = req.body;
      const userId = req.headers['user-id'] as string;

      if (!userId) {
        return res.status(401).json({
          error: 'User ID is required',
        });
      }

      // Get user's language preferences
      const userLanguages = await getUserLanguages(userId);

      // Get the word list to provide context
      const wordList = await WordList.findById(listId);
      if (!wordList) {
        return res.status(404).json({
          error: 'Word list not found',
        });
      }

      // Mock voice session endpoint since we bypassed WebRTC in the POC
      res.json({
        success: true,
        data: {
          clientSecret: 'mock_session_secret_for_free_poc',
          expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          sessionId: 'mock_session_id',
          listContext: {
            listId: wordList._id.toString(),
            listName: wordList.name,
            description: wordList.description,
            context: wordList.context,
          },
          userLanguages: {
            baseLanguage: userLanguages.baseLanguage,
            targetLanguage: userLanguages.targetLanguage,
          }
        },
      });
    } catch (error) {
      console.error('Voice session creation error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      
      res.status(500).json({
        error: 'Failed to create voice session',
        message: errorMessage,
      });
    }
  }
);


/**
 * POST /api/voice/chat
 * Turn-based chat for POC (replaces Realtime API)
 */
router.post('/chat',
  voiceSessionLimit,
  [
    body('message').isString().withMessage('Message is required'),
    body('history').isArray().optional(),
    body('context').isObject().optional()
  ],
  async (req: Request, res: Response) => {
    try {
      const { message, history = [], context } = req.body;
      const userId = req.headers['user-id'] as string;
      
      const systemMessage = `You are a helpful language learning tutor. 
Context: ${context?.listName || 'General vocabulary'}. 
Description: ${context?.description || 'None'}.
Base Language: ${context?.userLanguages?.baseLanguage || 'English'}.
Target Language: ${context?.userLanguages?.targetLanguage || 'English'}.
Keep your answers brief and conversational, suitable for voice synthesis.`;

      // Sanitize history to prevent prompt injection
      const sanitizedHistory = Array.isArray(history)
        ? history
            .filter((msg: any) => msg && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string')
            .map((msg: any) => ({ role: msg.role, content: msg.content }))
        : [];

      const messages = [
        { role: 'system', content: systemMessage },
        ...sanitizedHistory,
        { role: 'user', content: message }
      ];

      const response = await openai.chat.completions.create({
        model: 'llama-3.1-8b-instant', // POC fallback
        messages,
      });

      res.json({
        success: true,
        data: {
          reply: response.choices[0].message.content,
        }
      });
    } catch (error) {
      console.error('Chat error:', error);
      res.status(500).json({ error: 'Failed to get chat response' });
    }
  }
);

export default router;
