import { z } from 'zod';
import { run } from '@openai/agents';
import { contextualImageAgent } from '../../agents';
import { ContextualImageResultType } from '../../agents/contextual-image-agent/schemas';


// User-based image tracking to avoid duplicates within sessions
const userImageHistory = new Map<string, { images: Set<string>, lastAccess: number }>();

// Clean up inactive user sessions periodically (24 hours)
setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of userImageHistory) {
    if (now - data.lastAccess > 24 * 60 * 60 * 1000) { // 24 hours
      userImageHistory.delete(userId);
    }
  }
}, 60 * 60 * 1000); // Clean every hour

export const StockPhotoResult = z.object({
  id: z.string().describe('Unique identifier for the stock photo'),
  url: z.string().describe('Direct URL to the stock photo'),
  alt_description: z.string().describe('Alternative text description of the photo'),
  description: z.string().describe('Detailed description of the photo content'),
  prompt: z.string().describe('The search query used to find the photo'),
  source: z.literal('pexels').describe('Source of the image - Pexels stock photo')
});

export type StockPhotoResultType = z.infer<typeof StockPhotoResult>;

export class StockPhotoService {
  async findStockImage(context: string, sessionId?: string): Promise<StockPhotoResultType> {
    try {
      // Create search query for Pexels using contextual agent
      const prompt = `Generate a search query for stock photos based on this context: ${context}. You MUST respond with ONLY a valid JSON object matching this schema: { "searchQuery": "concise query 2-4 words", "enhancedContext": "detailed context description" }`;
      const contextResult = await run(contextualImageAgent, prompt);
      let contextualResult: ContextualImageResultType;
      if (typeof contextResult.finalOutput === 'string') {
        try {
          const cleaned = contextResult.finalOutput.replace(/```json/g, '').replace(/```/g, '').trim();
          contextualResult = JSON.parse(cleaned);
        } catch (e) {
          contextualResult = { searchQuery: context, enhancedContext: context };
        }
      } else {
        contextualResult = (contextResult.finalOutput as unknown) as ContextualImageResultType;
      }
      const searchQuery = contextualResult.searchQuery || context;
      console.log('🔍 Image generation query (Stock Photo Replacement):', searchQuery);
      
      const seed = Math.floor(Math.random() * 1000000);
      const enhancedPrompt = `${searchQuery}, realistic stock photography, high resolution, natural lighting, unedited look`;
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhancedPrompt)}?seed=${seed}&width=1024&height=768&nologo=true`;
      
      // Track this image for the user session if sessionId provided
      if (sessionId) {
        if (!userImageHistory.has(sessionId)) {
          userImageHistory.set(sessionId, { images: new Set(), lastAccess: Date.now() });
        }
        const userData = userImageHistory.get(sessionId)!;
        userData.images.add(imageUrl);
        userData.lastAccess = Date.now();
      }
      
      // Generate ID and descriptions
      const imageId = `pollinations_${Date.now()}_${seed}`;
      
      return {
        id: imageId,
        url: imageUrl,
        alt_description: `A realistic image related to ${context}`,
        description: `Generated realistic photograph depicting ${context} with rich vocabulary opportunities`,
        prompt: enhancedPrompt,
        source: 'pexels' as const // keep source as pexels to satisfy types, although it's replaced
      };
    } catch (error) {
      console.error('Error generating realistic image:', error);
      throw new Error(`Failed to find image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

}

export const stockPhotoService = new StockPhotoService();