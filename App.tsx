import React, {useMemo, useRef, useState} from 'react';
import {
  SafeAreaView, View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Alert, Linking, ScrollView, Switch, Keyboard
} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {WebView} from 'react-native-webview';

const DEFAULT_UA = 'Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const STARTPAGE = 'https://www.startpage.com/';
const TRACKER_GUARD = `
(function () {
  if (window.__stealthGuardInstalled) return;
  window.__stealthGuardInstalled = true;
  const blocked = /(doubleclick\\.net|googlesyndication\\.com|google-analytics\\.com|googletagmanager\\.com|facebook\\.net|connect\\.facebook\\.net|hotjar\\.com|clarity\\.ms|segment\\.io|mixpanel\\.com)/i;
  const originalFetch = window.fetch;
  if (originalFetch) window.fetch = function(input, init) {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (blocked.test(u)) return Promise.resolve(new Response('', {status: 204}));
    return originalFetch.apply(this, arguments);
  };
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    if (blocked.test(String(url))) { this.__stealthBlocked = true; return originalOpen.call(this, 'GET', 'about:blank'); }
    return originalOpen.apply(this, arguments);
  };
  const originalBeacon = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
  if (originalBeacon) navigator.sendBeacon = function(url, data) {
    if (blocked.test(String(url))) return true;
    return originalBeacon(url, data);
  };
  if (window.__STEALTH_BLOCK_WEBGL__) {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type) {
      if (/^(webgl|webgl2|experimental-webgl)$/i.test(String(type))) return null;
      return orig.apply(this, arguments);
    };
  }
})();
true;
`;

export default function App() {
  const web = useRef<WebView>(null);
  const [url, setUrl] = useState(STARTPAGE);
  const [address, setAddress] = useState(STARTPAGE);
  const [ua, setUa] = useState(DEFAULT_UA);
  const [showSettings, setShowSettings] = useState(false);
  const [blockWebGL, setBlockWebGL] = useState(false);
  const [loading, setLoading] = useState(false);
  const injected = useMemo(() => `window.__STEALTH_BLOCK_WEBGL__ = ${blockWebGL ? 'true' : 'false'}; ${TRACKER_GUARD}`, [blockWebGL]);

  const navigate = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    const target = /^https?:\\/\\//i.test(value)
      ? value
      : (value.includes('.') && !value.includes(' ') ? 'https://' + value : 'https://www.startpage.com/do/dsearch?query=' + encodeURIComponent(value));
    setUrl(target);
    setAddress(target);
    Keyboard.dismiss();
  };

  const openExternal = async (pkg: string) => {
    const target = `intent://${url.replace(/^https?:\\/\\//, '')}#Intent;scheme=https;package=${pkg};end`;
    try { await Linking.openURL(target); }
    catch { Alert.alert('التطبيق غير متاح', 'ثبّت المتصفح المطلوب أولاً، ثم حاول مرة أخرى.'); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.logo}>STEALTH</Text>
        <Pressable onPress={() => setShowSettings(!showSettings)} style={styles.topBtn}>
          <Text style={styles.topBtnText}>الإعدادات ⚙</Text>
        </Pressable>
      </View>
      <View style={styles.addressRow}>
        <TextInput
          value={address} onChangeText={setAddress} onSubmitEditing={() => navigate(address)}
          placeholder="ابحث في Startpage أو اكتب عنوان موقع"
          placeholderTextColor="#8792a2" style={styles.address} autoCapitalize="none"
          autoCorrect={false} keyboardType="url" returnKeyType="go"
        />
        <Pressable style={styles.go} onPress={() => navigate(address)}><Text style={styles.goText}>اذهب</Text></Pressable>
      </View>
      {showSettings && (
        <ScrollView style={styles.settings} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>الخصوصية</Text>
          <Text style={styles.note}>التصفح الخاص مفعّل افتراضياً، مع تعطيل ملفات تعريف الارتباط الخارجية وعدم الاحتفاظ بالكاش.</Text>
          <View style={styles.switchRow}>
            <Text style={styles.settingLabel}>حظر WebGL (قد يعطل بعض المواقع)</Text>
            <Switch value={blockWebGL} onValueChange={setBlockWebGL} />
          </View>
          <Text style={styles.section}>Custom User-Agent</Text>
          <TextInput value={ua} onChangeText={setUa} multiline style={styles.uaInput}
            placeholder="اكتب User-Agent مخصصاً" placeholderTextColor="#8792a2" />
          <Text style={styles.note}>يُطبّق User-Agent عند تحميل الصفحة التالية. تغييره لا يخفي كل خصائص الجهاز ولا يضمن إخفاء البصمة.</Text>
          <Pressable style={styles.action} onPress={() => { web.current?.reload(); setShowSettings(false); }}>
            <Text style={styles.actionText}>تطبيق وإعادة تحميل</Text>
          </Pressable>
          <Text style={styles.section}>افتح الصفحة الحالية في</Text>
          <View style={styles.externalRow}>
            <Pressable style={styles.action} onPress={() => openExternal('org.mozilla.firefox')}><Text style={styles.actionText}>Firefox</Text></Pressable>
            <Pressable style={styles.action} onPress={() => openExternal('com.brave.browser')}><Text style={styles.actionText}>Brave</Text></Pressable>
          </View>
          <Text style={styles.note}>Firefox وBrave يفتحان كتطبيقين خارجيين إذا كانا مثبتين؛ لا يتم تضمين محركيهما داخل هذا المتصفح.</Text>
        </ScrollView>
      )}
      <View style={styles.toolbar}>
        <Pressable onPress={() => web.current?.goBack()} style={styles.tool}><Text style={styles.toolText}>‹</Text></Pressable>
        <Pressable onPress={() => web.current?.goForward()} style={styles.tool}><Text style={styles.toolText}>›</Text></Pressable>
        <Pressable onPress={() => web.current?.reload()} style={styles.tool}><Text style={styles.toolText}>↻</Text></Pressable>
        <Pressable onPress={() => navigate(STARTPAGE)} style={styles.tool}><Text style={styles.toolText}>⌂</Text></Pressable>
      </View>
      <View style={styles.webArea}>
        {loading && <ActivityIndicator style={styles.loader} color="#6ee7b7" />}
        <WebView
          ref={web}
          source={{uri: url}}
          userAgent={ua}
          incognito
          cacheEnabled={false}
          thirdPartyCookiesEnabled={false}
          sharedCookiesEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="never"
          setSupportMultipleWindows={false}
          injectedJavaScriptBeforeContentLoaded={injected}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onNavigationStateChange={(s) => { if (s.url) { setUrl(s.url); setAddress(s.url); } }}
          originWhitelist={['http://*', 'https://*']}
          onShouldStartLoadWithRequest={(req) => /^https?:/i.test(req.url)}
        />
      </View>
      <View style={styles.footer}><Text style={styles.footerText}>Private mode · Basic tracker guard · Protection is not absolute</Text></View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: '#0b1220'},
  header: {height: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  logo: {color: '#6ee7b7', fontSize: 18, fontWeight: '900', letterSpacing: 2},
  topBtn: {padding: 8, backgroundColor: '#1d2a3d', borderRadius: 9},
  topBtnText: {color: '#e5edf7', fontWeight: '700'},
  addressRow: {flexDirection: 'row', paddingHorizontal: 10, paddingBottom: 8, gap: 7},
  address: {flex: 1, minHeight: 44, color: '#f8fafc', backgroundColor: '#172337', borderRadius: 10, paddingHorizontal: 12, textAlign: 'left'},
  go: {backgroundColor: '#0f9f78', borderRadius: 10, paddingHorizontal: 15, justifyContent: 'center'},
  goText: {color: 'white', fontWeight: '800'},
  settings: {maxHeight: 255, marginHorizontal: 10, marginBottom: 7, padding: 12, backgroundColor: '#142033', borderRadius: 12},
  section: {color: '#6ee7b7', fontWeight: '900', fontSize: 15, marginTop: 8, marginBottom: 6, textAlign: 'right'},
  note: {color: '#aab7c8', fontSize: 12, lineHeight: 18, textAlign: 'right', marginBottom: 8},
  switchRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  settingLabel: {color: '#e5edf7', flex: 1, textAlign: 'right'},
  uaInput: {color: '#fff', backgroundColor: '#0b1220', borderRadius: 8, padding: 9, minHeight: 65, textAlign: 'left'},
  action: {backgroundColor: '#1d6658', borderRadius: 8, padding: 10, alignItems: 'center', marginVertical: 5},
  actionText: {color: 'white', fontWeight: '800'},
  externalRow: {flexDirection: 'row', gap: 8},
  toolbar: {height: 42, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#111c2d'},
  tool: {paddingHorizontal: 22, paddingVertical: 3},
  toolText: {color: '#e5edf7', fontSize: 23, fontWeight: '700'},
  webArea: {flex: 1, backgroundColor: 'white'},
  loader: {position: 'absolute', zIndex: 2, top: 8, right: 10},
  footer: {height: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b1220'},
  footerText: {color: '#718096', fontSize: 10}
});
