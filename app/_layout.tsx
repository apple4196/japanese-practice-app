import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { migrateDb } from '../src/db/schema';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="jp-review.db" onInit={migrateDb}>
        {/* 不用系統 header（新版 iOS 會浮在內容上），各頁改用 ScreenHeader；左緣右滑返回仍可用 */}
        <Stack screenOptions={{ headerShown: false }} />
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
