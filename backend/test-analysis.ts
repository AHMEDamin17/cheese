import { configureOpenAIAgents } from './src/agents/config';

async function test() {
  await configureOpenAIAgents();
  const { imageDescriptionAgentService } = await import('./src/api/image-description/agent-service');
  try {
    console.log("Testing analyzeDescription with pollinations URL...");
    const result = await imageDescriptionAgentService.analyzeDescription(
      "A person eating an apple",
      "https://image.pollinations.ai/prompt/A%20scene?width=1024&height=1024",
      "eating fruits",
      "English",
      "Spanish"
    );
    console.log("Success:", result);
  } catch (error: any) {
    console.error("Error occurred:", error);
    if (error.response) {
      console.error("Response data:", error.response.data);
    }
  }
}
test();
