import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { migrateDb } from '../src/db/schema';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="jp-review.db" onInit={migrateDb}>
        <Stack screenOptions={{ headerBackTitle: '返回' }}>
          <Stack.Screen name="index" options={{ title: '日文單字複習' }} />
          <Stack.Screen name="review" options={{ title: '複習' }} />
          <Stack.Screen name="cards" options={{ title: '單字列表' }} />
        </Stack>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
