import { wordAgentService } from './api/words/agent-service';

async function main() {
  try {
    const result = await wordAgentService.generateSimilarWords("ephemeral", "lasting for a very short time", "General", "English", "English");
    console.log("PARSED RESULT:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Error:", error);
  }
}

main();
