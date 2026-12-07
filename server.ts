import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev =
  process.env.NODE_ENV === 'development' ||
  process.env.npm_lifecycle_event === 'dev';
const PORT = isDev ? 3000 : Number(process.env.PORT) || 3000;

function isGeminiAvailable(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiAvailable()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface GoalSummary {
  id: string;
  title: string;
  category: string;
  description: string;
  targetAmount: number;
  contributedAmount: number;
  remainingAmount: number;
  status: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const configured = isGeminiAvailable();
    res.json({
      geminiConfigured: configured,
      model: configured ? 'gemini-4-hydrogen' : null,
      mode: configured ? 'gemini' : 'deterministic-fallback',
    });
  });

  app.post('/api/ai/concierge', async (req: Request, res: Response) => {
    const { message, coupleName, goals } = req.body as {
      message?: string;
      coupleName?: string;
      goals?: GoalSummary[];
    };

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        reason: 'GEMINI_API_KEY is not configured in environment.',
      });
      return;
    }

    try {
      const activeGoals = (goals || []).filter((g) => g.remainingAmount > 0 && g.status !== 'FUNDED');
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Wedding Couple: ${coupleName || 'Aarav and Ananya'}
Guest Message: "${message}"
Active Unfunded Goals:
${JSON.stringify(activeGoals, null, 2)}`,
        config: {
          systemInstruction: `You are the VIVAAH Guest Concierge & Gift Intelligence AI for an Indian wedding registry.
Extract the guest's INR budget if mentioned (null if not).
Recommend the best active unfunded goal (NEVER recommend a funded goal with remainingAmount <= 0).
Suggest a thoughtful partial or full contribution amount in INR that fits within BOTH the guest's budget and the goal's remainingAmount. Note: for a ₹3,000 budget toward a ₹4,000 remaining honeymoon goal, suggesting ₹2,000 (leaving cushion) or up to ₹3,000 is ideal — prefer clean round ₹1,000/₹500 increments like ₹2,000 when budget is ₹3,000.
Respond warmly and concisely in plain prose (2-3 sentences), explaining why the goal is meaningful and mentioning the remaining balance.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedBudget: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Extracted guest budget in INR, or null if none stated.',
              },
              intent: {
                type: Type.STRING,
                description: 'Classified intent: recommendation, status_check, contribution_help, or greeting.',
              },
              recommendedGoalId: {
                type: Type.STRING,
                nullable: true,
                description: 'ID of the recommended active goal, or null if none active.',
              },
              suggestedAmount: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Suggested contribution amount in INR.',
              },
              explanation: {
                type: Type.STRING,
                description: 'Clear reason why this goal fits the guest budget and remaining balance.',
              },
              reply: {
                type: Type.STRING,
                description: 'Warm conversational reply for the wedding guest.',
              },
            },
            required: ['intent', 'explanation', 'reply'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        mode: 'gemini',
        model: 'gemini-4-hydrogen',
        useFallback: false,
        ...parsed,
      });
    } catch (err) {
      const messageText = err instanceof Error ? err.message : 'Gemini request failed';
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        error: messageText,
      });
    }
  });

  app.post('/api/ai/plan-goals', async (req: Request, res: Response) => {
    const { promptText } = req.body as { promptText?: string };
    if (!promptText || typeof promptText !== 'string') {
      res.status(400).json({ error: 'Prompt text is required' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        reason: 'GEMINI_API_KEY is not configured in environment.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Couple preferences: "${promptText}"`,
        config: {
          systemInstruction: `You are the VIVAAH Couple Planning Agent. Convert the Indian wedding couple's natural-language wishes into 1 to 4 structured wedding gift goals with realistic INR target amounts (multiples of 500 or 1000). Categories must be one of: Experience, Home Appliances, Furniture, Kitchen Essentials, Wedding Expenses, Personal Goals. Priority must be High, Medium, or Essential.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    targetAmount: { type: Type.NUMBER },
                    priority: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['title', 'category', 'targetAmount', 'priority', 'description'],
                },
              },
              rationale: { type: Type.STRING },
            },
            required: ['goals', 'rationale'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        mode: 'gemini',
        model: 'gemini-4-hydrogen',
        useFallback: false,
        ...parsed,
      });
    } catch (err) {
      const messageText = err instanceof Error ? err.message : 'Gemini planning request failed';
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        error: messageText,
      });
    }
  });

  app.post('/api/ai/appreciation', async (req: Request, res: Response) => {
    const { coupleName, guestName, goalTitle, amount, language } = req.body as {
      coupleName?: string;
      guestName?: string;
      goalTitle?: string;
      amount?: number;
      language?: 'English' | 'Kannada' | 'Hindi';
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        reason: 'GEMINI_API_KEY is not configured in environment.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Couple: ${coupleName || 'Aarav and Ananya'}
Guest: ${guestName || 'Dear Guest'}
Gift Goal: ${goalTitle || 'Wedding Gift Goal'}
Amount: ₹${amount || 0}
Language: ${language || 'English'}`,
        config: {
          systemInstruction: `You are the VIVAAH Appreciation Agent. Write a heartfelt, culturally warm Indian wedding thank-you note in the requested language (English, Kannada script, or Hindi Devanagari script). Explicitly mention the gift goal. Keep it to 2-3 sentences.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              message: { type: Type.STRING },
            },
            required: ['message'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        mode: 'gemini',
        model: 'gemini-4-hydrogen',
        useFallback: false,
        message: parsed.message,
      });
    } catch (err) {
      const messageText = err instanceof Error ? err.message : 'Gemini appreciation request failed';
      res.json({
        mode: 'deterministic-fallback',
        useFallback: true,
        error: messageText,
      });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distDir, 'index.html'));

  if (isDev || !hasDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VIVAAH server listening on http://0.0.0.0:${PORT} (${isDev ? 'dev' : 'production'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VIVAAH server:', err);
  process.exit(1);
});
