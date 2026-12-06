import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card, listCards } from '../src/db/repo';
import type { Status } from '../src/logic/session';
import { ScreenHeader } from '../src/components/ScreenHeader';

const FILTERS: { key: Status | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'unpracticed', label: '未練習' },
  { key: 'unfamiliar', label: '不熟悉' },
  { key: 'familiar', label: '熟悉' },
];
const DOT: Record<Status, string> = { unpracticed: '#bbb', unfamiliar: '#d44', familiar: '#2a6' };

export default function Cards() {
  const db = useSQLiteContext();
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [cards, setCards] = useState<Card[]>([]);

  useFocusEffect(
    useCallback(() => {
      listCards(db, filter === 'all' ? undefined : filter).then(setCards);
    }, [db, filter]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScreenHeader title="單字列表" showBack />
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.chip, filter === f.key && styles.chipOn]}>
            <Text style={[styles.chipText, filter === f.key && styles.chipTextOn]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={cards}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={<Text style={styles.empty}>沒有卡片</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: DOT[item.status] }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.word}>
                {item.kanji ?? item.kana}
                {item.kanji ? <Text style={styles.kana}>　{item.kana}</Text> : null}
              </Text>
              {item.meaning_zh ? <Text style={styles.zh}>{item.meaning_zh}</Text> : null}
              {item.pos || item.lessons ? (
                <Text style={styles.meta}>{[item.pos, item.lessons?.replace(/,/g, '・')].filter(Boolean).join('　')}</Text>
              ) : null}
            </View>
            <Text style={styles.count}>×{item.review_count}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 8, padding: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: '#eef1f7' },
  chipOn: { backgroundColor: '#3a6ff7' },
  chipText: { color: '#333' },
  chipTextOn: { color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ddd' },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  word: { fontSize: 18, color: '#222' },
  kana: { fontSize: 14, color: '#777' },
  zh: { fontSize: 13, color: '#888', marginTop: 2 },
  meta: { fontSize: 11, color: '#aaa', marginTop: 2 },
  count: { color: '#aaa', fontSize: 13 },
  empty: { textAlign: 'center', marginTop: 40, color: '#999' },
});
