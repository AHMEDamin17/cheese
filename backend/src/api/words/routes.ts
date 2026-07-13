import { Router, Request, Response } from 'express';
import { validate } from 'echt';
import { openaiRateLimiter } from '../../middleware/rateLimiter';
import { WordList } from '../lists/model';
import { Word, IWord } from './model';
import { wordAgentService } from './agent-service';
import mongoose from 'mongoose';
import { getUserLanguages } from '../../utils/getUserLanguages';
import { 
  listIdSchema, 
  addWordSchema, 
  wordIdSchema, 
  wordContextSchema, 
  deleteWordSchema, 
  validateAnswerSchema,
  wordImageSchema
} from './schemas';

const router = Router();

const transformWord = (word: IWord, listId: string) => {
  const context = word.ownedByLists.find(ctx => ctx.listId.toString() === listId);
  return {
    id: word._id.toString(),
    value: word.value,
    meaning: context?.meaning || '',
    learnedPoint: context?.learnedPoint || 0,
    created_at: word.created_at.toISOString(),
    updated_at: word.updated_at.toISOString()
  };
};

router.post('/:listId/words', validate(addWordSchema), async (req, res, next) => {
  try {
    const { listId } = req.params;
    const { word: value, meaning: providedMeaning } = req.body;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.findOne({ _id: listId, userId }).lean();
    if (!list) return res.status(404).json({ message: 'List not found' });

    const definition = providedMeaning?.trim() || await (async () => {
      const { baseLanguage, targetLanguage } = await getUserLanguages(userId);
      return wordAgentService.generateDefinition(value, list.context || '', baseLanguage, targetLanguage);
    })();

    const normalizedValue = value.toLowerCase().trim();
    let word = await Word.findOne({ value: normalizedValue });
    
    if (word) {
      if (word.ownedByLists.some(ctx => ctx.listId.toString() === listId)) {
        return res.status(400).json({ message: 'Word already exists in this list' });
      }
      word.ownedByLists.push({ listId: new mongoose.Types.ObjectId(listId), meaning: definition, learnedPoint: 0 });
      await word.save();
    } else {
      word = await Word.create({
        value: normalizedValue,
        ownedByLists: [{ listId: new mongoose.Types.ObjectId(listId), meaning: definition, learnedPoint: 0 }]
      });
    }

    await WordList.findOneAndUpdate({ _id: listId, userId }, { updated_at: new Date() });
    res.status(201).json({ ...transformWord(word, listId), _id: word._id });
  } catch (error) {
    next(error);
  }
});

router.get('/:listId/words', validate(listIdSchema), async (req, res, next) => {
  try {
    const { listId } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.findOne({ _id: listId, userId }).lean();
    if (!list) return res.status(404).json({ message: 'List not found' });

    const words = await Word.find({ 'ownedByLists.listId': listId }).lean();
    res.json(words.map(word => ({ ...transformWord(word as IWord, listId), _id: word._id })));
  } catch (error) {
    next(error);
  }
});

router.delete('/:listId/words/:wordId', validate(deleteWordSchema), async (req, res, next) => {
  try {
    const { listId, wordId } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.findOne({ _id: listId, userId }).lean();
    if (!list) return res.status(404).json({ message: 'List not found' });

    const word = await Word.findById(wordId);
    if (!word) return res.status(404).json({ message: 'Word not found' });

    word.ownedByLists = word.ownedByLists.filter(ctx => ctx.listId.toString() !== listId);
    
    if (word.ownedByLists.length === 0) {
      await Word.findByIdAndDelete(wordId);
    } else {
      await word.save();
    }

    await WordList.findOneAndUpdate({ _id: listId, userId }, { updated_at: new Date() });
    res.json({ message: 'Word deleted successfully' });
  } catch (error) {
    next(error);
  }
});

router.post('/validate-answer', validate(validateAnswerSchema), async (req: any, res, next) => {
  try {
    const { userAnswer, correctAnswer, context } = req.body;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });
    const { baseLanguage, targetLanguage } = await getUserLanguages(userId);
    const result = await wordAgentService.validateAnswer(userAnswer, correctAnswer, context, baseLanguage, targetLanguage);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/word/:wordId', validate(wordIdSchema), async (req, res, next) => {
  try {
    const { wordId } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const word = await Word.findById(wordId).lean();
    if (!word) return res.status(404).json({ message: 'Word not found' });

    const contexts = (await Promise.all(
      word.ownedByLists.map(async (context) => {
        const list = await WordList.findOne({ _id: context.listId, userId }).lean();
        if (!list) return null;
        return {
          listId: context.listId.toString(),
          listName: list.name,
          listContext: list.context,
          meaning: context.meaning,
          learnedPoint: context.learnedPoint
        };
      })
    )).filter((c): c is NonNullable<typeof c> => c !== null);

    res.json({
      id: word._id.toString(),
      value: word.value,
      contexts,
      created_at: word.created_at.toISOString(),
      updated_at: word.updated_at.toISOString()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/word/:wordId/sentences', validate(wordContextSchema), async (req, res, next) => {
  try {
    const { wordId } = req.params;
    const { contextIndex } = req.body;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const word = await Word.findById(wordId).lean();
    if (!word || contextIndex >= word.ownedByLists.length) {
      return res.status(404).json({ message: 'Word not found or invalid context' });
    }

    const wordContext = word.ownedByLists[contextIndex];
    const list = await WordList.findOne({ _id: wordContext.listId, userId }).lean();
    if (!list) return res.status(404).json({ message: 'Word list not found or unauthorized' });
    const context = list.context || 'General';

    const { baseLanguage, targetLanguage } = await getUserLanguages(userId);
    const sentences = await wordAgentService.generateExamples(word.value, wordContext.meaning, context, baseLanguage, targetLanguage);

    res.json({ examples: sentences });
  } catch (error) {
    next(error);
  }
});

router.post('/word/:wordId/similar', openaiRateLimiter, validate(wordContextSchema), async (req, res, next) => {
  try {
    const { wordId } = req.params;
    const { contextIndex } = req.body;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const word = await Word.findById(wordId).lean();
    if (!word || contextIndex >= word.ownedByLists.length) {
      return res.status(404).json({ message: 'Word not found or invalid context' });
    }

    const wordContext = word.ownedByLists[contextIndex];
    const list = await WordList.findOne({ _id: wordContext.listId, userId }).lean();
    if (!list) return res.status(404).json({ message: 'Word list not found or unauthorized' });
    const context = list.context || 'General';

    const { baseLanguage, targetLanguage } = await getUserLanguages(userId);
    const similarWords = await wordAgentService.generateSimilarWords(word.value, wordContext.meaning, context, baseLanguage, targetLanguage);
    console.log("SIMILAR WORDS API RESPONSE:", JSON.stringify(similarWords, null, 2));

    res.json({
      word: word.value,
      meaning: wordContext.meaning,
      context,
      similar_words: similarWords
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:listId/light-reading', openaiRateLimiter, validate(listIdSchema), async (req, res, next) => {
  try {
    const { listId } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    let words;
    let listContext = 'General';

    if (listId === 'all') {
      const userLists = await WordList.find({ userId }).select('_id').lean();
      const listIds = userLists.map(l => l._id);
      
      words = await Word.aggregate([
        { $match: { 'ownedByLists.listId': { $in: listIds } } },
        { $sample: { size: 15 } }
      ]);
      
      if (words.length === 0) return res.status(400).json({ message: 'No words found in your library' });
      listContext = 'General mixed vocabulary';
    } else {
      words = await Word.find({ 'ownedByLists.listId': listId }).lean();
      const list = await WordList.findOne({ _id: listId, userId }).lean();
      if (!list) return res.status(404).json({ message: 'List not found or unauthorized' });
      if (words.length === 0) return res.status(400).json({ message: 'No words found in this list' });
      listContext = list.context || 'General';
    }

    const { baseLanguage, targetLanguage } = await getUserLanguages(userId);

    const wordsForReading = words.map(word => {
      let wordContext;
      if (listId === 'all') {
        wordContext = word.ownedByLists[0];
      } else {
        wordContext = word.ownedByLists.find((ctx: any) => ctx.listId.toString() === listId);
      }
      return { value: word.value, meaning: wordContext?.meaning || '' };
    });

    const reading = await wordAgentService.generateLightReading(wordsForReading, listContext, baseLanguage, targetLanguage);
    res.json(reading);
  } catch (error) {
    next(error);
  }
});

router.post('/word/:wordId/image', openaiRateLimiter, validate(wordImageSchema), async (req, res, next) => {
  try {
    const { wordId } = req.params;
    const { contextIndex, imageSource } = req.body;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const word = await Word.findById(wordId).lean();
    if (!word || contextIndex >= word.ownedByLists.length) {
      return res.status(404).json({ message: 'Word not found or invalid context' });
    }

    const wordContext = word.ownedByLists[contextIndex];
    const list = await WordList.findOne({ _id: wordContext.listId, userId }).lean();
    const context = list?.context || 'General';

    // A rich descriptive context combining the word and its meaning for image generation
    const visualContext = `The word '${word.value}' meaning '${wordContext.meaning}' in the context of '${context}'`;

    let image;
    if (imageSource === 'ai') {
      const { imageDescriptionAgentService } = await import('../image-description/agent-service');
      image = await imageDescriptionAgentService.generateAIImage(visualContext, userId);
    } else {
      const { stockPhotoService } = await import('../image-description/stock-photo-service');
      image = await stockPhotoService.findStockImage(visualContext, userId);
    }

    res.json({ image });
  } catch (error) {
    next(error);
  }
});

export default router; 