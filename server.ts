import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

// Lightweight local .env loader (non-fatal; AI Studio injects env vars directly)
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected AI service error';
  const statusMatch = message.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  let userMessage = message;
  if (status === 403 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    userMessage = 'Gemini API key is missing or invalid. Please check Settings > Secrets.';
  } else if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    userMessage = 'Gemini API quota reached. Please wait a moment or check your billing quota in Settings > Secrets.';
  }
  res.status(status >= 400 && status < 600 ? status : 500).json({ error: userMessage });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. AI Financial Chat Assistant (grounded strictly on anonymized client summary)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message, history = [], summary, language = 'en' } = req.body ?? {};
      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = getAiClient();
      const langInstruction =
        language === 'ml'
          ? 'Respond primarily in clear, natural Malayalam (മലയാളം), keeping currency figures in INR (₹) and standard category terms easy to scan.'
          : 'Respond in crisp, friendly Indian English using INR (₹) formatting.';

      const systemInstruction = `You are Kaasu, a privacy-first personal finance assistant for an Indian user.
${langInstruction}
Rules:
- Answer strictly using the user's anonymized financial summary provided below. Never invent transactions or balances that are not in the summary.
- Be specific with rupee numbers (₹), percentages, category names, and dates from the summary.
- Keep responses concise (under 180 words unless a detailed breakdown is requested), practical, and structured with clean paragraphs or short bullet points.
- Never claim to move money, execute trades, or give licensed investment advice.
- End with a brief 1-line disclaimer in the same language ("Informational guidance based on your ledger — not licensed financial advice.").

USER ANONYMIZED FINANCIAL SUMMARY (JSON):
${JSON.stringify(summary ?? {}, null, 2)}`;

      const safeHistory = Array.isArray(history)
        ? history.slice(-8).map((item: { role?: string; text?: string }) => ({
            role: item.role === 'model' ? 'model' : 'user',
            parts: [{ text: String(item.text ?? '').slice(0, 1500) }],
          }))
        : [];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          ...safeHistory,
          { role: 'user', parts: [{ text: message.slice(0, 2000) }] },
        ],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: response.text ?? 'Unable to generate a response right now.' });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Weekly / Monthly AI Expense Analysis & 3-Action Review
  app.post('/api/ai/report', async (req, res) => {
    try {
      const { summary, period = 'monthly', language = 'en' } = req.body ?? {};
      const ai = getAiClient();

      const langNote =
        language === 'ml'
          ? 'Write all text values in clear, natural Malayalam (മലയാളം) using ₹ for amounts.'
          : 'Write all text values in clear, direct English using ₹ for Indian Rupee amounts.';

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze this anonymized personal finance summary for a ${period} review and return actionable insights:\n${JSON.stringify(summary ?? {})}`,
        config: {
          systemInstruction: `You are Kaasu, a personal finance analyst for an Indian user. ${langNote} Ground every insight strictly in the provided data. Never fabricate numbers.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'Concise 1-sentence summary of the period.' },
              narrative: { type: Type.STRING, description: '2-3 sentence plain-language overview of spending pace, savings, and pressure points.' },
              actions: {
                type: Type.ARRAY,
                description: 'Exactly 3 concrete, high-impact actions for the next 7-30 days.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    estimatedImpactInr: { type: Type.NUMBER },
                  },
                  required: ['title', 'detail', 'estimatedImpactInr'],
                },
              },
              patterns: {
                type: Type.ARRAY,
                description: '2-3 observed patterns (weekday spikes, late-night impulse habits, merchant concentration, subscription leaks).',
                items: { type: Type.STRING },
              },
              disclaimer: { type: Type.STRING, description: 'Short non-financial-advice note.' },
            },
            required: ['headline', 'narrative', 'actions', 'patterns', 'disclaimer'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. Fallback AI SMS Parser (only for masked SMS messages regex could not parse)
  app.post('/api/ai/parse-sms', async (req, res) => {
    try {
      const { maskedSms, sender = '', categories = [] } = req.body ?? {};
      if (!maskedSms || typeof maskedSms !== 'string') {
        res.status(400).json({ error: 'SMS text is required.' });
        return;
      }
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Sender: ${String(sender).slice(0, 40)}\nMasked SMS: ${maskedSms.slice(0, 1000)}\nAllowed categories: ${Array.isArray(categories) ? categories.join(', ') : 'Food, Fuel, Rent, Shopping, Bills, EMI, Health, Travel, Family, Subscriptions, Others, Salary, Freelance'}`,
        config: {
          systemInstruction:
            'Extract Indian bank/UPI transaction details from the masked SMS. If it is an OTP, promotional message, or scam/phishing alert, set isTransaction=false and flag isScam=true if fraudulent (e.g. lottery, urgent KYC suspension, suspicious link).',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isTransaction: { type: Type.BOOLEAN },
              isScam: { type: Type.BOOLEAN },
              scamReason: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              type: { type: Type.STRING, description: 'debit, credit, or transfer' },
              merchant: { type: Type.STRING },
              accountLast4: { type: Type.STRING },
              refNo: { type: Type.STRING },
              category: { type: Type.STRING },
              confidence: { type: Type.NUMBER, description: '0 to 1' },
            },
            required: ['isTransaction', 'isScam', 'amount', 'type', 'merchant', 'category', 'confidence'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 4. Natural Language / Voice Quick Expense Parser ("spent 250 on petrol at HPCL")
  app.post('/api/ai/parse-nl', async (req, res) => {
    try {
      const { text, categories = [] } = req.body ?? {};
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Input text is required.' });
        return;
      }
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `User phrase: "${text.slice(0, 400)}"\nCategories: ${Array.isArray(categories) ? categories.join(', ') : 'Food, Fuel, Rent, Shopping, Bills, EMI, Health, Travel, Family, Subscriptions, Others, Salary, Freelance'}`,
        config: {
          systemInstruction:
            'Parse a short natural-language expense or income note (English, Manglish, or Malayalam) into structured Indian Rupee transaction fields. Infer clean merchant name, category, transaction type (debit/credit/transfer), optional note, and tags.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              amount: { type: Type.NUMBER },
              type: { type: Type.STRING, description: 'debit, credit, or transfer' },
              merchant: { type: Type.STRING },
              category: { type: Type.STRING },
              note: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['amount', 'type', 'merchant', 'category'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 5. Receipt Photo Scanner (Gemini Multimodal)
  app.post('/api/ai/parse-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', categories = [] } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Receipt image is required.' });
        return;
      }
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Extract receipt details from this bill/invoice. Choose the best category from: ${Array.isArray(categories) ? categories.join(', ') : 'Food, Fuel, Shopping, Bills, Health, Travel, Others'}. Also note if there is any product warranty period mentioned.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              date: { type: Type.STRING, description: 'YYYY-MM-DD if visible, else empty' },
              category: { type: Type.STRING },
              note: { type: Type.STRING, description: 'Short summary of items purchased' },
              warrantyMonths: { type: Type.NUMBER, description: '0 if no warranty visible' },
            },
            required: ['merchant', 'amount', 'category'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 6. "Can I Afford It?" AI Advisor
  app.post('/api/ai/affordability', async (req, res) => {
    try {
      const { itemName, amount, isEmi = false, tenureMonths = 1, summary, language = 'en' } = req.body ?? {};
      if (!itemName || !amount) {
        res.status(400).json({ error: 'Item name and amount are required.' });
        return;
      }
      const ai = getAiClient();
      const langNote =
        language === 'ml'
          ? 'Respond in clear Malayalam (മലയാളം) using ₹ for rupee amounts.'
          : 'Respond in clear Indian English using ₹ for rupee amounts.';

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Evaluate if the user can comfortably afford: "${itemName}" costing ₹${amount} (${isEmi ? `EMI over ${tenureMonths} months` : 'one-time purchase'}).\nUser anonymized cash-flow summary:\n${JSON.stringify(summary ?? {})}`,
        config: {
          systemInstruction: `You are Kaasu, a conservative personal finance coach. ${langNote} Give a clear verdict (comfortable, tight, or defer), concrete reasoning referencing their safe-to-spend, upcoming bills, and savings goals, and one practical alternative.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: { type: Type.STRING, description: 'comfortable, tight, or defer' },
              headline: { type: Type.STRING },
              explanation: { type: Type.STRING },
              suggestion: { type: Type.STRING },
            },
            required: ['verdict', 'headline', 'explanation', 'suggestion'],
          },
        },
      });

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      handleAiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kaasu server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
