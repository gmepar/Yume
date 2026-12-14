import { decode } from 'base64-arraybuffer';
import {
  audioTypes,
  dreamArtBucket,
  dreamAudioBucket,
  isLatinText,
  isRecord,
  isText,
  maxAudioBytes,
  parseDreamAnalysis,
  type DreamAnalysis,
  type DreamPersona,
} from '../../../supabase/functions/_shared/analysis';
import { maxDreamReplyLength, type DreamMessage } from '../../../supabase/functions/_shared/call-script';
import type { DreamEntry } from '../../store/useYumeStore';
import { getDemoAnalysis } from './demo';
import { isCloudConfigured, requireCloudSession } from './supabase';

export { dreamBiomes, dreamOmens, isLatinText, parseDreamAnalysis } from '../../../supabase/functions/_shared/analysis';
export type { DreamAnalysis, DreamBiome, DreamOmen, DreamPersona } from '../../../supabase/functions/_shared/analysis';
export { dreamGreeting, dreamNudges } from '../../../supabase/functions/_shared/call-script';
export type { DreamMessage } from '../../../supabase/functions/_shared/call-script';
export { sampleDreamFragments } from './demo';
export { isCloudConfigured } from './supabase';
export const isDreamCloudEnabled = isCloudConfigured;

type AudioExtension = keyof typeof audioTypes;
type AnalysisRequest = { transcript: string; generateArt?: boolean; entryId?: string; demo?: boolean };
type ArtResult = { artUrl?: string; artPath?: string };

function isAudioExtension(value: string): value is AudioExtension {
  return Object.prototype.hasOwnProperty.call(audioTypes, value);
}

async function readRecording(uri: string) {
  const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
  if (!fileSystem) throw new Error('Recordings are unavailable on this device.');
  const file = new fileSystem.File(uri);
  if (!file.exists) throw new Error('The recording is no longer available on this device.');
  const size = file.size;
  if (!size || size > maxAudioBytes) throw new Error('The recording is empty or too large.');
  const suffix = (uri.split(/[?#]/)[0] ?? uri).split('.').pop()?.toLowerCase() ?? '';
  const extension = isAudioExtension(suffix) ? suffix : 'm4a';
  const base64 = await file.base64();
  return { extension, base64 };
}

async function invoke(body: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const { supabase, session } = await requireCloudSession();
  if (signal?.aborted) throw new Error('The request was canceled.');
  const { data, error } = await supabase.functions.invoke<unknown>('dream-voice', {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
    signal,
  });
  if (error) {
    const { sdk } = require('./nativeCloud') as typeof import('./nativeCloud');
    if (sdk?.FunctionsHttpError && error instanceof sdk.FunctionsHttpError) {
      const details: unknown = await error.context.json().catch(() => null);
      if (isRecord(details) && isText(details.error)) throw new Error(details.error);
    }
    throw new Error('Yume could not reach its cloud service. Try again when you are connected.');
  }
  if (!isRecord(data)) throw new Error('Yume received an unexpected cloud response.');
  return data;
}

export async function transcribeDream(audioUri: string, signal?: AbortSignal) {
  const recording = await readRecording(audioUri);
  const data = await invoke({ action: 'transcribe', ...recording }, signal);
  if (data.language !== 'en' || (data.transcript !== '' && !isLatinText(data.transcript))) {
    throw new Error('The transcription service returned an unexpected response.');
  }
  return { transcript: data.transcript, language: 'en' as const };
}

export async function getDreamFollowUp(messages: readonly DreamMessage[], persona: DreamPersona, signal?: AbortSignal) {
  if (!isCloudConfigured || signal?.aborted) return undefined;

  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 6_000);
  const canceled = new Promise<undefined>((resolve) => {
    controller.signal.addEventListener('abort', () => resolve(undefined), { once: true });
  });
  signal?.addEventListener('abort', cancel, { once: true });

  try {
    const response = await Promise.race([
      invoke({ action: 'reply', messages, persona }, controller.signal),
      canceled,
    ]);
    const line = response?.reply;
    return isLatinText(line) && line.length <= maxDreamReplyLength ? line.trim() : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function analyzeDream({ transcript, generateArt = true, entryId, demo = false }: AnalysisRequest): Promise<{ analysis: DreamAnalysis } & ArtResult> {
  if (!isText(transcript)) throw new Error('There is no spoken dream to analyze yet.');
  if (!isLatinText(transcript)) throw new Error('Use English for your dream notes.');
  if (demo || !isCloudConfigured) return { analysis: getDemoAnalysis(transcript) };

  const data = await invoke({ action: 'analyze', transcript, generateArt, entryId });
  return {
    analysis: parseDreamAnalysis(data.analysis),
    artUrl: isText(data.artUrl) ? data.artUrl : undefined,
    artPath: isText(data.artPath) ? data.artPath : undefined,
  };
}

export async function synthesizeDreamSpeech(message: string, signal?: AbortSignal): Promise<string | undefined> {
  if (!isCloudConfigured || !isText(message) || signal?.aborted) return undefined;

  try {
    const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
    if (!fileSystem) return undefined;
    const { File, Paths } = fileSystem;
    const data = await invoke({ action: 'speech', message }, signal);
    if (!isText(data.wav) || signal?.aborted) return undefined;
    const file = new File(Paths.cache, `yume-voice-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
    file.create();
    await file.write(data.wav, { encoding: 'base64' });
    if (signal?.aborted) {
      if (file.exists) file.delete();
      return undefined;
    }
    return file.uri;
  } catch {
    return undefined;
  }
}

export async function refreshDreamArtUrl(artPath: string) {
  if (!isCloudConfigured) return undefined;
  const { supabase } = await requireCloudSession();
  const { data, error } = await supabase.storage.from(dreamArtBucket).createSignedUrl(artPath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function syncDreamEntry(entry: DreamEntry): Promise<void> {
  if (!isCloudConfigured || entry.demo || (entry.status !== 'complete' && entry.status !== 'check-in')) return;
  const { supabase: cloud, session } = await requireCloudSession();
  const userId = session.user.id;
  const uris = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];
  const audioPaths = await Promise.all([...new Set(uris)].map(async (uri, index) => {
    const { extension, base64 } = await readRecording(uri);
    const path = `${userId}/${entry.id}/${index + 1}.${extension}`;
    const { error } = await cloud.storage.from(dreamAudioBucket).upload(path, decode(base64), {
      contentType: audioTypes[extension],
      upsert: true,
    });
    if (error) throw error;
    return path;
  }));

  const { error } = await cloud.from('dream_entries').upsert({
    id: entry.id,
    user_id: userId,
    created_at: entry.createdAt,
    local_date: entry.localDate,
    status: entry.status,
    transcript: entry.transcript ?? null,
    detected_language: entry.analysis?.detected_language ?? null,
    analysis: entry.analysis ?? null,
    audio_paths: audioPaths,
    art_path: entry.artPath ?? null,
  });
  if (error) throw error;
}
