import { run } from '@openai/agents';
import { similarWordsAgent } from '../agents';

async function main() {
  const prompt = `Find similar words and synonyms for the word "ephemeral" with meaning "lasting for a very short time" in the context of "General". Find words in English with definitions in English.\n\nYou MUST respond with a valid JSON object matching the SimilarWordsResult schema.`;
  try {
    const response = await run(similarWordsAgent, prompt);
    console.log("RAW OUTPUT:");
    console.log(response.finalOutput);
  } catch (error) {
    console.error("Error:", error);
  }
}

main();
