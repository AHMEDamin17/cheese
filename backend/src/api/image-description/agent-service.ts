import { run } from '@openai/agents';
import { imageAnalysisAgent, contextualImageAgent } from '../../agents';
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
    try {
      const { openai, DEFAULT_MODEL } = await import('../../config/openai');
      let enhancedPrompt = context;
      try {
        const llmResponse = await openai.chat.completions.create({
          model: DEFAULT_MODEL,
          messages: [{
            role: 'user',
            content: `Create a vivid 1-sentence scene description for image generation showing: "${context}". Show typical objects, tools, and activities. Respond with ONLY the scene description, no explanations.`
          }],
          temperature: 0.4,
          max_tokens: 100
        });
        const scene = llmResponse.choices[0]?.message?.content?.trim();
        if (scene) enhancedPrompt = scene;
      } catch (llmErr) {
        console.warn('LLM prompt enhancement failed, using raw context:', llmErr);
      }

      // Use 512x512 for a faster download + encode cycle (vs 1024x1024)
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhancedPrompt)}?width=512&height=512&nologo=true`;
      const imageId = `pollinations_${sessionId}_${Date.now()}`;

      // Fetch server-side with retry on 429 (rate limit) — browser cannot load pollinations URLs directly
      let finalUrl = imageUrl;
      const MAX_RETRIES = 3;
      const RETRY_DELAYS_MS = [2000, 4000, 8000];

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const imgRes = await fetch(imageUrl);

          if (imgRes.status === 429) {
            const waitMs = RETRY_DELAYS_MS[attempt];
            console.warn(`[ImageAgent] 429 rate limit hit. Retrying in ${waitMs / 1000}s... (attempt ${attempt + 1}/${MAX_RETRIES})`);
            await new Promise(resolve => setTimeout(resolve, waitMs));
            continue; // retry
          }

          if (!imgRes.ok) throw new Error(`Pollinations returned ${imgRes.status}`);

          const buffer = await imgRes.arrayBuffer();
          const base64 = Buffer.from(buffer).toString('base64');
          const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
          finalUrl = `data:${contentType};base64,${base64}`;
          console.log(`[ImageAgent] Image encoded successfully (${Math.round(buffer.byteLength / 1024)}KB) on attempt ${attempt + 1}`);
          break; // success — exit loop

        } catch (e) {
          if (attempt === MAX_RETRIES - 1) {
            console.warn('[ImageAgent] All retries exhausted, falling back to raw URL:', e);
          } else {
            console.warn(`[ImageAgent] Fetch error on attempt ${attempt + 1}, retrying:`, e);
          }
        }
      }

      return {
        id: imageId,
        url: finalUrl,
        alt_description: `A detailed scene showing ${context}`,
        description: `AI-generated image depicting ${context}`,
        prompt: enhancedPrompt,
        source: 'dall-e'
      };
    } catch (e) {
      console.error('[ImageAgent] generateAIImage failed:', e);
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent('A detailed scene showing ' + context)}?width=512&height=512&nologo=true`;
      return {
        id: `fallback_${Date.now()}`,
        url: fallbackUrl,
        alt_description: `A detailed scene showing ${context}`,
        description: `AI-generated image depicting ${context}`,
        prompt: context,
        source: 'dall-e'
      };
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

  async analyzeDiscoverPractice(userDescription: string, imageUrl: string, context: string, baseLanguage: string, targetLanguage: string, knownWords: string[]): Promise<import('../../agents/image-analysis-agent/schemas').DiscoverPracticeAnalysisResultType> {
    const analysisPrompt = `Analyze this image and the user's description.

User Description: "${userDescription.trim()}"
Topic Context: ${context}
Base Language: ${baseLanguage}
Target Language: ${targetLanguage}
User's Known Vocabulary Words: ${knownWords.length > 0 ? knownWords.join(', ') : 'None'}

Examine the user's description. Evaluate their writing based on the topic. 
Check if they correctly used any of their "Known Vocabulary Words". If so, list them with a review.
Identify new, advanced, or relevant vocabulary words they used that are NOT in their Known Vocabulary list, or words they *should* have used. 

You MUST respond with ONLY a valid JSON object matching this exact schema:
{
  "feedback": "Overall feedback on their writing and relation to the topic",
  "existing_words_used": [ { "word": "known word from their list used", "review": "how well they used it" } ],
  "new_words": [ { "word": "new word to learn", "meaning": "meaning in base language", "example": "example in target language", "difficulty_level": "basic|intermediate|advanced" } ]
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
    
    return this.parseOutput<import('../../agents/image-analysis-agent/schemas').DiscoverPracticeAnalysisResultType>(analysis.finalOutput);
  }
}

export const imageDescriptionAgentService = new ImageDescriptionAgentService();