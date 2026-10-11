import { Lumen } from '../src';

async function main() {
  const lumen = new Lumen({
    apiKey: 'local-example-key',
    apiUrl: 'http://localhost:3001',
    debug: true,
  });

  const fakeOpenAI = {
    chat: {
      completions: {
        create: async () => ({
          model: 'gpt-4o-mini',
          usage: {
            prompt_tokens: 10,
            completion_tokens: 5,
            total_tokens: 15,
          },
          choices: [
            { message: { role: 'assistant', content: 'Hello, world!' } },
          ],
        }),
      },
    },
  };

  const client = lumen.wrap(fakeOpenAI);

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: 'Hello' }],
  });

  console.log('LLM response:', response);

  await new Promise((resolve) => setTimeout(resolve, 2000));
  await lumen.stop();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
