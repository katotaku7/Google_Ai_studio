// Insta360 カメラを Wi-Fi 経由で操作するための小さな道具箱（OSC API）
// 公式ドキュメント: https://insta360develop.github.io/Insta360-Developer_Docs/en/x/osc/api/

export type CameraAddress = { ip: string; port: string };

// Insta360 の OSC は、この 3 つのヘッダーを付けて送るよう指定している
const HEADERS = {
  'Content-Type': 'application/json;charset=utf-8',
  Accept: 'application/json',
  'X-XSRF-Protected': '1',
};

const TIMEOUT_MS = 5000;

function baseUrl({ ip, port }: CameraAddress) {
  return `http://${ip.trim()}:${port.trim() || '80'}`;
}

// 5 秒で返事がなければあきらめる fetch
async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('タイムアウト（カメラから返事がありません）');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// カメラの基本情報（機種名など）を取る。接続テストに使う
export async function getInfo(cam: CameraAddress): Promise<{ model?: string }> {
  const res = await fetchWithTimeout(`${baseUrl(cam)}/osc/info`, { headers: HEADERS });
  if (!res.ok) throw new Error(`カメラが応答しましたがエラーでした（${res.status}）`);
  return res.json();
}

// OSC コマンドを 1 つ送り、失敗していたら日本語のエラーにして投げる
async function execute(cam: CameraAddress, name: string, parameters?: object) {
  const body = parameters ? { name, parameters } : { name };
  const res = await fetchWithTimeout(`${baseUrl(cam)}/osc/commands/execute`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify(body),
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // 本文が JSON でないときは下のチェックに任せる
  }

  if (!res.ok || data?.state === 'error' || data?.error) {
    const detail = data?.error?.message || data?.error?.code || `HTTP ${res.status}`;
    throw new Error(`${name} が失敗しました（${detail}）`);
  }
  return data;
}

// 動画モードに切り替える（写真モードのまま録画開始すると写真が 1 枚撮れるだけになるため）
export function setVideoMode(cam: CameraAddress) {
  return execute(cam, 'camera.setOptions', { options: { captureMode: 'video' } });
}

export function startCapture(cam: CameraAddress) {
  return execute(cam, 'camera.startCapture');
}

// 録画停止。成功すると results.fileUrls に保存された動画ファイルの場所が入る
export async function stopCapture(cam: CameraAddress): Promise<string[]> {
  const data = await execute(cam, 'camera.stopCapture');
  return data?.results?.fileUrls ?? [];
}
