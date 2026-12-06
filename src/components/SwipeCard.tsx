import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import type { Card } from '../db/repo';

type Props = {
  card: Card;
  showZh: boolean;
  onFlip?: (flipped: boolean) => void;
  onSwiped: (result: 'familiar' | 'unfamiliar') => void;
};

const SWIPE_RATIO = 0.3; // 滑超過螢幕寬 30% 才算數

/**
 * 單張卡：點一下翻面；翻到背面後才能左右滑。
 * 右滑 → familiar，左滑 → unfamiliar。
 * 父層請用 key={card.id}，換卡時元件重建、狀態自動歸零。
 */
export function SwipeCard({ card, showZh, onFlip, onSwiped }: Props) {
  const { width } = useWindowDimensions();
  const [flipped, setFlipped] = useState(false);
  const rotation = useSharedValue(0); // 0 = 正面, 180 = 背面
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const toggleFlip = () => {
    const next = !flipped;
    setFlipped(next);
    onFlip?.(next);
    rotation.value = withTiming(next ? 180 : 0, { duration: 300 });
  };

  const tap = Gesture.Tap().onEnd(() => {
    runOnJS(toggleFlip)();
  });

  const pan = Gesture.Pan()
    .enabled(flipped)
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.2;
    })
    .onEnd((e) => {
      const threshold = width * SWIPE_RATIO;
      if (Math.abs(tx.value) > threshold || Math.abs(e.velocityX) > 1200) {
        const dir = tx.value > 0 ? 1 : -1;
        tx.value = withTiming(dir * width * 1.5, { duration: 220 }, (done) => {
          if (done) runOnJS(onSwiped)(dir > 0 ? 'familiar' : 'unfamiliar');
        });
      } else {
        tx.value = withSpring(0);
        ty.value = withSpring(0);
      }
    });

  const gesture = Gesture.Race(pan, tap);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { rotateZ: `${interpolate(tx.value, [-width, width], [-15, 15])}deg` },
    ],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${rotation.value}deg` }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${rotation.value + 180}deg` }],
  }));
  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [0, width * SWIPE_RATIO], [0, 1], 'clamp'),
  }));
  const nopeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-width * SWIPE_RATIO, 0], [1, 0], 'clamp'),
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.wrap, cardStyle]}>
        {/* 正面：圖片 */}
        <Animated.View style={[styles.face, frontStyle]}>
          {card.image ? (
            <Image source={card.image} style={styles.image} contentFit="contain" cachePolicy="memory-disk" />
          ) : (
            // 沒有圖片：顯示漢字；沒有漢字的字（例如外來語）顯示假名
            <Text style={styles.frontWord} numberOfLines={2} adjustsFontSizeToFit>
              {card.kanji || card.kana}
            </Text>
          )}
          <Text style={styles.hint}>點一下翻面</Text>
        </Animated.View>

        {/* 背面：漢字 / 假名 / 日文解釋 / 中文解釋（眼睛開關） */}
        <Animated.View style={[styles.face, backStyle]}>
          {card.kanji ? <Text style={styles.kanji}>{card.kanji}</Text> : null}
          <Text style={card.kanji ? styles.kana : styles.kanji}>{card.kana}</Text>
          {card.pos || card.lessons ? (
            <Text style={styles.tag}>{[card.pos, card.lessons?.replace(/,/g, '・')].filter(Boolean).join('　')}</Text>
          ) : null}
          {card.meaning_ja ? <Text style={styles.ja}>{card.meaning_ja}</Text> : null}
          {card.examples?.length ? (
            <View style={styles.examples}>
              {card.examples.slice(0, 3).map((e) => (
                <Text key={e} style={styles.example}>
                  ・{e}
                </Text>
              ))}
              {card.examples.length > 3 ? <Text style={styles.more}>…另有 {card.examples.length - 3} 個例句</Text> : null}
            </View>
          ) : null}
          {showZh && card.meaning_zh ? <Text style={styles.zh}>{card.meaning_zh}</Text> : null}
          <Text style={styles.hint}>← 不熟悉　　熟悉 →</Text>
        </Animated.View>

        <Animated.Text style={[styles.badge, styles.like, likeStyle]}>熟悉</Animated.Text>
        <Animated.Text style={[styles.badge, styles.nope, nopeStyle]}>不熟悉</Animated.Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '88%', aspectRatio: 0.68, alignSelf: 'center' },
  face: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: 'hidden',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  image: { width: '100%', height: '80%' },
  frontWord: { fontSize: 56, fontWeight: '700', color: '#222', textAlign: 'center' },
  kanji: { fontSize: 52, fontWeight: '700', color: '#222' },
  kana: { fontSize: 24, color: '#555', marginTop: 6 },
  tag: { fontSize: 12, color: '#888', marginTop: 8, backgroundColor: '#f1f2f5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  ja: { fontSize: 18, color: '#333', marginTop: 20, textAlign: 'center', lineHeight: 28 },
  examples: { marginTop: 14, alignSelf: 'stretch', paddingHorizontal: 8 },
  example: { fontSize: 15, color: '#555', lineHeight: 24 },
  more: { fontSize: 12, color: '#aaa', marginTop: 2 },
  zh: { fontSize: 18, color: '#2a6', marginTop: 16, textAlign: 'center', lineHeight: 28 },
  hint: { position: 'absolute', bottom: 16, fontSize: 13, color: '#aaa' },
  badge: {
    position: 'absolute',
    top: 28,
    fontSize: 22,
    fontWeight: '800',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  like: { left: 24, color: '#2a6', borderColor: '#2a6', transform: [{ rotate: '-12deg' }] },
  nope: { right: 24, color: '#d44', borderColor: '#d44', transform: [{ rotate: '12deg' }] },
});
