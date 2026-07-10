import { run } from '@openai/agents';
import { imageAnalysisAgent, imageGenerationAgent, contextualImageAgent } from '../../agents';
import { ImageGenerationResultType } from '../../agents/image-generation-agent/schemas';
import { ImageAnalysisResultType } from '../../agents/image-analysis-agent/schemas';
import { ContextualImageResultType } from '../../agents/contextual-image-agent/schemas';


export class ImageDescriptionAgentService {
  private staticTopics = [
    'business meetings', 'cooking recipes', 'space exploration', 'medieval history', 'street market',
    'art gallery', 'ocean wildlife', 'mountain hiking', 'city nightlife', 'farm animals',
    'technology trends', 'fashion design', 'sports events', 'music festival', 'library study',
    'beach vacation', 'winter sports', 'garden plants', 'car mechanics', 'hospital care',
    'restaurant dining', 'school classroom', 'airport travel', 'construction site', 'wedding ceremony',
    'scientific research', 'cultural festival', 'fitness gym', 'pet care', 'home renovation',
    'photography studio', 'dance performance', 'board games', 'camping trip', 'coffee shop',
    'weather patterns', 'ancient civilizations', 'modern architecture', 'wildlife safari', 'theater production'
  ];

  getRandomTopics(count: number): string[] {
    const shuffled = [...this.staticTopics].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }



  private parseOutput<T>(output: any): T {
    if (typeof output === 'string') {
      try {
        let jsonStr = output.trim();
        const firstBrace = jsonStr.indexOf('{');
        const lastBrace = jsonStr.lastIndexOf('}');
        const firstBracket = jsonStr.indexOf('[');
        const lastBracket = jsonStr.lastIndexOf(']');
        
        let targetJson = '';
        if (firstBrace !== -1 && lastBrace !== -1) {
          if (firstBracket !== -1 && lastBracket !== -1 && firstBracket < firstBrace && lastBracket > lastBrace) {
            targetJson = jsonStr.substring(firstBracket, lastBracket + 1);
          } else {
            targetJson = jsonStr.substring(firstBrace, lastBrace + 1);
          }
        } else if (firstBracket !== -1 && lastBracket !== -1) {
          targetJson = jsonStr.substring(firstBracket, lastBracket + 1);
        } else {
          targetJson = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
        }

        return JSON.parse(targetJson) as T;
      } catch (e) {
        console.error('JSON Extraction failed in ImageDescriptionAgentService. Raw output was:', output);
        throw new Error('Failed to parse agent response');
      }
    }
    return output as unknown as T;
  }

  async generateContext(): Promise<string> {
    // Add randomness with current time to ensure different results
    const randomSeed = Date.now() + Math.random();
    const randomIndex = Math.floor(randomSeed % this.staticTopics.length);
    const selectedTopic = this.staticTopics[randomIndex];
    
    // Instruct the agent to strictly return JSON since we removed outputType
    const prompt = `Generate a vocabulary learning context similar to "${selectedTopic}" but different. Create a simple, clear topic (2-4 words maximum). Be creative and avoid repeating the same topics. You MUST respond with ONLY a valid JSON object matching this schema: { "searchQuery": "concise query 2-4 words", "enhancedContext": "detailed context description" }`;
    let response;
    try {
      response = await run(contextualImageAgent, prompt);
    } catch (error) {
      console.warn('Agent failed to generate context (e.g. rate limit), falling back to static topic.');
      return selectedTopic;
    }

    let result: ContextualImageResultType;
    try {
      result = this.parseOutput<ContextualImageResultType>(response.finalOutput);
    } catch (e) {
      result = { searchQuery: selectedTopic, enhancedContext: selectedTopic };
    }
    return result.searchQuery || result.enhancedContext || selectedTopic;
  }

  async generateAIImage(context: string, sessionId: string): Promise<ImageGenerationResultType> {
    const imagePrompt = `Generate an AI image for the context "${context}" with session ID ${sessionId}. You MUST respond with ONLY a valid JSON object matching this schema: { "id": "string", "url": "string", "alt_description": "string", "description": "string", "prompt": "string", "source": "dall-e" }`;
    
    try {
      const imageResponse = await run(imageGenerationAgent, imagePrompt);
      return this.parseOutput<ImageGenerationResultType>(imageResponse.finalOutput);
    } catch (e) {
      console.error('Failed to generate or parse AI image. Raw error was:', e);
      
      // Fallback to manually generating the image URL via pollinations if the agent fails
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent('A detailed scene showing ' + context)}?width=1024&height=1024&nologo=true`;
      console.log('Using fallback image URL:', fallbackUrl);
      return {
        id: `fallback_${Date.now()}`,
        url: fallbackUrl,
        alt_description: `A detailed scene showing ${context}`,
        description: `AI-generated image depicting ${context}`,
        prompt: context,
        source: 'pollinations'
      } as unknown as ImageGenerationResultType;
    }
  }

  async analyzeDescription(userDescription: string, imageUrl: string, context: string, baseLanguage: string, targetLanguage: string): Promise<ImageAnalysisResultType> {
    const analysisPrompt = `Analyze this image and user description:

User Description: "${userDescription.trim()}"
Context: ${context}
Base Language: ${baseLanguage}
Target Language: ${targetLanguage}

Examine the image carefully and provide vocabulary improvement suggestions. You MUST respond with ONLY a valid JSON object matching this schema:
{
  "corrected_description": "string",
  "feedback": "string",
  "recommendations": [ { "word": "string", "meaning": "string", "example": "string", "difficulty_level": "basic" | "intermediate" | "advanced" } ],
  "user_strengths": ["string"],
  "missed_concepts": ["string"]
}`;
    
    let finalImageUrl = imageUrl;
    if (imageUrl.startsWith('http')) {
      try {
        const imgRes = await fetch(imageUrl);
        const buffer = await imgRes.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
        finalImageUrl = `data:${contentType};base64,${base64}`;
      } catch (e) {
        console.warn('Failed to fetch image for base64 conversion, falling back to URL', e);
      }
    }

    const analysis = await run(imageAnalysisAgent, [
      { 
        type: 'message',
        role: 'user',
        content: [
          { type: 'input_text', text: analysisPrompt },
          { type: 'input_image', image: finalImageUrl }
        ]
      }
    ]);
    
    return this.parseOutput<ImageAnalysisResultType>(analysis.finalOutput);
  }
}

export const imageDescriptionAgentService = new ImageDescriptionAgentService();