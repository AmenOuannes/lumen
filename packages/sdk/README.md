# lumen-sdk

Instrument LLM calls and send usage, latency, cost, and error events to Lumen.

```bash
npm install lumen-sdk
```

```typescript
import { Lumen } from 'lumen-sdk';
import OpenAI from 'openai';

const lumen = new Lumen({ apiKey: 'lmn_...' });
const openai = lumen.wrap(new OpenAI());
```

See the [repository README](https://github.com/AmenOuannes/lumen#readme) for configuration and self-hosting instructions.
