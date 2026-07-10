const fs = require('fs');
const path = require('path');

const schemas = {
  "definition-agent": `{"definition": "string"}`,
  "validation-agent": `{"isValid": true, "correction": "string", "explanation": "string"}`,
  "examples-agent": `{"examples": [{"sentence": "string", "translation": "string", "explanation": "string"}]}`,
  "similar-words-agent": `{"similarWords": [{"word": "string", "meaning": "string", "nuance": "string"}]}`,
  "reading-agent": `{"title": "string", "passage": "string", "translation": "string", "wordCount": 123, "difficulty": "string"}`,
  "vocabulary-agent": `{"words": [{"word": "string", "meaning": "string", "example": "string", "difficulty_level": "basic|intermediate|advanced", "context": "string"}]}`,
  "exercise-agent": `{"exercises": [{"word": "string", "type": "multiple_choice", "question": "string", "options": ["string"], "correctAnswer": "string", "explanation": "string"}]}`
};

for (const [agent, schema] of Object.entries(schemas)) {
  const promptPath = path.join(__dirname, 'src', 'agents', agent, 'prompt.md');
  if (fs.existsSync(promptPath)) {
    const content = fs.readFileSync(promptPath, 'utf8');
    if (!content.includes('## Response Format')) {
      const addition = `\n\n## Response Format\nYou MUST respond with a valid JSON object. Do not include any conversational text or markdown formatting outside the JSON object. Use the following schema:\n\`\`\`json\n${schema}\n\`\`\``;
      fs.appendFileSync(promptPath, addition);
      console.log(`Appended to ${agent}`);
    }
  }
}
