import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dedicated audioAi client using v1beta as required by Gemini 3.8 TTS models.
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type AllowedVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
const ALLOWED_VOICES = new Set<AllowedVoice>(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

interface SpeakerLine {
  speaker: string;
  voice: AllowedVoice;
  style: string;
  text: string;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/tts', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const body = req.body as { lines?: unknown };
      if (!Array.isArray(body?.lines) || body.lines.length === 0) {
        return res.status(400).json({ error: 'At least one speech line is required.' });
      }

      // Sanitize and limit to max 2 speakers per gemini-3.8-flash-tts call
      const rawLines = body.lines.slice(0, 2);
      const lines: SpeakerLine[] = [];

      for (const item of rawLines) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const speaker = typeof rec.speaker === 'string' ? rec.speaker.trim().slice(0, 32) : 'Traveler';
        const voiceCandidate = typeof rec.voice === 'string' ? (rec.voice as AllowedVoice) : 'Kore';
        const voice: AllowedVoice = ALLOWED_VOICES.has(voiceCandidate) ? voiceCandidate : 'Kore';
        const style =
          typeof rec.style === 'string'
            ? rec.style.trim().slice(0, 140)
            : 'Warm, grateful, joyful tone';
        const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 260) : '';
        if (text) {
          lines.push({ speaker, voice, style, text });
        }
      }

      if (lines.length === 0) {
        return res.status(400).json({ error: 'No valid speech text provided.' });
      }

      let interaction;

      if (lines.length === 1) {
        const line = lines[0];
        interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: line.text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: line.style,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'en-US',
                voice: line.voice,
              },
            ],
          },
          store: false,
        });
      } else {
        // Multi-speaker expressive dialogue via gemini-3.8-flash-tts
        // Ensure unique speaker names for speech_config.speakers
        const uniqueSpeakers: { speaker: string; voice: AllowedVoice }[] = [];
        const normalizedLines = lines.map((line, idx) => {
          const uniqueName =
            uniqueSpeakers.some((s) => s.speaker === line.speaker)
              ? `${line.speaker} ${idx + 1}`
              : line.speaker;
          uniqueSpeakers.push({ speaker: uniqueName, voice: line.voice });
          return { ...line, speaker: uniqueName };
        });

        interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-tts',
          input: normalizedLines.map((line) => ({
            type: 'text' as const,
            text: `${line.speaker}: ${line.text}`,
            annotations: [
              {
                type: 'speech_metadata' as const,
                speaker: line.speaker,
                style: line.style,
              },
            ],
          })),
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: {
              speakers: uniqueSpeakers,
            },
          },
          store: false,
        });
      }

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({
          error: 'Gemini speech generation did not return audio data.',
        });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate speech.';
      console.error('TTS error:', message);
      return res.status(500).json({ error: message });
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
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Save 10 Lives server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
