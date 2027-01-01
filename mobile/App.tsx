import { useState } from 'react';
import { Platform, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import RecordingScreen from './screens/RecordingScreen';
import ItineraryScreen from './screens/ItineraryScreen';
import type { SS } from './types';

const C = { bg: '#080808', surface: '#0e0e0e', border: '#1a1a1a', orange: '#FF6600', sub: '#666', text: '#e8e8e8' };

type Tab = 'rec' | 'itinerary';

export default function App() {
  const [tab, setTab]                     = useState<Tab>('rec');
  const [gpsTriggeredSS, setGPSTriggeredSS] = useState<SS | null>(null);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>INSTA360<Text style={{ color: C.orange }}> SCHEDULER</Text></Text>
      </View>

      {/* Tab bar */}
      <View style={s.tabBar}>
        {([['rec', '🎥 録画'], ['itinerary', '🗺 イテナリー']] as [Tab, string][]).map(([key, label]) => (
          <TouchableOpacity key={key} style={[s.tab, tab === key && s.tabActive]} onPress={() => setTab(key)}>
            <Text style={[s.tabText, tab === key && s.tabTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Screens */}
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1, display: tab === 'rec' ? 'flex' : 'none' }}>
          <RecordingScreen
            gpsTriggeredSS={gpsTriggeredSS}
            onGPSTriggerConsumed={() => setGPSTriggeredSS(null)}
          />
        </View>
        <View style={{ flex: 1, display: tab === 'itinerary' ? 'flex' : 'none' }}>
          <ItineraryScreen
            onGPSTrigger={ss => {
              setGPSTriggeredSS(ss);
              setTab('rec');   // Auto-switch to recording tab
            }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: C.bg },
  header:         { paddingHorizontal: 16, paddingTop: Platform.OS === 'android' ? 12 : 4, paddingBottom: 8 },
  title:          { fontSize: 20, fontWeight: '900', color: C.text, letterSpacing: 1, fontFamily: Platform.OS === 'ios' ? 'Helvetica Neue' : 'sans-serif-condensed' },
  tabBar:         { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface },
  tab:            { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:      { borderBottomWidth: 2, borderBottomColor: C.orange },
  tabText:        { color: C.sub, fontSize: 13, fontWeight: '600' },
  tabTextActive:  { color: C.orange },
});
