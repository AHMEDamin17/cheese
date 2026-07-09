import { definitionAgent } from './src/agents/definition-agent';
import { run } from '@openai/agents';
import './src/agents/config';
import { config } from 'dotenv';
config();

async function runTest() {
  try {
    const prompt = `Generate a clear definition for the word "hello" in the context of "greeting". The word is in english and the definition should be in spanish.`;
    const result = await run(definitionAgent, prompt);
    console.log('Success (Parsed Object):', result.finalOutput);
    console.log('Type of finalOutput:', typeof result.finalOutput);
  } catch (error) {
    console.error('Failed:', error);
  }
}
runTest();
