const SERVER_ORIGIN_KEY = 'server_origin';
const DEFAULT_SERVER_ORIGIN = 'http://192.168.221.185:8081';
const DEFAULT_API_PORT = '8081';
const MQTT_WEBSOCKET_PORT = '8083';

export function normalizeServerOrigin(input) {
  if (!input) return '';

  let value = String(input).trim();
  if (!/^https?:\/\//i.test(value)) {
    value = `http://${value}`;
  }
  value = value.replace(/\/+$/, '');

  const match = value.match(/^(https?):\/\/([^/:]+)(?::(\d+))?(?:\/.*)?$/i);
  if (!match) return '';

  const protocol = match[1].toLowerCase();
  const host = match[2];
  const port = match[3] || DEFAULT_API_PORT;
  return `${protocol}://${host}:${port}`;
}

export function getServerOrigin() {
  const stored = normalizeServerOrigin(uni.getStorageSync(SERVER_ORIGIN_KEY));
  return stored || DEFAULT_SERVER_ORIGIN;
}

export function setServerOrigin(input) {
  const normalized = normalizeServerOrigin(input);
  if (!normalized) return '';
  uni.setStorageSync(SERVER_ORIGIN_KEY, normalized);
  return normalized;
}

export function getServerHost() {
  const match = getServerOrigin().match(/^https?:\/\/([^/:]+)/i);
  return match ? match[1] : '';
}

export function getApiUrl(path = '') {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getServerOrigin()}${normalizedPath}`;
}

export function getUploadUrl() {
  return getApiUrl('/api/upload');
}

export function getMqttWebSocketUrl() {
  const origin = getServerOrigin();
  const protocol = origin.startsWith('https://') ? 'wss' : 'ws';
  return `${protocol}://${getServerHost()}:${MQTT_WEBSOCKET_PORT}/mqtt`;
}
