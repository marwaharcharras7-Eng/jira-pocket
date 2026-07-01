import 'dotenv/config';
import { callAI } from './dist/lib/ai.mjs';

(async () => {
  try {
    console.log('Calling openrouter with fallback...');
    const result = await callAI({ provider: 'openrouter', messages: [{ role: 'system', content: 'Hello' }, { role: 'user', content: 'Say hi' }] });
    console.log('result', result);
  } catch (e) {
    console.error('error', e);
  }
})();
