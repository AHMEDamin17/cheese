import { quizAgentService } from '../api/quiz/agent-service';

async function main() {
  try {
    const questions = await quizAgentService.generateQuestions([
      { id: "1", value: "algorithm", meaning: "A set of rules to be followed in calculations or other problem-solving operations" }
    ], "Digital Communications & Social Media Strategy", ["multiple_choice"]);
    
    console.log(JSON.stringify(questions, null, 2));
  } catch (error) {
    console.error("Error:", error);
  }
}

main();
