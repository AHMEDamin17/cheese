import { languageValidationAgent } from './src/agents/language-validation-agent';
import { run } from '@openai/agents';
import './src/agents/config';
import { config } from 'dotenv';
config();

async function runTest() {
  try {
    const result = await run(languageValidationAgent, 'english');
    console.log('Success:', result.finalOutput);
  } catch (error) {
    console.error('Failed:', error);
  }
}
runTest();
