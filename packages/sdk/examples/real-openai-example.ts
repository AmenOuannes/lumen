import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import OpenAI from 'openai';
import { Lumen } from '../src';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env') });

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing OPENAI_API_KEY environment variable');
  }

  const lumen = new Lumen({
    apiKey: 'local-example-key',
    apiUrl: 'http://localhost:3001',
    debug: true,
  });

  const openai = lumen.wrap(new OpenAI({ apiKey }));

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: 'Hello, Lumen!' }],
  });

  console.log('LLM response:', response.choices[0]?.message);

  await new Promise((resolve) => setTimeout(resolve, 2000));
  await lumen.stop();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
