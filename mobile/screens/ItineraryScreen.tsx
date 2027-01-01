import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import type { SS } from '../types';
import { distanceMeters } from '../utils/location';
import { loadSSList, saveSSList } from '../utils/storage';
import { fetchAndParse } from '../utils/itineraryParser';

const C = {
  bg: '#080808', surface: '#111111', border: '#1f1f1f',
  orange: '#FF6600', muted: '#555555', text: '#e8e8e8',
  sub: '#888888', green: '#4ade80', red: '#ef4444',
  blue: '#60a5fa',
};
const MONO = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

function newId() { return `ss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

interface Props {
  onGPSTrigger: (ss: SS) => void;
}

interface EditForm {
  name: string;
  time: string;
  date: string;
  lat: string;
  lng: string;
  radius: string;
}

export default function ItineraryScreen({ onGPSTrigger }: Props) {
  const [ssList, setSsList]           = useState<SS[]>([]);
  const [loading, setLoading]         = useState(true);
  const [importUrl, setImportUrl]     = useState('');
  const [importing, setImporting]     = useState(false);
  const [importMsg, setImportMsg]     = useState('');
  const [watching, setWatching]       = useState(false);
  const [currentPos, setCurrentPos]   = useState<{ lat: number; lng: number } | null>(null);
  const [nearSS, setNearSS]           = useState<{ ss: SS; dist: number } | null>(null);
  const [editId, setEditId]           = useState<string | null>(null);
  const [showForm, setShowForm]       = useState(false);
  const [form, setForm]               = useState<EditForm>({ name: '', time: '', date: '', lat: '', lng: '', radius: '300' });
  const [locPerm, setLocPerm]         = useState(false);

  const watchRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggeredRef = useRef<Set<string>>(new Set());

  // Load persisted SS list
  useEffect(() => {
    loadSSList().then(list => { setSsList(list); setLoading(false); });
  }, []);

  // Request location permission
  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      setLocPerm(status === 'granted');
    });
  }, []);

  const persist = useCallback(async (list: SS[]) => {
    setSsList(list);
    await saveSSList(list);
  }, []);

  // GPS monitoring loop
  useEffect(() => {
    if (watchRef.current) { clearInterval(watchRef.current); watchRef.current = null; }
    if (!watching || !locPerm) return;

    const check = async () => {
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude: lat, longitude: lng } = pos.coords;
        setCurrentPos({ lat, lng });

        for (const ss of ssList) {
          if (ss.lat == null || ss.lng == null) continue;
          const dist = distanceMeters(lat, lng, ss.lat, ss.lng);
          if (dist <= ss.radius) {
            setNearSS({ ss, dist: Math.round(dist) });
            // Trigger only once per SS until user moves away
            if (!triggeredRef.current.has(ss.id)) {
              triggeredRef.current.add(ss.id);
              Alert.alert(
                '📍 SSエリアに到達',
                `${ss.name}\n開始時刻: ${ss.time}\n距離: ${Math.round(dist)}m\n\n録画スケジュールを設定しますか？`,
                [
                  { text: 'キャンセル', style: 'cancel' },
                  {
                    text: '設定する',
                    onPress: () => onGPSTrigger(ss),
                  },
                ],
              );
            }
            return;
          } else {
            // Reset trigger when moved away
            triggeredRef.current.delete(ss.id);
          }
        }
        setNearSS(null);
      } catch { /* GPS error — ignore */ }
    };

    check(); // Immediate first check
    watchRef.current = setInterval(check, 30_000);
    return () => { if (watchRef.current) clearInterval(watchRef.current); };
  }, [watching, locPerm, ssList, onGPSTrigger]);

  // ── Import from URL ──────────────────────────────────────────
  async function doImport() {
    if (!importUrl.trim()) return;
    setImporting(true); setImportMsg('');
    try {
      const parsed = await fetchAndParse(importUrl.trim());
      if (!parsed.length) { setImportMsg('SSデータが見つかりませんでした'); return; }

      const today = new Date().toISOString().slice(0, 10);
      const newEntries: SS[] = parsed.map(p => ({
        id: newId(), name: p.name, time: p.time, date: today,
        lat: null, lng: null, radius: 300,
      }));
      const merged = [
        ...ssList,
        ...newEntries.filter(n => !ssList.some(e => e.name === n.name)),
      ];
      await persist(merged);
      setImportMsg(`${newEntries.length}件のSSを取り込みました（座標は別途設定してください）`);
    } catch (e: any) {
      setImportMsg('取得失敗: ' + (e?.message ?? '接続エラー'));
    } finally { setImporting(false); }
  }

  // ── SS CRUD ──────────────────────────────────────────────────
  function openAdd() {
    setEditId(null);
    setForm({ name: '', time: '', date: new Date().toISOString().slice(0, 10), lat: '', lng: '', radius: '300' });
    setShowForm(true);
  }

  function openEdit(ss: SS) {
    setEditId(ss.id);
    setForm({ name: ss.name, time: ss.time, date: ss.date, lat: ss.lat != null ? String(ss.lat) : '', lng: ss.lng != null ? String(ss.lng) : '', radius: String(ss.radius) });
    setShowForm(true);
  }

  async function saveForm() {
    if (!form.name.trim() || !form.time.trim()) { Alert.alert('名前と時刻は必須です'); return; }
    const entry: SS = {
      id:     editId ?? newId(),
      name:   form.name.trim(),
      time:   form.time.trim(),
      date:   form.date.trim(),
      lat:    form.lat.trim() ? parseFloat(form.lat) : null,
      lng:    form.lng.trim() ? parseFloat(form.lng) : null,
      radius: parseInt(form.radius) || 300,
    };
    const updated = editId
      ? ssList.map(e => (e.id === editId ? entry : e))
      : [...ssList, entry];
    await persist(updated);
    setShowForm(false);
  }

  async function deleteEntry(id: string) {
    Alert.alert('削除', 'このSSを削除しますか？', [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: () => persist(ssList.filter(e => e.id !== id)) },
    ]);
  }

  async function useCurrentLocation() {
    if (!locPerm) { Alert.alert('位置情報の権限がありません'); return; }
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setForm(f => ({ ...f, lat: String(pos.coords.latitude.toFixed(6)), lng: String(pos.coords.longitude.toFixed(6)) }));
    } catch { Alert.alert('位置情報の取得に失敗しました'); }
  }

  // ── Render ────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.sub }}>読込中...</Text>
      </View>
    );
  }

  if (showForm) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={[s.pageTitle, { marginBottom: 16 }]}>{editId ? 'SS編集' : 'SS追加'}</Text>

        {(['name', 'time', 'date'] as const).map(key => (
          <View key={key} style={{ marginBottom: 12 }}>
            <Text style={s.fieldLabel}>{key === 'name' ? 'SS名 *' : key === 'time' ? '開始時刻 (HH:MM) *' : '日付 (YYYY-MM-DD)'}</Text>
            <TextInput style={s.input} value={form[key]} onChangeText={v => setForm(f => ({ ...f, [key]: v }))}
              placeholder={key === 'name' ? 'SS01 多久A' : key === 'time' ? '09:30' : '2026-04-04'}
              placeholderTextColor={C.muted} keyboardType={key === 'time' ? 'numbers-and-punctuation' : 'default'} autoCapitalize="none" />
          </View>
        ))}

        <Text style={s.fieldLabel}>緯度 / 経度</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} value={form.lat} onChangeText={v => setForm(f => ({ ...f, lat: v }))}
            placeholder="33.289..." placeholderTextColor={C.muted} keyboardType="decimal-pad" />
          <TextInput style={[s.input, { flex: 1, marginLeft: 8 }]} value={form.lng} onChangeText={v => setForm(f => ({ ...f, lng: v }))}
            placeholder="130.123..." placeholderTextColor={C.muted} keyboardType="decimal-pad" />
        </View>
        <TouchableOpacity style={[s.btnSm, { marginBottom: 12 }]} onPress={useCurrentLocation}>
          <Text style={s.btnSmText}>📍 現在地を使用</Text>
        </TouchableOpacity>

        <Text style={s.fieldLabel}>ジオフェンス半径 (m)</Text>
        <TextInput style={[s.input, { marginBottom: 20 }]} value={form.radius} onChangeText={v => setForm(f => ({ ...f, radius: v }))}
          placeholder="300" placeholderTextColor={C.muted} keyboardType="numeric" />

        <TouchableOpacity style={s.btn} onPress={saveForm}>
          <Text style={s.btnText}>保存</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.btnOutline, { marginTop: 10 }]} onPress={() => setShowForm(false)}>
          <Text style={s.btnOutlineText}>キャンセル</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

      {/* GPS Monitor Toggle */}
      <View style={s.card}>
        <Text style={s.label}>GPS監視</Text>
        {!locPerm && <Text style={{ color: C.red, fontSize: 11, marginBottom: 8 }}>位置情報の権限が必要です</Text>}

        <TouchableOpacity
          style={[s.btn, !locPerm && s.btnOff, watching && { backgroundColor: '#1a3a1a' }]}
          onPress={() => setWatching(w => !w)}
          disabled={!locPerm}
        >
          <Text style={[s.btnText, watching && { color: C.green }]}>
            {watching ? '🟢 GPS監視中 — タップで停止' : '▶ GPS監視を開始'}
          </Text>
        </TouchableOpacity>

        {watching && currentPos && (
          <Text style={[s.connText, { color: C.sub, marginTop: 8 }]}>
            現在地: {currentPos.lat.toFixed(5)}, {currentPos.lng.toFixed(5)}
          </Text>
        )}
        {nearSS && (
          <Text style={[s.connText, { color: C.green, marginTop: 4 }]}>
            📍 範囲内: {nearSS.ss.name} ({nearSS.dist}m)
          </Text>
        )}
      </View>

      {/* Import from URL */}
      <View style={s.card}>
        <Text style={s.label}>公式サイトから取り込み</Text>
        <Text style={{ color: C.sub, fontSize: 11, marginBottom: 8 }}>
          ネット環境がある場所でラリー公式サイトのイテナリーページのURLを入力してください
        </Text>
        <TextInput style={s.input} value={importUrl} onChangeText={setImportUrl}
          placeholder="https://example.com/itinerary" placeholderTextColor={C.muted}
          autoCapitalize="none" keyboardType="url" />
        <TouchableOpacity style={[s.btn, { marginTop: 10 }, (!importUrl.trim() || importing) && s.btnOff]}
          onPress={doImport} disabled={!importUrl.trim() || importing}>
          <Text style={s.btnText}>{importing ? '取得中...' : 'イテナリー取り込み'}</Text>
        </TouchableOpacity>
        {importMsg ? <Text style={{ color: importMsg.includes('失敗') ? C.red : C.green, fontSize: 11, marginTop: 8 }}>{importMsg}</Text> : null}
      </View>

      {/* SS List */}
      <View style={s.card}>
        <View style={[s.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
          <Text style={s.label}>SSリスト ({ssList.length})</Text>
          <TouchableOpacity onPress={openAdd}>
            <Text style={{ color: C.orange, fontSize: 13, fontWeight: '700' }}>＋ 追加</Text>
          </TouchableOpacity>
        </View>

        {ssList.length === 0 && (
          <Text style={{ color: C.muted, fontSize: 12, textAlign: 'center', paddingVertical: 12 }}>
            SSがありません。URLから取り込むか手動で追加してください。
          </Text>
        )}

        {ssList.map(ss => (
          <View key={ss.id} style={s.ssRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.ssName}>{ss.name}</Text>
              <Text style={s.ssMeta}>
                {ss.date} {ss.time}
                {ss.lat != null ? `  📍${ss.lat.toFixed(4)},${ss.lng?.toFixed(4)}` : '  ⚠ 座標未設定'}
                {`  R:${ss.radius}m`}
              </Text>
            </View>
            <TouchableOpacity style={{ marginLeft: 8, padding: 6 }} onPress={() => openEdit(ss)}>
              <Text style={{ color: C.blue, fontSize: 12 }}>編集</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginLeft: 4, padding: 6 }} onPress={() => deleteEntry(ss.id)}>
              <Text style={{ color: C.red, fontSize: 12 }}>削除</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pageTitle:    { color: C.text, fontSize: 18, fontWeight: '900' },
  card:         { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 16, marginBottom: 12 },
  label:        { fontSize: 10, fontWeight: '700', color: C.sub, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 0 },
  fieldLabel:   { color: C.sub, fontSize: 11, marginBottom: 4 },
  connText:     { fontSize: 11 },
  row:          { flexDirection: 'row', alignItems: 'center' },
  input:        { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 13, fontFamily: MONO, marginBottom: 8 },
  btnSm:        { backgroundColor: C.border, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, alignSelf: 'flex-start' },
  btnSmText:    { color: C.text, fontSize: 12, fontWeight: '700' },
  btn:          { backgroundColor: C.orange, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnOff:       { opacity: 0.3 },
  btnText:      { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  btnOutline:   { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnOutlineText: { color: C.sub, fontSize: 13, fontWeight: '700' },
  ssRow:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  ssName:       { color: C.text, fontSize: 13, fontWeight: '700' },
  ssMeta:       { color: C.sub, fontSize: 10, marginTop: 2, fontFamily: MONO },
});
