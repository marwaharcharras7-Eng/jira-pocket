import 'dotenv/config';
import { callAI } from './dist/lib/ai.mjs';

(async () => {
  try {
    console.log('provider', process.env.AI_PROVIDER_DEFAULT ?? 'none', 'GEMINI_API_KEY set', Boolean(process.env.GEMINI_API_KEY));
    const result = await callAI({ provider: 'gemini', messages: [{ role: 'system', content: 'You are a test assistant.' }, { role: 'user', content: 'Please respond with hello.' }] });
    console.log('result', result);
  } catch (e) {
    console.error('error', e);
  }
})();
