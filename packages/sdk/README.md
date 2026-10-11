# lumen-sdk

Instrument LLM calls and send usage, latency, cost, and error events to Lumen.

The SDK supports OpenAI, Anthropic, and the modern `@google/genai` client.

```bash
npm install lumen-sdk
```

```typescript
import { Lumen } from 'lumen-sdk';
import OpenAI from 'openai';

const lumen = new Lumen({ apiKey: 'lmn_...' });
const openai = lumen.wrap(new OpenAI());
```

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { Lumen } from 'lumen-sdk';

const lumen = new Lumen({ apiKey: 'lmn_...' });
const anthropic = lumen.wrap(new Anthropic());
await anthropic.messages.create({
  model: 'claude-3-5-sonnet',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'Hello' }],
});
```

```typescript
import { GoogleGenAI } from '@google/genai';
import { Lumen } from 'lumen-sdk';

const lumen = new Lumen({ apiKey: 'lmn_...' });
const google = lumen.wrap(
  new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }),
);
await google.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: 'Hello',
});
```

Known model pricing is included for supported model families. Unknown models are tracked with
zero computed cost instead of blocking the provider call.

See the [repository README](https://github.com/AmenOuannes/lumen#readme) for configuration and self-hosting instructions.
