import { dreamArtBucket, dreamAudioBucket } from '../../../supabase/functions/_shared/analysis';
import type { DreamEntry } from '../../store/useYumeStore';
import { isCloudConfigured, requireCloudSession } from '../analysis/supabase';

export function removeLocalRecordings(entry: DreamEntry) {
  for (const uri of entry.audioUris ?? (entry.audioUri ? [entry.audioUri] : [])) {
    try {
      const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
      if (!fileSystem) return;
      const { Directory, File, Paths } = fileSystem;
      const file = new File(uri);
      if (file.parentDirectory.uri === new Directory(Paths.document, 'dream-recordings').uri && file.exists) file.delete();
    } catch {
      // The file may have been cleared separately.
    }
  }
}

export async function removeCloudDream(id: string) {
  if (!isCloudConfigured || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Cloud deletion is unavailable.');
  const { supabase, session: { user } } = await requireCloudSession();
  const folder = `${user.id}/${id}`;
  for (const bucket of [dreamAudioBucket, dreamArtBucket]) {
    const storage = supabase.storage.from(bucket);
    const { data, error } = await storage.list(folder);
    if (error) throw error;
    if (data?.length) {
      const result = await storage.remove(data.map(({ name }) => `${folder}/${name}`));
      if (result.error) throw result.error;
    }
  }
  const { error } = await supabase.from('dream_entries').delete().eq('user_id', user.id).eq('id', id);
  if (error) throw error;
}
