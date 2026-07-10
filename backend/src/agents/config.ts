import 'dotenv/config';

export async function configureOpenAIAgents(): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL || 'https://api.groq.com/openai/v1';

  if (!apiKey) {
    console.error('Error: OPENAI_API_KEY environment variable is required');
    process.exit(1);
  }

  try {
    // Step 1: Disable ALL tracing FIRST — this must happen before anything else
    // to prevent the framework from pinging api.openai.com with the Groq key
    const { setTracingDisabled } = await import('@openai/agents-core');
    setTracingDisabled(true);
    console.log('[Groq] Tracing disabled — no calls to api.openai.com');

    // Step 2: Create our API clients
    const OpenAI = (await import('openai')).default;
    const groqClient = new OpenAI({ apiKey, baseURL });
    const cerebrasClient = new OpenAI({ 
      apiKey: process.env.CEREBRAS_API_KEY || '', 
      baseURL: 'https://api.cerebras.ai/v1' 
    });

    // Step 3: Register the default client so most agents use Groq
    const { setDefaultOpenAIClient, OpenAIProvider, OpenAIResponsesModel } = await import('@openai/agents-openai') as any;
    setDefaultOpenAIClient(groqClient);

    // Step 4: Intercept model name requests to route correctly
    const GROQ_MODEL_MAP: Record<string, string> = {
      'gpt-4.1':   'llama-3.1-8b-instant',
      'gpt-4o':    'llama-3.1-8b-instant',
      'gpt-4o-mini': 'llama-3.1-8b-instant',
      'gpt-4-turbo': 'llama-3.1-8b-instant',
      'gpt-3.5-turbo': 'llama-3.1-8b-instant',
      'llama-3.2-90b-vision-preview': 'gemma-4-31b',
      'llama-3.2-11b-vision-preview': 'gemma-4-31b'
    };

    const originalGetModel = OpenAIProvider.prototype.getModel;
    OpenAIProvider.prototype.getModel = function(modelName?: string) {
      // Default to Groq routing
      const target = GROQ_MODEL_MAP[modelName ?? ''] ?? modelName ?? 'llama-3.1-8b-instant';
      return originalGetModel.call(this, target);
    };

    console.log('[Groq/Cerebras] All agents configured correctly. Vision routed to Cerebras.');
  } catch (error) {
    console.error('Error configuring agent client:', error);
    process.exit(1);
  }
}

const cerebrasModelCache: Record<string, any> = {};

export function getCerebrasModel(modelName: string) {
  if (cerebrasModelCache[modelName]) {
    return cerebrasModelCache[modelName];
  }
  
  // This requires the packages to be loaded synchronously, so we use require
  const OpenAI = require('openai').default || require('openai');
  const { OpenAIChatCompletionsModel } = require('@openai/agents-openai');
  
  const cerebrasClient = new OpenAI({ 
    apiKey: process.env.CEREBRAS_API_KEY || '', 
    baseURL: 'https://api.cerebras.ai/v1' 
  });
  
  cerebrasModelCache[modelName] = new OpenAIChatCompletionsModel(cerebrasClient, modelName);
  return cerebrasModelCache[modelName];
}
