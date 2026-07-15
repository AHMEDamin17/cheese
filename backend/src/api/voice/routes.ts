import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { openai } from '../../config/openai';
import { getUserLanguages } from '../../utils/getUserLanguages';
import { getLanguageName } from '../../config/languages';
import { WordList } from '../lists/model';
import { Word } from '../words/model';
import mongoose from 'mongoose';
import { AccessToken, RoomServiceClient, AgentDispatchClient } from 'livekit-server-sdk';

const router = Router();

const LIVEKIT_URL = process.env.LIVEKIT_URL || 'wss://wood-3gd3kniy.livekit.cloud';
const roomServiceClient = new RoomServiceClient(
  LIVEKIT_URL,
  process.env.LIVEKIT_API_KEY || '',
  process.env.LIVEKIT_API_SECRET || ''
);
const dispatchClient = new AgentDispatchClient(
  LIVEKIT_URL,
  process.env.LIVEKIT_API_KEY || '',
  process.env.LIVEKIT_API_SECRET || ''
);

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
 * Resolve the calling user id from the request header.
 * Always returns a non-empty string (falls back to 'anonymous').
 */
function resolveUserId(req: Request): string {
  const userId = req.headers['user-id'];
  if (Array.isArray(userId)) return userId[0] || 'anonymous';
  return userId || 'anonymous';
}

/**
 * Shared helper: add (or update) a target-language word for a given list.
 * Dedupes the word-add logic that previously existed twice (tool-call path
 * + leaked-function path).
 */
async function addWordToList(listId: string, word: string, meaning: string): Promise<void> {
  const normalizedValue = word.toLowerCase().trim();
  const listObjectId = new mongoose.Types.ObjectId(listId);
  const wordDoc = await Word.findOne({ value: normalizedValue });

  if (wordDoc) {
    if (!wordDoc.ownedByLists.some(ctx => ctx.listId.toString() === listId)) {
      wordDoc.ownedByLists.push({ listId: listObjectId, meaning, learnedPoint: 0 });
      await wordDoc.save();
    }
  } else {
    await Word.create({
      value: normalizedValue,
      ownedByLists: [{ listId: listObjectId, meaning, learnedPoint: 0 }],
    });
  }
}


/**
 * POST /api/voice/session
 * Mock voice session endpoint retained for POC/legacy clients.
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
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array(),
        });
      }

      const { listId } = req.body;
      const userId = resolveUserId(req);

      if (!userId || userId === 'anonymous') {
        return res.status(401).json({
          error: 'User ID is required',
        });
      }

      const userLanguages = await getUserLanguages(userId);

      const wordList = await WordList.findById(listId);
      if (!wordList) {
        return res.status(404).json({
          error: 'Word list not found',
        });
      }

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
 * GET /api/voice/token
 * Generate LiveKit access token for the multimodal voice agent.
 */
router.get('/token', async (req: Request, res: Response) => {
  try {
    const listId = req.query.listId as string;
    const userId = resolveUserId(req);

    if (!listId) {
      return res.status(400).json({ error: 'List ID is required' });
    }
    if (!userId || userId === 'anonymous') {
      return res.status(401).json({ error: 'User ID is required' });
    }

    const { LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
    if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
      return res.status(500).json({ error: 'LiveKit credentials not configured' });
    }

    // Get user's language preferences
    const userLanguages = await getUserLanguages(userId);

    // Get list context
    const wordList = await WordList.findById(listId);
    if (!wordList) {
      return res.status(404).json({ error: 'Word list not found' });
    }

    // Normalize to full language NAMES so the agent's greeting templates match.
    const targetLanguageName = getLanguageName(userLanguages.targetLanguage);
    const baseLanguageName = getLanguageName(userLanguages.baseLanguage);

    // Stable room per (user, list) so re-opening the same conversation reuses
    // a (possibly still-warm) room instead of cold-starting a new one.
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const safeListId = String(listId).replace(/[^a-zA-Z0-9_-]/g, '');
    const roomName = `room-${safeUserId}-${safeListId}`;
    const participantIdentity = `user-${safeUserId}`;

    const metadata = JSON.stringify({
      targetLanguage: targetLanguageName,
      baseLanguage: baseLanguageName,
      context: wordList.context || wordList.description || wordList.name
    });

    // Create the room BEFORE dispatching the agent
    try {
      await roomServiceClient.createRoom({
        name: roomName,
        emptyTimeout: 10 * 60, // 10 minutes timeout
        maxParticipants: 0,
      });
      console.log(`[Voice] ✅ Room created: ${roomName}`);
    } catch (roomErr: any) {
      if (!roomErr.message?.includes('already exists') && roomErr.code !== 409) {
        console.error('[Voice] Failed to create room:', roomErr);
        return res.status(500).json({ error: 'Failed to create voice room' });
      }
      console.log(`[Voice] Room already exists: ${roomName} (fine)`);
    }

    // Dispatch agent AFTER the room exists (metadata travels with the dispatch)
    try {
      const dispatch = await dispatchClient.createDispatch(roomName, 'voice-tutor', { metadata });
      console.log(`[Voice] ✅ Agent dispatched: id=${dispatch.id}, state=${dispatch.state}`);
    } catch (dispatchErr: any) {
      console.error('[Voice] ❌ Failed to dispatch agent:', dispatchErr?.message || dispatchErr);
      return res.status(503).json({
        error: 'Agent is not available. Please try again in a few seconds.',
        detail: 'The voice agent worker is not running or could not be dispatched.'
      });
    }

    const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: participantIdentity,
      metadata: metadata
    });

    at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });

    res.json({
      token: await at.toJwt(),
      roomName: roomName
    });
  } catch (error) {
    console.error('Failed to generate LiveKit token:', error);
    res.status(500).json({ error: 'Failed to generate token' });
  }
});


/**
 * POST /api/voice/chat
 * Turn-based chat (POC). Replaced by the multimodal agent for the main flow.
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
      const userId = resolveUserId(req);
      if (!userId || userId === 'anonymous') {
        return res.status(401).json({ error: 'User ID is required' });
      }

      let wordsContext = '';
      if (context?.listId) {
        const words = await Word.find({
          ownedByLists: { $elemMatch: { listId: context.listId } }
        });

        if (words && words.length > 0) {
          const wordsList = words.map(w => {
            const listContext = w.ownedByLists.find((ctx: any) => ctx.listId.toString() === context.listId);
            return `- ${w.value} ${listContext?.meaning ? '(' + listContext.meaning + ')' : ''}`;
          }).join('\n');
          wordsContext = `\nThe vocabulary words in this list are:\n${wordsList}\n\nYou should act as a conversation partner and language tutor. Try to naturally weave these vocabulary words into the conversation, ask questions that encourage the user to use them, and gently correct their usage if appropriate.`;
        }
      }

      const targetLang = context?.userLanguages?.targetLanguage || 'English';
      const baseLang = context?.userLanguages?.baseLanguage || 'English';

      const systemMessage = `You are a helpful language learning tutor.
Context: ${context?.listName || 'General vocabulary'}.
Description: ${context?.description || 'None'}.
Base Language: ${baseLang}.
CRITICAL RULES:
1. You MUST formulate your conversational response ONLY in the Target Language (${targetLang}).
2. Focus your conversation heavily on the provided vocabulary words. Ask questions that encourage the user to practice them.
3. If the user has demonstrated understanding of the current words or completed practicing them, you MUST proactively introduce NEW, related words.
4. Whenever you introduce a new word that is NOT in the vocabulary list, you MUST explicitly ask the user: "Shall I add [word] to your vocabulary list?". Do this via NORMAL conversational text. DO NOT use a tool call or function to ask this question. Only use the \`add_word_to_list\` tool AFTER the user explicitly answers "yes".
5. Keep your answers brief, natural, and conversational. Do not use markdown formatting or special characters in the spoken text.
6. TRANSLATION FORMAT: After writing your conversational response in ${targetLang}, you MUST provide an English (${baseLang}) translation of what you just said. Separate your target language response and your translation using exactly three dashes "---" on a new line.

Example response:
Bonjour, comment allez-vous aujourd'hui ? Voulez-vous que j'ajoute le mot "digital" à votre liste ?
---
Hello, how are you today? Shall I add the word "digital" to your list?`;

      // Sanitize history to prevent prompt injection
      const sanitizedHistory = Array.isArray(history)
        ? history
            .filter((msg: any) => msg && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string')
            .map((msg: any) => ({ role: msg.role, content: msg.content }))
        : [];

      const messages: any[] = [
        { role: 'system', content: systemMessage },
        ...sanitizedHistory,
        { role: 'user', content: message }
      ];

      const tools = [
        {
          type: 'function',
          function: {
            name: 'add_word_to_list',
            description: 'Adds a new word to the user\'s current vocabulary list. Call this ONLY AFTER asking the user and receiving their explicit permission (e.g. they say "Yes" or "Please add it").',
            parameters: {
              type: 'object',
              properties: {
                word: { type: 'string', description: `The new vocabulary word in ${targetLang}` },
                meaning: { type: 'string', description: `The meaning of the word in ${baseLang}` }
              },
              required: ['word', 'meaning']
            }
          }
        }
      ];

      let response = await openai.chat.completions.create({
        model: 'llama-3.1-8b-instant', // POC fallback
        messages,
        tools: tools as any,
        tool_choice: 'auto'
      });

      let responseMessage = response.choices[0].message;

      // Handle tool calls
      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        messages.push(responseMessage); // append assistant's tool call message

        for (const toolCall of responseMessage.tool_calls) {
          if (toolCall.function.name === 'add_word_to_list') {
            try {
              const args = JSON.parse(toolCall.function.arguments);
              const listIdStr = context?.listId;

              if (listIdStr && args.word && args.meaning) {
                await addWordToList(listIdStr, args.word, args.meaning);
                messages.push({
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({ success: true, message: `Word '${args.word}' successfully added to list.` })
                });
              } else {
                messages.push({
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({ success: false, message: 'Missing listId, word, or meaning.' })
                });
              }
            } catch (err) {
              console.error('Tool call error:', err);
              messages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: JSON.stringify({ success: false, error: 'Internal error executing tool' })
              });
            }
          }
        }

        // Second call to get the final spoken response after tool execution
        response = await openai.chat.completions.create({
          model: 'llama-3.1-8b-instant',
          messages,
          tools: tools as any
        });

        responseMessage = response.choices[0].message;
      }

      let finalContent = responseMessage.content || '';

      // Some LLM providers leak tool calls directly into the content string.
      // Format: Function=add_word_to_list>{"word": "...", "meaning": "..."}</function>
      const leakedFunctionMatch = finalContent.match(/Function=([a-zA-Z0-9_]+)>(\{.*?\})<\/function>/s);
      if (leakedFunctionMatch) {
        const [fullMatch, funcName, argsStr] = leakedFunctionMatch;
        finalContent = finalContent.replace(fullMatch, '').trim(); // Remove it from spoken text

        if (funcName === 'add_word_to_list') {
          try {
            const args = JSON.parse(argsStr);
            const listIdStr = context?.listId;
            if (listIdStr && args.word && args.meaning) {
              await addWordToList(listIdStr, args.word, args.meaning);
            }
          } catch (err) {
            console.error('Failed to parse or execute leaked tool call:', err);
          }
        }
      }

      let reply = finalContent;
      let translation = undefined;

      // Extract translation if separated by ---
      const parts = finalContent.split('\n---\n');
      if (parts.length >= 2) {
        reply = parts[0].trim();
        translation = parts[1].trim();
      } else {
        // Fallback if the LLM uses a different separator or just puts it at the end
        const fallbackParts = finalContent.split('---');
        if (fallbackParts.length >= 2) {
          reply = fallbackParts[0].trim();
          translation = fallbackParts[1].trim();
        }
      }

      res.json({
        success: true,
        data: {
          reply: reply,
          translation: translation,
          targetLanguage: targetLang
        }
      });
    } catch (error) {
      console.error('Chat error:', error);
      res.status(500).json({ error: 'Failed to get chat response' });
    }
  }
);

export default router;
