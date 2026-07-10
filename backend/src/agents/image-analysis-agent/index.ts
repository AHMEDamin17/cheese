import { Agent } from '@openai/agents';
import { ImageAnalysisResult } from './schemas';
import * as fs from 'fs';
import * as path from 'path';

// Load prompt from markdown file
const promptPath = path.join(__dirname, 'prompt.md');
const promptContent = fs.readFileSync(promptPath, 'utf-8');

import { getCerebrasModel } from '../config';

export const imageAnalysisAgent = new Agent({
  name: 'Image Analysis Agent',
  instructions: promptContent,
  // // outputType: ImageAnalysisResult, // Disabled for Groq compatibility
  model: getCerebrasModel('gemma-4-31b'),
  modelSettings: {
    temperature: 0.7,
    maxTokens: 1500
  }
});
