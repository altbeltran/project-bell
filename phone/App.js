// Opens the game full screen and sideways. The game itself is the website in apps/web: this app holds no rules and no pictures, and
// saves nothing but the cookie that the game gives it.
import Constants from "expo-constants";
import { NavigationBar } from "expo-navigation-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { awake } from "./find.js";

// In Expo Go the game is on the computer that this app was loaded from. An installed app opens the one online, whose address is in eas.json
const ONLINE = process.env.EXPO_PUBLIC_GAME_URL;
const GAME = ONLINE ?? `http://${Constants.expoConfig?.hostUri?.split(":")[0]}:5173`;

export default function App() {
  const web = useRef(null), canGoBack = useRef(false);
  // "asking" until the game has answered, then "here". "slow" is the same as asking, when it is time to say why
  const [state, setState] = useState(ONLINE ? "asking" : "here");

  // Not every device can be turned by an app. The game then asks the player to turn it
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {}); }, []);

  const waiting = state === "asking" || state === "slow";
  useEffect(() => {
    if (!waiting) return;
    let here = true;
    const slow = setTimeout(() => setState("slow"), 2500);
    void awake(GAME).then((yes) => { if (here) setState(yes ? "here" : "failed"); });
    return () => { here = false; clearTimeout(slow); };
  }, [waiting]);

  // The back button of an Android phone goes back inside the game first
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => back.remove();
  }, []);

  const lost = () => { canGoBack.current = false; setState("failed"); };

  return (
    <View style={styles.page}>
      <StatusBar hidden />
      {Platform.OS === "android" && <NavigationBar hidden />}
      {state === "failed" ? (
        <View style={styles.message}>
          <Text style={styles.title}>The game did not answer</Text>
          <Text style={styles.text}>{ONLINE ? "Check that this phone is online, and try again." : `Check that the game is running on your computer, and that this phone is on the same Wi-Fi.\n${GAME}`}</Text>
          <Pressable style={styles.button} accessibilityRole="button" onPress={() => setState(ONLINE ? "asking" : "here")}><Text style={styles.label}>Try again</Text></Pressable>
        </View>
      ) : waiting ? (
        <View style={styles.message}>
          <ActivityIndicator size="large" color="#ffd166" />
          {state === "slow" && <Text style={styles.text} accessibilityLiveRegion="polite">The village is waking up. After a quiet time this takes about a minute.</Text>}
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
          onError={lost}
          // What went wrong in the game can only be read here, in the window where Expo runs (apps/web/src/report.ts)
          onMessage={(said) => console.log(`The game says: ${said.nativeEvent.data}`)}
          // Phones close pages that sit in the background for long, or that need too much memory
          onContentProcessDidTerminate={() => { console.log("The phone closed the page to get its memory back. It is loaded again."); web.current?.reload(); }}
          onRenderProcessGone={lost}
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
