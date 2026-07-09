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

    // Step 2: Create our Groq-compatible OpenAI client
    const OpenAI = (await import('openai')).default;
    const groqClient = new OpenAI({ apiKey, baseURL });

    // Patch global fetch to strip json_schema at the network level
    const originalFetch = global.fetch;
    global.fetch = async (url: any, options: any) => {
      if (url.toString().includes('chat/completions') && options && options.body) {
        try {
          const bodyStr = options.body.toString();
          const body = JSON.parse(bodyStr);
          if (body.response_format?.type === 'json_schema') {
            body.response_format = { type: 'json_object' };
            const messages = body.messages;
            if (messages && messages.length > 0) {
              const lastMsg = messages[messages.length - 1];
              if (typeof lastMsg.content === 'string') {
                lastMsg.content += '\n\nYou must return a valid JSON object.';
              }
            }
            options.body = JSON.stringify(body);
          }
        } catch (e) {
          // ignore parsing errors
        }
      }
      return originalFetch(url, options);
    };

    // Step 3: Register the client so all agents use it
    const { setDefaultOpenAIClient, OpenAIProvider } = await import('@openai/agents-openai') as any;
    setDefaultOpenAIClient(groqClient);

    // Step 4: Intercept model name requests to remap any gpt-* names to Groq
    const GROQ_MODEL_MAP: Record<string, string> = {
      'gpt-4.1':   'llama-3.3-70b-versatile',
      'gpt-4o':    'llama-3.3-70b-versatile',
      'gpt-4o-mini': 'llama-3.3-70b-versatile',
      'gpt-4-turbo': 'llama-3.3-70b-versatile',
      'gpt-3.5-turbo': 'llama-3.3-70b-versatile',
      'llama-3.2-90b-vision-preview': 'meta-llama/llama-4-scout-17b-16e-instruct',
      'llama-3.2-11b-vision-preview': 'meta-llama/llama-4-scout-17b-16e-instruct'
    };
    const originalGetModel = OpenAIProvider.prototype.getModel;
    OpenAIProvider.prototype.getModel = async function(modelName?: string) {
      const target = GROQ_MODEL_MAP[modelName ?? ''] ?? modelName ?? 'llama-3.3-70b-versatile';
      return originalGetModel.call(this, target);
    };

    console.log('[Groq] All agents configured to use Groq (llama-3.3-70b-versatile)');
  } catch (error) {
    console.error('Error configuring Groq agent client:', error);
    process.exit(1);
  }
}
