import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getCounts } from '../src/db/repo';
import type { Status } from '../src/logic/session';
import { ScreenHeader } from '../src/components/ScreenHeader';

const LABEL: Record<Status, string> = { unpracticed: '未練習', unfamiliar: '不熟悉', familiar: '熟悉' };
const COLOR: Record<Status, string> = { unpracticed: '#888', unfamiliar: '#d44', familiar: '#2a6' };

export default function Home() {
  const db = useSQLiteContext();
  const [counts, setCounts] = useState<Record<Status, number> | null>(null);

  // 每次回到首頁（例如從管理功能匯入完）都重新統計
  useFocusEffect(
    useCallback(() => {
      getCounts(db).then(setCounts);
    }, [db]),
  );

  const total = counts ? counts.unpracticed + counts.unfamiliar + counts.familiar : 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScreenHeader title="日文單字複習" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.stats}>
          {(Object.keys(LABEL) as Status[]).map((s) => (
            <View key={s} style={styles.stat}>
              <Text style={[styles.statNum, { color: COLOR[s] }]}>{counts?.[s] ?? '-'}</Text>
              <Text style={styles.statLabel}>{LABEL[s]}</Text>
            </View>
          ))}
        </View>

        {counts && total === 0 ? (
          <Text style={styles.empty}>還沒有單字，請到「管理功能」匯入題庫。</Text>
        ) : null}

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

        <Pressable style={styles.secondary} onPress={() => router.push('/manage')}>
          <Text style={styles.secondaryText}>管理功能</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 12 },
  stat: { alignItems: 'center' },
  statNum: { fontSize: 32, fontWeight: '700' },
  statLabel: { fontSize: 14, color: '#666', marginTop: 4 },
  empty: { textAlign: 'center', color: '#888', marginBottom: 4 },
  primary: { backgroundColor: '#3a6ff7', padding: 16, borderRadius: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  secondary: { backgroundColor: '#eef1f7', padding: 14, borderRadius: 12, alignItems: 'center' },
  secondaryText: { color: '#333', fontSize: 16 },
  disabled: { opacity: 0.4 },
});
