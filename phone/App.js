// Opens the game in Expo Go, full screen and sideways. The game itself is the website in apps/web:
// this app holds no rules, no pictures and no saved data.
import Constants from "expo-constants";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

// Expo and the game run on the same computer, so the game is at the address this app was loaded from
const computer = (Constants.expoConfig?.hostUri ?? "localhost").split(":")[0];
const GAME = process.env.EXPO_PUBLIC_GAME_URL ?? `http://${computer}:5173`;

export default function App() {
  const web = useRef(null), canGoBack = useRef(false), [failed, setFailed] = useState(false);

  // Not every device can be turned by an app. The game then asks the player to turn it
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {}); }, []);

  // The back button of an Android phone goes back inside the game first
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => back.remove();
  }, []);

  return (
    <View style={styles.page}>
      <StatusBar hidden />
      {failed ? (
        <View style={styles.message}>
          <Text style={styles.title}>The game did not answer</Text>
          <Text style={styles.text}>Check that the game is running on your computer, and that this phone is on the same Wi-Fi.{"\n"}{GAME}</Text>
          <Pressable style={styles.button} accessibilityRole="button" onPress={() => setFailed(false)}><Text style={styles.label}>Try again</Text></Pressable>
        </View>
      ) : (
        <WebView
          ref={web}
          source={{ uri: GAME }}
          style={styles.page}
          // Only the game opens in here. Any other address would open in the browser
          originWhitelist={[GAME]}
          // Sounds follow the game's own switch, and need no extra tap
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          domStorageEnabled
          sharedCookiesEnabled
          // It should feel like a game and not like a page
          bounces={false}
          overScrollMode="never"
          textZoom={100}
          setBuiltInZoomControls={false}
          contentInsetAdjustmentBehavior="never"
          onNavigationStateChange={(to) => { canGoBack.current = to.canGoBack; }}
          onError={() => setFailed(true)}
          // What went wrong in the game can only be read here, in the window where Expo runs (apps/web/src/report.ts)
          onMessage={(said) => console.log(`The game says: ${said.nativeEvent.data}`)}
          // Phones close pages that sit in the background for long, or that need too much memory
          onContentProcessDidTerminate={() => { console.log("The phone closed the page to get its memory back. It is loaded again."); web.current?.reload(); }}
          onRenderProcessGone={() => setFailed(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#160b18" },
  message: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  title: { color: "#ffd166", fontSize: 22, fontWeight: "700" },
  text: { color: "#f3e9d5", fontSize: 15, lineHeight: 22, textAlign: "center" },
  button: { backgroundColor: "#e2612c", borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  label: { color: "#fffdf6", fontSize: 16, fontWeight: "700" },
});
