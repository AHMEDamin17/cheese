import { config } from 'dotenv';
config();

// disable tracing first
process.env.OPENAI_AGENTS_DISABLE_TRACING = 'true';

import { configureOpenAIAgents } from './src/agents/config';
import { ImageDescriptionAgentService } from './src/api/image-description/agent-service';

async function test() {
  await configureOpenAIAgents();
  const service = new ImageDescriptionAgentService();
  console.log('Testing generateContext concurrently...');
  try {
    const start = Date.now();
    const suggestions = await Promise.all(
      Array(5).fill(null).map(() => service.generateContext())
    );
    console.log('Success:', suggestions);
    console.log('Time taken:', Date.now() - start, 'ms');
  } catch (e) {
    console.error('Error in concurrent:', e);
  }
}

test();
