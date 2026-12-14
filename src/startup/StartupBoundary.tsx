import { Component, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type Props = {
  children: ReactNode;
  onRecovery: () => void;
  onReset: () => Promise<void>;
};

type State = { error?: string; expanded: boolean; resetting: boolean };

function describe(error: unknown) {
  if (error instanceof Error) return (error.stack || error.message || error.name).slice(0, 4000);
  return typeof error === 'string' && error ? error.slice(0, 4000) : 'Unexpected startup error';
}

// Keep recovery independent of custom fonts, navigation, native providers and the store.
export class StartupBoundary extends Component<Props, State> {
  state: State = { expanded: false, resetting: false };

  static getDerivedStateFromError(error: unknown): State {
    return { error: describe(error), expanded: false, resetting: false };
  }

  componentDidCatch() {
    this.props.onRecovery();
  }

  retry = () => this.setState({ error: undefined, expanded: false, resetting: false });

  reset = async () => {
    if (this.state.resetting) return;
    this.setState({ resetting: true });
    try {
      await this.props.onReset();
      this.retry();
    } catch (error) {
      this.setState({ error: describe(error), expanded: true, resetting: false });
    }
  };

  confirmReset = () => {
    Alert.alert('Reset local state?', 'This permanently removes the journal, voice preferences and wake alarms on this device. Unsynced dreams will be lost. Cloud entries are untouched.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset & Reload', style: 'destructive', onPress: () => void this.reset() },
    ]);
  };

  render() {
    const { error, expanded, resetting } = this.state;
    if (!error) return this.props.children;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.panel}>
          <Text style={styles.brand}>YUME</Text>
          <Text style={styles.title} accessibilityRole="alert">Yume couldn’t open.</Text>
          <Text style={styles.copy}>Try again to reopen your journal. You can check the error below before deciding whether to reset.</Text>
          <Pressable accessibilityRole="button" disabled={resetting} onPress={this.retry} style={[styles.action, styles.primary]}>
            <Text style={styles.label}>Try again</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={resetting} onPress={this.confirmReset} style={styles.action}>
            <Text style={styles.reset}>{resetting ? 'Resetting…' : 'Reset Local State & Reload'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={styles.action}
            onPress={() => this.setState({ expanded: !expanded })}>
            <Text style={styles.copy}>{expanded ? 'Hide technical details' : 'Show technical details'}</Text>
          </Pressable>
          {expanded && <Text selectable style={styles.details}>{error}</Text>}
        </View>
      </ScrollView>
    );
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0F12' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 64 },
  panel: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 12 },
  brand: { color: '#C8A055', fontSize: 12, letterSpacing: 3 },
  title: { fontSize: 28, lineHeight: 36, color: '#F4F0E8' },
  copy: { color: '#C9C4BA', fontSize: 15, lineHeight: 23 },
  action: { minHeight: 48, justifyContent: 'center', alignItems: 'center', padding: 8 },
  primary: { backgroundColor: '#F4F0E8', borderRadius: 14, marginTop: 16 },
  label: { color: '#0E0F12', fontSize: 16, fontWeight: '600' },
  reset: { color: '#E78170', fontSize: 15, textAlign: 'center' },
  details: { backgroundColor: '#1C1F26', color: '#F4F0E8', fontSize: 13, lineHeight: 19, padding: 14, borderRadius: 12 },
});
