import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getSetting, setSetting } from '../src/db/repo';
import { exportProgress, importFromFile, importFromUrl, ImportResult } from '../src/import/importer';
import { ScreenHeader } from '../src/components/ScreenHeader';

export default function Manage() {
  const db = useSQLiteContext();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getSetting(db, 'deckUrl').then((v) => v && setUrl(v));
    }, [db]),
  );

  const run = async (fn: () => Promise<ImportResult | null | void>) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r) Alert.alert('完成', r.kind === 'deck' ? `匯入 / 更新 ${r.count} 張卡片` : `還原 ${r.count} 筆學習進度`);
    } catch (e: any) {
      Alert.alert('失敗', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScreenHeader title="管理功能" showBack />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>匯入題庫</Text>
        <TextInput
          style={styles.input}
          value={url}
          onChangeText={setUrl}
          placeholder="https://raw.githubusercontent.com/.../deck.json"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Pressable
          style={[styles.button, (!url || busy) && styles.disabled]}
          disabled={!url || busy}
          onPress={() =>
            run(async () => {
              await setSetting(db, 'deckUrl', url.trim());
              return importFromUrl(db, url.trim());
            })
          }
        >
          <Text style={styles.buttonText}>從網址匯入 / 更新</Text>
        </Pressable>
        <Pressable style={[styles.button, busy && styles.disabled]} disabled={busy} onPress={() => run(() => importFromFile(db))}>
          <Text style={styles.buttonText}>從檔案匯入（題庫或進度備份）</Text>
        </Pressable>

        <Text style={styles.section}>備份</Text>
        <Pressable style={[styles.button, busy && styles.disabled]} disabled={busy} onPress={() => run(() => exportProgress(db))}>
          <Text style={styles.buttonText}>匯出學習進度</Text>
        </Pressable>

        {busy && <ActivityIndicator style={{ marginTop: 16 }} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  section: { marginTop: 8, fontSize: 14, color: '#888', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, fontSize: 14, backgroundColor: '#fff' },
  button: { backgroundColor: '#eef1f7', padding: 14, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#333', fontSize: 16 },
  disabled: { opacity: 0.4 },
});
