import { decode, encode } from 'npm:base64-arraybuffer@1.0.2';
// @deno-types="npm:@types/ws@8.18.2"
import WebSocket from 'npm:ws@8.23.1';
import { audioTypes, isLatinText, isRecord } from './analysis.ts';

type ChatMessage = { role: 'system' | 'user'; content: string };
type AudioExtension = keyof typeof audioTypes;
const endpoint = 'https://api.openai.com/v1';

function apiKey() {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) throw new Error('OPENAI_API_KEY is missing.');
  return key;
}

async function openAI(path: string, body: unknown, timeoutMs: number): Promise<unknown> {
  const headers = new Headers({ Authorization: `Bearer ${apiKey()}` });
  if (!(body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${endpoint}/${path}`, {
    method: 'POST',
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) throw new Error(`OpenAI returned HTTP ${response.status} (${response.headers.get('x-request-id') ?? 'no request ID'}).`);
  return await response.json();
}

export async function completeJSON(name: string, schema: object, messages: ChatMessage[], maxTokens: number): Promise<unknown> {
  const completion = await openAI('chat/completions', {
    model: Deno.env.get('OPENAI_TEXT_MODEL') || 'gpt-5.4-mini',
    messages,
    max_completion_tokens: maxTokens,
    store: false,
    response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
  }, 30_000);

  if (isRecord(completion) && Array.isArray(completion.choices)) {
    const choice: unknown = completion.choices[0];
    if (isRecord(choice) && choice.finish_reason === 'stop' && isRecord(choice.message) && typeof choice.message.content === 'string') {
      return JSON.parse(choice.message.content);
    }
  }
  throw new Error('OpenAI produced no completed response.');
}

export async function transcribeRecording(base64: string, extension: AudioExtension) {
  const data = new FormData();
  data.append('model', 'gpt-transcribe');
  data.append('response_format', 'json');
  data.append('languages[]', 'en');
  data.append('prompt', 'An English dream journal recording. Transcribe the speaker’s words faithfully.');
  data.append('file', new Blob([decode(base64)], { type: audioTypes[extension] }), `dream.${extension}`);

  const response = await openAI('audio/transcriptions', data, 45_000);
  if (!isRecord(response) || typeof response.text !== 'string') throw new Error('OpenAI produced no transcription.');
  const transcript = response.text.trim();
  const containsOtherLanguage = Array.isArray(response.languages) && response.languages.some((language: unknown) =>
    isRecord(language) && language.code !== 'en' && language.code !== 'eng'
  );
  if (transcript && (containsOtherLanguage || !isLatinText(transcript))) return undefined;

  return { transcript, language: 'en' as const };
}

export async function generateImage(prompt: string, userId: string) {
  const response = await openAI('images/generations', {
    model: Deno.env.get('OPENAI_IMAGE_MODEL') || 'gpt-image-2.6-flare',
    prompt,
    size: '1536x1024',
    quality: 'low',
    output_format: 'jpeg',
    output_compression: 82,
    safety_identifier: userId,
  }, 65_000);
  const image: unknown = isRecord(response) && Array.isArray(response.data) ? response.data[0] : undefined;
  if (!isRecord(image) || typeof image.b64_json !== 'string') throw new Error('OpenAI produced no image.');
  return decode(image.b64_json);
}

function packWav(chunks: Uint8Array[]) {
  const length = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
  const buffer = new ArrayBuffer(44 + length);
  const bytes = new Uint8Array(buffer);
  const header = new DataView(buffer);
  const text = new TextEncoder();
  bytes.set(text.encode('RIFF'), 0);
  header.setUint32(4, 36 + length, true);
  bytes.set(text.encode('WAVEfmt '), 8);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // Uncompressed PCM
  header.setUint16(22, 1, true); // Mono
  header.setUint32(24, 24_000, true);
  header.setUint32(28, 48_000, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  bytes.set(text.encode('data'), 36);
  header.setUint32(40, length, true);

  let offset = 44;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return encode(buffer);
}

function speechWords(text: string) {
  return text.toLowerCase().match(/[a-z]+/g)?.join(' ');
}

export function synthesizeSpeech(message: string, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Speech generation was canceled.'));
      return;
    }
    const socket = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini', {
      headers: { Authorization: `Bearer ${apiKey()}` },
      maxPayload: 1024 * 1024,
      perMessageDeflate: false,
    });
    const chunks: Uint8Array[] = [];
    const timer = setTimeout(() => stop('Speech generation timed out.'), 12_000);
    const send = (event: object) => socket.send(JSON.stringify(event));
    let spoken = '';
    let settled = false;
    const abort = () => stop('Speech generation was canceled.');
    signal.addEventListener('abort', abort, { once: true });

    function stop(error?: string) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (error) reject(new Error(error));
      else resolve(packWav(chunks));
      if (socket.readyState === WebSocket.OPEN) socket.close();
      if (socket.readyState === WebSocket.CONNECTING) socket.terminate();
    }

    socket.on('open', () => send({
      type: 'session.update',
      session: {
        type: 'realtime',
        output_modalities: ['audio'],
        instructions: 'Read the supplied text aloud verbatim in English once. Use a soft, calm, warm feminine delivery with unhurried pauses. Do not add any words.',
        audio: { output: { format: { type: 'audio/pcm', rate: 24_000 }, speed: 0.88, voice: 'shimmer' } },
      },
    }));
    socket.on('message', (data) => {
      let event: unknown;
      try {
        event = JSON.parse(data.toString());
      } catch {
        stop('The speech service returned an invalid event.');
        return;
      }
      if (!isRecord(event)) return;

      switch (event.type) {
        case 'session.updated':
          send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: message }] } });
          send({ type: 'response.create' });
          break;
        case 'response.output_audio.delta':
          if (typeof event.delta === 'string') chunks.push(new Uint8Array(decode(event.delta)));
          break;
        case 'response.output_audio_transcript.done':
          if (typeof event.transcript === 'string') spoken += ` ${event.transcript}`;
          break;
        case 'response.done':
          stop(isRecord(event.response) && event.response.status === 'completed' && chunks.length && speechWords(message) === speechWords(spoken)
            ? undefined
            : 'Speech generation did not finish with the requested line.');
          break;
        case 'error':
          stop('Realtime speech service returned an error.');
          break;
      }
    });
    socket.on('error', () => stop('Could not reach the speech service.'));
    socket.on('close', () => stop('The speech service disconnected.'));
  });
}
