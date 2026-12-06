import { ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card, buildSession, getSetting, setSetting, setStatus } from '../src/db/repo';
import { SwipeCard } from '../src/components/SwipeCard';
import { ScreenHeader } from '../src/components/ScreenHeader';

const Page = ({ children }: { children: ReactNode }) => (
  <View style={{ flex: 1, backgroundColor: '#f4f5f8' }}>
    <ScreenHeader title="複習" showBack />
    {children}
  </View>
);

export default function Review() {
  const db = useSQLiteContext();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showZh, setShowZh] = useState(false);
  const [result, setResult] = useState({ familiar: 0, unfamiliar: 0 });

  const start = useCallback(async () => {
    setCards(null);
    setIndex(0);
    setFlipped(false);
    setResult({ familiar: 0, unfamiliar: 0 });
    setCards(await buildSession(db, 20));
  }, [db]);

  useEffect(() => {
    start();
    getSetting(db, 'showZh').then((v) => setShowZh(v === '1'));
  }, [db, start]);

  const toggleZh = () => {
    const next = !showZh;
    setShowZh(next);
    setSetting(db, 'showZh', next ? '1' : '0');
  };

  const onSwiped = async (status: 'familiar' | 'unfamiliar') => {
    const card = cards![index];
    setResult((r) => ({ ...r, [status]: r[status] + 1 }));
    setFlipped(false);
    setIndex((i) => i + 1);
    await setStatus(db, card.id, status);
  };

  if (!cards)
    return (
      <Page>
        <ActivityIndicator style={{ flex: 1 }} />
      </Page>
    );

  if (cards.length === 0) {
    return (
      <Page>
      <View style={styles.center}>
        <Text style={styles.msg}>還沒有任何單字，先回首頁匯入題庫吧。</Text>
      </View>
      </Page>
    );
  }

  if (index >= cards.length) {
    return (
      <Page>
      <View style={styles.center}>
        <Text style={styles.done}>本輪完成 🎉</Text>
        <Text style={styles.msg}>
          熟悉 {result.familiar}　不熟悉 {result.unfamiliar}
        </Text>
        <Pressable style={styles.primary} onPress={start}>
          <Text style={styles.primaryText}>再來一輪</Text>
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.back()}>
          <Text style={styles.linkText}>回首頁</Text>
        </Pressable>
      </View>
      </Page>
    );
  }

  const card = cards[index];
  return (
    <Page>
    <View style={styles.container}>
      <Text style={styles.progress}>
        {index + 1} / {cards.length}
      </Text>
      <View style={styles.cardArea}>
        <SwipeCard key={card.id} card={card} showZh={showZh} onFlip={setFlipped} onSwiped={onSwiped} />
      </View>
      <View style={styles.toolbar}>
        {flipped && card.meaning_zh ? (
          <Pressable style={styles.eye} onPress={toggleZh} hitSlop={12}>
            <Text style={styles.eyeText}>{showZh ? '👁 隱藏中文' : '👁‍🗨 顯示中文'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f5f8' },
  progress: { textAlign: 'center', marginTop: 12, color: '#888', fontSize: 15 },
  cardArea: { flex: 1, justifyContent: 'center' },
  toolbar: { height: 80, alignItems: 'center', justifyContent: 'center' },
  eye: { backgroundColor: '#fff', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },
  eyeText: { fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  done: { fontSize: 28, fontWeight: '700' },
  msg: { fontSize: 17, color: '#555', textAlign: 'center' },
  primary: { backgroundColor: '#3a6ff7', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  link: { padding: 8 },
  linkText: { color: '#3a6ff7', fontSize: 16 },
});
