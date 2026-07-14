import OpenAI from 'openai';
import { environment } from './environment';
// @ts-ignore
import { setDefaultOpenAIClient, OpenAIProvider } from '@openai/agents-openai';
// @ts-ignore
import { setTracingDisabled } from '@openai/agents-core';

if (!environment.openaiApiKey) {
  throw new Error('Missing OpenAI API key. Check OPENAI_API_KEY in .env');
}

export const DEFAULT_MODEL = 'llama-3.1-8b-instant';
export const VISION_MODEL = 'llama-3.2-90b-vision-preview';

// Custom fetch to strip json_schema for Groq compatibility
const customFetch = async (url: RequestInfo | URL, options?: RequestInit): Promise<Response> => {
  let urlStr = '';
  if (typeof url === 'string') {
    urlStr = url;
  } else if (url instanceof URL) {
    urlStr = url.toString();
  } else if (typeof url === 'object' && 'url' in url) {
    urlStr = (url as any).url;
  } else {
    urlStr = String(url);
  }

  // The body could be in options.body, or if url is a Request it might be url.body
  let reqOptions = options;
  if (!options && typeof url === 'object' && 'text' in url) {
     // we can't easily intercept a native Request object's body without cloning it
     // but OpenAI SDK usually uses options.body
  }

  console.log('customFetch called with url:', urlStr);
  if (urlStr.includes('chat/completions') && reqOptions && reqOptions.body) {
    try {
      const bodyStr = typeof reqOptions.body === 'string' ? reqOptions.body : reqOptions.body.toString();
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
        reqOptions.body = JSON.stringify(body);
      }
    } catch (e) {
      console.log('Error parsing body:', e);
    }
  }
  return fetch(url, reqOptions);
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
    'gpt-4.1': 'llama-3.1-8b-instant',
    'gpt-4o': 'llama-3.1-8b-instant',
    'gpt-4o-mini': 'llama-3.1-8b-instant',
    'gpt-4-turbo': 'llama-3.1-8b-instant',
    'gpt-3.5-turbo': 'llama-3.1-8b-instant',
    'gpt-4o-realtime-preview-2024-12-17': 'llama-3.1-8b-instant',
    'llama-3.2-90b-vision-preview': 'gemma-4-31b',
    'llama-3.2-11b-vision-preview': 'gemma-4-31b'
  };

  const originalGetModel = OpenAIProvider.prototype.getModel;
  OpenAIProvider.prototype.getModel = async function(modelName?: string) {
    const targetModel = (!modelName || GROQ_MODEL_MAP[modelName])
      ? (GROQ_MODEL_MAP[modelName ?? ''] ?? 'llama-3.1-8b-instant')
      : modelName;
    return originalGetModel.call(this, targetModel);
  };

} catch (e) {
  console.error('Failed to configure Groq client for agents:', e);
}
