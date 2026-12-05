import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getCounts, getSetting, setSetting } from '../src/db/repo';
import { exportProgress, importFromFile, importFromUrl, ImportResult } from '../src/import/importer';
import type { Status } from '../src/logic/session';

const LABEL: Record<Status, string> = { unpracticed: '未練習', unfamiliar: '不熟悉', familiar: '熟悉' };
const COLOR: Record<Status, string> = { unpracticed: '#888', unfamiliar: '#d44', familiar: '#2a6' };

export default function Home() {
  const db = useSQLiteContext();
  const [counts, setCounts] = useState<Record<Status, number> | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setCounts(await getCounts(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      getSetting(db, 'deckUrl').then((v) => v && setUrl(v));
    }, [db, refresh]),
  );

  const total = counts ? counts.unpracticed + counts.unfamiliar + counts.familiar : 0;

  const run = async (fn: () => Promise<ImportResult | null | void>) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r) Alert.alert('完成', r.kind === 'deck' ? `匯入 / 更新 ${r.count} 張卡片` : `還原 ${r.count} 筆學習進度`);
      await refresh();
    } catch (e: any) {
      Alert.alert('失敗', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.stats}>
        {(Object.keys(LABEL) as Status[]).map((s) => (
          <View key={s} style={styles.stat}>
            <Text style={[styles.statNum, { color: COLOR[s] }]}>{counts?.[s] ?? '-'}</Text>
            <Text style={styles.statLabel}>{LABEL[s]}</Text>
          </View>
        ))}
      </View>

      <Pressable
        style={[styles.primary, total === 0 && styles.disabled]}
        disabled={total === 0}
        onPress={() => router.push('/review')}
      >
        <Text style={styles.primaryText}>開始複習（20 張）</Text>
      </Pressable>

      <Pressable style={styles.secondary} onPress={() => router.push('/cards')}>
        <Text style={styles.secondaryText}>單字列表</Text>
      </Pressable>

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
        style={[styles.secondary, (!url || busy) && styles.disabled]}
        disabled={!url || busy}
        onPress={() =>
          run(async () => {
            await setSetting(db, 'deckUrl', url.trim());
            return importFromUrl(db, url.trim());
          })
        }
      >
        <Text style={styles.secondaryText}>從網址匯入 / 更新</Text>
      </Pressable>
      <Pressable style={[styles.secondary, busy && styles.disabled]} disabled={busy} onPress={() => run(() => importFromFile(db))}>
        <Text style={styles.secondaryText}>從檔案匯入（題庫或進度備份）</Text>
      </Pressable>

      <Text style={styles.section}>備份</Text>
      <Pressable style={[styles.secondary, busy && styles.disabled]} disabled={busy} onPress={() => run(() => exportProgress(db))}>
        <Text style={styles.secondaryText}>匯出學習進度</Text>
      </Pressable>

      {busy && <ActivityIndicator style={{ marginTop: 16 }} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 12 },
  stat: { alignItems: 'center' },
  statNum: { fontSize: 32, fontWeight: '700' },
  statLabel: { fontSize: 14, color: '#666', marginTop: 4 },
  primary: { backgroundColor: '#3a6ff7', padding: 16, borderRadius: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  secondary: { backgroundColor: '#eef1f7', padding: 14, borderRadius: 12, alignItems: 'center' },
  secondaryText: { color: '#333', fontSize: 16 },
  disabled: { opacity: 0.4 },
  section: { marginTop: 16, fontSize: 14, color: '#888', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, fontSize: 14, backgroundColor: '#fff' },
});
