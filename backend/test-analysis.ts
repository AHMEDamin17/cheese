import { imageDescriptionAgentService } from './src/api/image-description/agent-service';
import './src/agents/config';
import { config } from 'dotenv';
config();

async function runTest() {
  try {
    console.log('Testing analyzeDescription...');
    const result = await imageDescriptionAgentService.analyzeDescription(
      'This is a picture of a coding workshop',
      'https://image.pollinations.ai/prompt/coding%20workshop',
      'coding workshop',
      'english',
      'spanish'
    );
    console.log('Success:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Failed with error:', error);
    if (error && (error as any).response) {
      console.error('Response data:', (error as any).response.data);
    }
  }
}

runTest();
