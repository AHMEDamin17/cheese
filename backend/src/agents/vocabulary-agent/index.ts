import { Agent } from '@openai/agents';
import { VocabularyResult } from './schemas';
import * as fs from 'fs';
import * as path from 'path';

// Load prompt from markdown file
const promptPath = path.join(__dirname, 'prompt.md');
const promptContent = fs.readFileSync(promptPath, 'utf-8');

import { getCerebrasModel } from '../config';

export const vocabularyAgent = new Agent({
  name: 'Vocabulary Agent',
  instructions: promptContent,
  // outputType: VocabularyResult,
  model: getCerebrasModel('zai-glm-4.7'),
  modelSettings: {
    temperature: 0.8,
    maxTokens: 3000
  }
});

