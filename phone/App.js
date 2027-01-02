// Opens the game full screen and sideways. The game itself is the website in apps/web: this app holds no rules and no pictures,
// and saves nothing but the address of the computer that the game runs on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Network from "expo-network";
import { NavigationBar } from "expo-navigation-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { WebView } from "react-native-webview";
import { addressOf, answers, search } from "./find.js";

// In Expo Go the game is on the computer that this app was loaded from. An installed app has to look for it
const computer = Constants.expoConfig?.hostUri?.split(":")[0];
const KNOWN = process.env.EXPO_PUBLIC_GAME_URL ?? (computer ? `http://${computer}:5173` : null);
const SAVED = "game-address";

async function find() {
  const last = await AsyncStorage.getItem(SAVED).catch(() => null);
  if (last && await answers(last, 3000)) return last;
  // On mobile data the neighbours are strangers, so nobody is asked there
  const net = await Network.getNetworkStateAsync().catch(() => null);
  if (net?.type !== Network.NetworkStateType.WIFI) return null;
  const ip = await Network.getIpAddressAsync().catch(() => null), found = await search(ip);
  if (found) await AsyncStorage.setItem(SAVED, found).catch(() => {});
  return found;
}

export default function App() {
  const web = useRef(null), canGoBack = useRef(false);
  const [game, setGame] = useState(KNOWN), [failed, setFailed] = useState(false), [typed, setTyped] = useState(""), [wrong, setWrong] = useState("");

  // Not every device can be turned by an app. The game then asks the player to turn it
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {}); }, []);

  useEffect(() => {
    if (game || failed) return;
    let here = true;
    void find().then((found) => { if (!here) return; if (found) setGame(found); else setFailed(true); });
    return () => { here = false; };
  }, [game, failed]);

  // The back button of an Android phone goes back inside the game first
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => back.remove();
  }, []);

  const lost = () => { canGoBack.current = false; setFailed(true); };
  const again = () => { setWrong(""); setGame(KNOWN); setFailed(false); };
  const connect = async () => {
    const address = addressOf(typed);
    if (!address) return setWrong("This is not an address. It looks like 192.168.1.20");
    setWrong("Asking …");
    if (!await answers(address, 5000)) return setWrong("The game did not answer there");
    await AsyncStorage.setItem(SAVED, address).catch(() => {});
    setWrong(""); setGame(address); setFailed(false);
  };

  return (
    <View style={styles.page}>
      <StatusBar hidden />
      {Platform.OS === "android" && <NavigationBar hidden />}
      {failed ? (
        <View style={styles.message}>
          <Text style={styles.title}>The game did not answer</Text>
          <Text style={styles.text}>Check that the game is running on your computer, and that this phone is on the same Wi-Fi.{KNOWN && `\n${KNOWN}`}</Text>
          <Pressable style={styles.button} accessibilityRole="button" onPress={again}><Text style={styles.label}>{KNOWN ? "Try again" : "Search again"}</Text></Pressable>
          {!KNOWN && (
            <View style={styles.row}>
              <TextInput style={styles.input} value={typed} onChangeText={setTyped} onSubmitEditing={connect} placeholder="Or type the computer's address" placeholderTextColor="#a08f9c" accessibilityLabel="Address of the computer" autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go" />
              <Pressable style={styles.button} accessibilityRole="button" onPress={connect}><Text style={styles.label}>Connect</Text></Pressable>
            </View>
          )}
          {!!wrong && <Text style={styles.text} accessibilityLiveRegion="polite">{wrong}</Text>}
        </View>
      ) : !game ? (
        <View style={styles.message}>
          <ActivityIndicator size="large" color="#ffd166" />
          <Text style={styles.text}>Looking for the game on your Wi-Fi …</Text>
        </View>
      ) : (
        <WebView
          ref={web}
          source={{ uri: game }}
          style={styles.page}
          // Only the game opens in here. Any other address would open in the browser
          originWhitelist={[game]}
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
  row: { flexDirection: "row", gap: 10 },
  input: { minWidth: 270, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: "#8a6b45", color: "#fffdf6", backgroundColor: "#2b1628", fontSize: 16 },
  button: { backgroundColor: "#e2612c", borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  label: { color: "#fffdf6", fontSize: 16, fontWeight: "700" },
});
