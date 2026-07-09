import OpenAI from 'openai';
import { environment } from './environment';
// @ts-ignore
import { setDefaultOpenAIClient, OpenAIProvider } from '@openai/agents-openai';
// @ts-ignore
import { setTracingDisabled } from '@openai/agents-core';

if (!environment.openaiApiKey) {
  throw new Error('Missing OpenAI API key. Check OPENAI_API_KEY in .env');
}

export const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
export const VISION_MODEL = 'llama-3.2-90b-vision-preview';

// Custom fetch to strip json_schema for Groq compatibility
const customFetch = async (url: RequestInfo, options?: RequestInit): Promise<Response> => {
  if (url.toString().includes('chat/completions') && options && options.body) {
    try {
      console.log('Intercepted fetch:', typeof options.body);
      const bodyStr = typeof options.body === 'string' ? options.body : options.body.toString();
      const body = JSON.parse(bodyStr);
      if (body.response_format?.type === 'json_schema') {
        body.response_format = { type: 'json_object' };
        const messages = body.messages;
        if (messages && messages.length > 0) {
          const lastMsg = messages[messages.length - 1];
          if (typeof lastMsg.content === 'string') {
            lastMsg.content += '\n\nYou must return a valid JSON object matching the requested schema. Do not include any markdown formatting or extra text.';
          }
        }
        options.body = JSON.stringify(body);
      }
    } catch (e) {
      console.log('Error parsing body:', e);
    }
  }
  return fetch(url, options);
};

export const openai = new OpenAI({
  apiKey: environment.openaiApiKey,
  baseURL: environment.openaiBaseUrl,
  fetch: customFetch as any, // Pass custom fetch to OpenAI client
});

// ----------------------------------------------------------------
// Configure @openai/agents to use the Groq client
// and DISABLE tracing so nothing pings api.openai.com
// ----------------------------------------------------------------
try {
    // 2. Give the agents framework our Groq-pointed client
    setDefaultOpenAIClient(openai as any);

  //    redirect it to the Groq equivalent
  const GROQ_MODEL_MAP: Record<string, string> = {
    'gpt-4.1': 'llama-3.3-70b-versatile',
    'gpt-4o': 'llama-3.3-70b-versatile',
    'gpt-4o-mini': 'llama-3.3-70b-versatile',
    'gpt-4-turbo': 'llama-3.3-70b-versatile',
    'gpt-3.5-turbo': 'llama-3.3-70b-versatile',
    'gpt-4o-realtime-preview-2024-12-17': 'llama-3.3-70b-versatile',
    'llama-3.2-90b-vision-preview': 'meta-llama/llama-4-scout-17b-16e-instruct',
    'llama-3.2-11b-vision-preview': 'meta-llama/llama-4-scout-17b-16e-instruct'
  };

  const originalGetModel = OpenAIProvider.prototype.getModel;
  OpenAIProvider.prototype.getModel = async function(modelName?: string) {
    const targetModel = (!modelName || GROQ_MODEL_MAP[modelName])
      ? (GROQ_MODEL_MAP[modelName ?? ''] ?? 'llama-3.3-70b-versatile')
      : modelName;
    return originalGetModel.call(this, targetModel);
  };

} catch (e) {
  console.error('Failed to configure Groq client for agents:', e);
}
