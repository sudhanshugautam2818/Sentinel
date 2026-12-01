const origin = (process.env.API_ORIGIN ?? 'http://localhost:4100').replace(/\/+$/, '');
const api = `${origin}/api`;
const serviceNo = process.env.SMOKE_SERVICE_NO;
const password = process.env.SMOKE_PASSWORD;

async function request(path, { token, ...options } = {}) {
  const headers = { 'content-type': 'application/json', ...options.headers };
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${api}${path}`, { ...options, headers });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${options.method ?? 'GET'} ${path} returned non-JSON (${response.status})`);
  }
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${path} failed (${response.status}): ${JSON.stringify(body)}`);
  }
  return body;
}

try {
  if (!serviceNo || !password) throw new Error('Set SMOKE_SERVICE_NO and SMOKE_PASSWORD for an explicit test account');
  const login = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ serviceNo, password }),
  });
  if (!login?.token) throw new Error('Login response did not include a token');

  const token = login.token;
  const [me, dashboard, personnel, duties, leaves, equipment, audit] = await Promise.all([
    request('/me', { token }),
    request('/dashboard', { token }),
    request('/personnel', { token }),
    request('/duties', { token }),
    request('/leaves', { token }),
    request('/equipment', { token }),
    request('/audit', { token }),
  ]);

  if (!me?.user && !me?.id && !login.user) throw new Error('/me did not return an authenticated user');
  for (const key of ['onDuty', 'onLeave', 'pendingLeaves', 'equipmentIssued', 'equipmentAvailable']) {
    if (!(key in (dashboard ?? {}))) throw new Error(`/dashboard is missing ${key}`);
  }
  for (const [name, value] of Object.entries({ personnel, duties, leaves, equipment, audit })) {
    if (value == null) throw new Error(`/${name} returned an empty response`);
  }

  console.log(`Smoke check passed: login and /me, /dashboard, /personnel, /duties, /leaves, /equipment, /audit (${origin}).`);
} catch (error) {
  console.error(`Smoke check failed: ${error.message}`);
  process.exitCode = 1;
}
