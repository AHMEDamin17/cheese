import { Router, Request, Response } from 'express';
import { validate } from 'echt';
import { WordList, IWordList } from './model';
import { Word } from '../words/model';
import { createListSchema, listParamsSchema, updateListSchema } from './schemas';

const router = Router();

const transform = (list: IWordList) => ({
  id: list._id.toString(),
  name: list.name,
  description: list.description,
  context: list.context,
  created_at: list.created_at.toISOString(),
  updated_at: list.updated_at.toISOString()
});

router.post('/', validate(createListSchema), async (req, res, next) => {
  try {
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.create({ ...req.body, userId });
    res.status(201).json(transform(list));
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const lists = await WordList.find({ userId }).sort({ created_at: -1 }).lean();
    const data = await Promise.all(lists.map(async (list) => {
      const words = await Word.find({ 'ownedByLists.listId': list._id }).lean();
      const contexts = words.map(w => w.ownedByLists.find(c => c.listId.toString() === list._id.toString()));
      const progress = contexts.map(c => c?.learnedPoint || 0);
      
      return {
        ...transform(list),
        wordCount: words.length,
        averageProgress: words.length ? Math.round(progress.reduce((a, b) => a + b, 0) / words.length) : 0,
        masteredWords: progress.filter(p => p >= 80).length
      };
    }));
    res.json(data);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', validate(listParamsSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.findOne({ _id: id, userId }).lean();
    if (!list) return res.status(404).json({ message: 'List not found' });
    
    res.json(transform(list));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', validate(updateListSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const list = await WordList.findOneAndUpdate({ _id: id, userId }, req.body, { new: true, lean: true });
    if (!list) return res.status(404).json({ message: 'List not found' });
    
    res.json(transform(list));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', validate(listParamsSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.headers['user-id'] as string;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const deleted = await WordList.findOneAndDelete({ _id: id, userId });
    if (!deleted) return res.status(404).json({ message: 'List not found' });
    
    // Run sequentially to avoid race conditions of leaving orphans
    await Word.updateMany({ 'ownedByLists.listId': id }, { $pull: { ownedByLists: { listId: id } } });
    await Word.deleteMany({ ownedByLists: { $size: 0 } });
    
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router; 