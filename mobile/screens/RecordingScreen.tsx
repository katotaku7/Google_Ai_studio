import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useKeepAwake } from 'expo-keep-awake';
import type { SS } from '../types';

const C = {
  bg: '#080808', surface: '#111111', border: '#1f1f1f',
  orange: '#FF6600', muted: '#555555', text: '#e8e8e8',
  sub: '#888888', green: '#4ade80', red: '#ef4444',
};
const MONO = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

type Status = 'idle' | 'waiting' | 'recording' | 'error';
type ConnState = 'unknown' | 'checking' | 'ok' | 'ng';

function fmtCountdown(ms: number) {
  const t = Math.max(0, ms);
  const h = Math.floor(t / 3_600_000);
  const m = Math.floor((t % 3_600_000) / 60_000);
  const s = Math.floor((t % 60_000) / 1_000);
  return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
}
function fmtElapsed(ms: number) {
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60_000);
  const s = Math.floor((t % 60_000) / 1_000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function fmtDT(d: Date) {
  return d.toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

interface Props {
  /** SS that GPS geofencing detected — auto-populates schedule time */
  gpsTriggeredSS: SS | null;
  onGPSTriggerConsumed: () => void;
}

export default function RecordingScreen({ gpsTriggeredSS, onGPSTriggerConsumed }: Props) {
  useKeepAwake();

  const [status, setStatus]           = useState<Status>('idle');
  const [cameraIp, setCameraIp]       = useState('192.168.42.1');
  const [cameraPort, setCameraPort]   = useState('80');
  const [conn, setConn]               = useState<ConnState>('unknown');
  const [model, setModel]             = useState('');
  const [schedTime, setSchedTime]     = useState(() => {
    const d = new Date(); d.setMinutes(d.getMinutes() + 5, 0, 0); return d;
  });
  const [showPicker, setShowPicker]   = useState(false);
  const [pickerMode, setPickerMode]   = useState<'date' | 'time'>('date');
  const [countdown, setCountdown]     = useState('--:--:--');
  const [elapsed, setElapsed]         = useState('00:00');
  const [errorMsg, setErrorMsg]       = useState('');
  const [autoSSName, setAutoSSName]   = useState('');

  const tickRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const recStartRef = useRef<number>(0);

  const clearTick = () => {
    if (tickRef.current !== null) { clearInterval(tickRef.current); tickRef.current = null; }
  };

  const oscUrl = (path: string) => `http://${cameraIp}:${cameraPort}${path}`;

  // GPS trigger from ItineraryScreen
  useEffect(() => {
    if (!gpsTriggeredSS || status !== 'idle') return;

    // Build a Date from SS's date + time
    const now = new Date();
    const [hh, mm] = gpsTriggeredSS.time.split(':').map(Number);
    const target = gpsTriggeredSS.date
      ? new Date(`${gpsTriggeredSS.date}T${gpsTriggeredSS.time}:00`)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);

    if (target > now) {
      setSchedTime(target);
      setAutoSSName(gpsTriggeredSS.name);
      setStatus('waiting');
    }
    onGPSTriggerConsumed();
  }, [gpsTriggeredSS]);

  async function testConnection() {
    setConn('checking'); setModel('');
    try {
      const res = await fetch(oscUrl('/osc/info'), { signal: AbortSignal.timeout(5000) });
      if (res.ok) { const d = await res.json(); setModel(d?.model ?? ''); setConn('ok'); }
      else setConn('ng');
    } catch { setConn('ng'); }
  }

  async function startRecording() {
    try {
      const res = await fetch(oscUrl('/osc/commands/execute'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
        body: JSON.stringify({ name: 'camera.startCapture', parameters: {} }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) { recStartRef.current = Date.now(); setStatus('recording'); setElapsed('00:00'); }
      else { setErrorMsg('録画開始コマンドが拒否されました'); setStatus('error'); }
    } catch (e: any) { setErrorMsg('カメラ接続エラー: ' + (e?.message ?? '')); setStatus('error'); }
  }

  async function stopRecording() {
    clearTick();
    try { await fetch(oscUrl('/osc/commands/execute'), { method: 'POST', headers: { 'Content-Type': 'application/json;charset=utf-8' }, body: JSON.stringify({ name: 'camera.stopCapture', parameters: {} }), signal: AbortSignal.timeout(5000) }); } catch {}
    setStatus('idle'); setElapsed('00:00'); setAutoSSName('');
  }

  function schedule() {
    if (schedTime.getTime() <= Date.now()) { setErrorMsg('過去の時刻は設定できません'); setStatus('error'); return; }
    setErrorMsg(''); setStatus('waiting');
  }

  function cancel() { clearTick(); setStatus('idle'); setCountdown('--:--:--'); setAutoSSName(''); }

  useEffect(() => {
    clearTick();
    if (status === 'waiting') {
      const target = schedTime.getTime();
      tickRef.current = setInterval(() => {
        const diff = target - Date.now();
        if (diff <= 0) { clearTick(); setCountdown('00:00:00'); startRecording(); }
        else setCountdown(fmtCountdown(diff));
      }, 500);
    }
    if (status === 'recording') {
      tickRef.current = setInterval(() => setElapsed(fmtElapsed(Date.now() - recStartRef.current)), 500);
    }
    return clearTick;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function onPickerChange(_: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') {
      setShowPicker(false);
      if (!date) return;
      if (pickerMode === 'date') { setSchedTime(date); setPickerMode('time'); setShowPicker(true); }
      else { setSchedTime(date); setPickerMode('date'); }
    } else { if (date) setSchedTime(date); }
  }

  const connColor = conn === 'ok' ? C.green : conn === 'ng' ? C.red : C.sub;
  const connText  = conn === 'unknown' ? '未確認' : conn === 'checking' ? '確認中...' :
    conn === 'ok' ? `接続OK${model ? ' — ' + model : ''}` : '接続失敗 — カメラのWi-Fiに接続してください';

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">

      {/* GPS auto-schedule banner */}
      {autoSSName ? (
        <View style={s.gpsBanner}>
          <Text style={s.gpsBannerText}>📍 GPS検出: {autoSSName}</Text>
        </View>
      ) : null}

      {/* Camera Settings */}
      <View style={s.card}>
        <Text style={s.label}>カメラ設定</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} value={cameraIp}
            onChangeText={v => { setCameraIp(v); setConn('unknown'); }}
            placeholder="192.168.42.1" placeholderTextColor={C.muted}
            editable={status === 'idle'} keyboardType="numbers-and-punctuation" autoCapitalize="none" />
          <TextInput style={[s.input, { width: 68, marginLeft: 8 }]} value={cameraPort}
            onChangeText={v => { setCameraPort(v); setConn('unknown'); }}
            placeholder="80" placeholderTextColor={C.muted} editable={status === 'idle'} keyboardType="numeric" />
          <TouchableOpacity style={[s.btnSm, status !== 'idle' && s.disabled]}
            onPress={testConnection} disabled={status !== 'idle' || conn === 'checking'}>
            <Text style={s.btnSmText}>{conn === 'checking' ? '...' : '確認'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={[s.connText, { color: connColor }]}>{connText}</Text>
      </View>

      {/* Schedule */}
      <View style={s.card}>
        <Text style={s.label}>録画開始時刻</Text>
        <TouchableOpacity style={[s.timePicker, status !== 'idle' && s.disabled]}
          onPress={() => { setPickerMode('date'); setShowPicker(true); }} disabled={status !== 'idle'}>
          <Text style={s.timeText}>{fmtDT(schedTime)}</Text>
          {status === 'idle' && <Text style={{ color: C.sub, fontSize: 11 }}>タップして変更</Text>}
        </TouchableOpacity>
        {showPicker && Platform.OS === 'ios' && (
          <DateTimePicker value={schedTime} mode="datetime" display="spinner"
            onChange={onPickerChange} minimumDate={new Date(Date.now() + 60_000)}
            style={{ backgroundColor: C.bg }} textColor={C.text} />
        )}
        {showPicker && Platform.OS === 'android' && (
          <DateTimePicker value={schedTime} mode={pickerMode} display="default"
            onChange={onPickerChange} minimumDate={new Date(Date.now() + 60_000)} />
        )}
        {status === 'idle' && (
          <TouchableOpacity style={[s.btn, conn !== 'ok' && s.btnOff]} onPress={schedule} disabled={conn !== 'ok'}>
            <Text style={s.btnText}>スケジュール設定</Text>
          </TouchableOpacity>
        )}
        {status === 'waiting' && (
          <TouchableOpacity style={s.btnOutline} onPress={cancel}>
            <Text style={s.btnOutlineText}>キャンセル</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Status */}
      <View style={s.statusCard}>
        {status === 'idle' && (
          <Text style={{ color: C.sub, textAlign: 'center', fontSize: 14 }}>
            スケジュールが設定されていません{'\n'}
            <Text style={{ fontSize: 11 }}>イテナリータブでSSを選択するとGPS自動設定されます</Text>
          </Text>
        )}
        {status === 'waiting' && (
          <View style={s.center}>
            <Text style={s.smallLabel}>録画開始まで</Text>
            <Text style={[s.bigNum, { color: C.orange }]}>{countdown}</Text>
            <Text style={s.subText}>{fmtDT(schedTime)}</Text>
          </View>
        )}
        {status === 'recording' && (
          <View style={s.center}>
            <View style={s.recRow}>
              <View style={s.recDot} />
              <Text style={s.recLabel}>REC</Text>
            </View>
            <Text style={[s.bigNum, { color: C.text }]}>{elapsed}</Text>
            <TouchableOpacity style={s.stopBtn} onPress={stopRecording}>
              <Text style={s.stopText}>■  録画停止</Text>
            </TouchableOpacity>
          </View>
        )}
        {status === 'error' && (
          <View style={s.center}>
            <Text style={{ color: C.red, textAlign: 'center', marginBottom: 14 }}>{errorMsg}</Text>
            <TouchableOpacity onPress={() => { setStatus('idle'); setErrorMsg(''); }}>
              <Text style={{ color: C.sub, textDecorationLine: 'underline' }}>リセット</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll:     { flex: 1 },
  container:  { padding: 16, paddingBottom: 40 },
  gpsBanner:  { backgroundColor: '#1a2a1a', borderWidth: 1, borderColor: '#2a4a2a', borderRadius: 8, padding: 10, marginBottom: 12 },
  gpsBannerText: { color: '#4ade80', fontSize: 12, fontWeight: '700' },
  card:       { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 16, marginBottom: 12 },
  label:      { fontSize: 10, fontWeight: '700', color: C.sub, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 },
  row:        { flexDirection: 'row', alignItems: 'center' },
  input:      { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 13, fontFamily: MONO },
  btnSm:      { backgroundColor: C.border, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, marginLeft: 8 },
  btnSmText:  { color: C.text, fontSize: 12, fontWeight: '700' },
  connText:   { fontSize: 11, marginTop: 10 },
  timePicker: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 12, gap: 4 },
  timeText:   { color: C.text, fontSize: 20, fontWeight: '700', fontFamily: MONO },
  btn:        { backgroundColor: C.orange, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnOff:     { opacity: 0.3 },
  btnText:    { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  btnOutline: { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnOutlineText: { color: C.sub, fontSize: 13, fontWeight: '700' },
  statusCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 28, minHeight: 150, justifyContent: 'center', marginBottom: 12 },
  center:     { alignItems: 'center' },
  smallLabel: { color: C.sub, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 },
  bigNum:     { fontSize: 52, fontWeight: '900', fontFamily: MONO, letterSpacing: 2 },
  subText:    { color: C.sub, fontSize: 12, marginTop: 8, fontFamily: MONO },
  recRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  recDot:     { width: 10, height: 10, borderRadius: 5, backgroundColor: C.red },
  recLabel:   { color: C.red, fontSize: 11, fontWeight: '900', letterSpacing: 3 },
  stopBtn:    { marginTop: 14, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 24 },
  stopText:   { color: C.red, fontSize: 13, fontWeight: '700' },
  disabled:   { opacity: 0.4 },
});
