import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { type DreamEntry, useYumeStore } from '../../store/useYumeStore';
import { colors, compactFontScale, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { Mic, NotebookPen, X } from '../../ui/icons';
import { Action } from '../../ui/primitives';
import { reflectionMaxLength } from './entries';

type EditorProps = {
  entry?: DreamEntry;
  reflectionDraft?: string;
  onClose: () => void;
  onSaved: (id: string, reflection: string) => void;
};

export function DreamEditor({ entry, reflectionDraft = '', onClose, onSaved }: EditorProps) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [writing, setWriting] = useState(Boolean(entry));
  const [title, setTitle] = useState(entry?.analysis?.title ?? '');
  const [transcript, setTranscript] = useState(entry?.transcript ?? '');
  const [reflection, setReflection] = useState(reflectionDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  function dismiss() {
    if (busy.current) return;
    if (title === (entry?.analysis?.title ?? '') && transcript === (entry?.transcript ?? '') && reflection === reflectionDraft) {
      onClose();
      return;
    }
    Alert.alert('Discard changes?', 'Your unsaved writing will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  }

  async function save() {
    if (busy.current) return;
    busy.current = true;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    const journal = useYumeStore.getState();
    try {
      if (entry) {
        await journal.editDream(entry.id, { title: entry.analysis ? title : title.trim() || undefined, transcript, reflection });
        onSaved(entry.id, reflection.trim());
      } else {
        const id = await journal.saveTextDream(transcript);
        onSaved(id, '');
      }
    } catch (failure) {
      busy.current = false;
      setSaving(false);
      setError(failure instanceof Error ? failure.message : 'Your dream could not be saved. Try again.');
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={dismiss}>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            contentContainerStyle={[styles.content, { paddingBottom: bottom + spacing.scrollBottom }]}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.title}>{entry ? 'Edit dream' : 'New dream'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={saving} onPress={dismiss}
                style={styles.close} android_ripple={{ color: colors.hairline }}>
                <X size={sizes.navIcon} color={colors.washi} />
              </Pressable>
            </View>
            {!writing ? (
              <>
                <Text style={typography.body}>Tell Yume what you remember or write it down in your own words.</Text>
                <Action icon={Mic} label="Voice" onPress={() => {
                  onClose();
                  router.push({ pathname: '/wake-call', params: { capture: '1' } });
                }} />
                <Action icon={NotebookPen} label="Text" onPress={() => setWriting(true)} />
              </>
            ) : (
              <>
                {entry && (
                  <View style={styles.field}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={typography.label}>Title</Text>
                    <TextInput accessibilityLabel="Dream title" editable={!saving} value={title} onChangeText={setTitle}
                      placeholder="Dream title" placeholderTextColor={colors.stone} style={styles.input} />
                  </View>
                )}
                <View style={styles.field}>
                  <Text maxFontSizeMultiplier={compactFontScale} style={typography.label}>Dream narrative</Text>
                  <TextInput accessibilityLabel="Dream narrative" multiline autoFocus={!entry} editable={!saving}
                    value={transcript} onChangeText={setTranscript} style={[styles.input, styles.narrative]}
                    placeholder="I remember…" placeholderTextColor={colors.stone} selectionColor={colors.shuSoft} />
                </View>
                {entry && (
                  <View style={styles.field}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={typography.label}>Personal reflection</Text>
                    <TextInput accessibilityLabel="Personal reflection" multiline editable={!saving} maxLength={reflectionMaxLength}
                      value={reflection} onChangeText={setReflection} style={[styles.input, styles.reflection]}
                      placeholder="A thought to keep…" placeholderTextColor={colors.stone} selectionColor={colors.shuSoft} />
                  </View>
                )}
                <Text style={typography.meta}>{entry
                  ? 'Changing the narrative refreshes your reading.'
                  : 'Yume will give your dream a title and a reading when you save it.'}</Text>
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Action primary label={saving ? 'Saving…' : entry ? 'Save changes' : 'Save dream'} onPress={save}
                  disabled={saving || !transcript.trim()} />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: spacing.md },
  heading: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  title: { ...typography.screenTitle, flexShrink: 1 },
  close: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink, overflow: 'hidden' },
  field: { width: '100%', gap: spacing.sm },
  input: { ...typography.body, color: colors.washi, borderRadius: radii.panel, backgroundColor: colors.charcoal, borderWidth: stroke.hairline, borderColor: colors.hairline, padding: spacing.md },
  narrative: { minHeight: 176, maxHeight: 320, textAlignVertical: 'top' },
  reflection: { minHeight: 104, maxHeight: 224, textAlignVertical: 'top' },
  error: { ...typography.body, color: colors.shuSoft },
});
