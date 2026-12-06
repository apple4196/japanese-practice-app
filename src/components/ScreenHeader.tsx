import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

type Props = { title: string; showBack?: boolean };

/** 自訂標題列：自動避開瀏海 / 動態島，不會蓋住下面的內容 */
export function ScreenHeader({ title, showBack }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {showBack ? (
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Text style={styles.back}>‹ 返回</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.side} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ddd' },
  row: { height: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  side: { width: 72 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#222' },
  back: { fontSize: 17, color: '#3a6ff7' },
});
