const COOKIE_NAME = 'magireco_auth';
const COOKIE_MAX_AGE = 86400 * 3650; // ~10 years

interface Env {
  ASSETS: Fetcher;
  SITE_PASSWORD: string;
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getLoginPage(): string {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>マギレコ判別 - ログイン</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Hiragino Sans', sans-serif;
      background: #0C0816; color: #F3E8FF; display: flex; align-items: center;
      justify-content: center; min-height: 100vh; }
    .card { background: rgba(139, 92, 246, 0.07); border: 1px solid rgba(139, 92, 246, 0.18);
      border-radius: 16px; padding: 32px; width: 100%; max-width: 360px; }
    h1 { font-size: 20px; font-weight: 800; margin-bottom: 8px; }
    p { font-size: 13px; color: rgba(196, 181, 253, 0.6); margin-bottom: 20px; }
    input { width: 100%; padding: 12px 16px; border-radius: 10px; border: 1px solid rgba(139, 92, 246, 0.18);
      background: rgba(139, 92, 246, 0.05); color: #F3E8FF; font-size: 16px; margin-bottom: 12px;
      outline: none; }
    input:focus { border-color: #9333EA; }
    button { width: 100%; padding: 12px; border-radius: 10px; border: none;
      background: linear-gradient(135deg, #6B21A8, #9333EA); color: #fff;
      font-size: 14px; font-weight: 700; cursor: pointer; }
    .error { color: #F43F5E; font-size: 13px; margin-bottom: 12px; display: none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>マギレコ設定判別</h1>
    <p>パスワードを入力してください</p>
    <div class="error" id="error">パスワードが違います</div>
    <form method="POST">
      <input type="password" name="password" placeholder="パスワード" autofocus />
      <button type="submit">入る</button>
    </form>
  </div>
  <script>
    if (location.search.includes('error=1')) document.getElementById('error').style.display = 'block';
  </script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // POST = login attempt
    if (request.method === 'POST') {
      const formData = await request.formData();
      const password = formData.get('password') as string | null;

      if (!password || !env.SITE_PASSWORD) {
        return new Response(null, { status: 302, headers: { Location: '/?error=1' } });
      }

      const inputHash = await hashPassword(password);
      const expectedHash = await hashPassword(env.SITE_PASSWORD);

      if (inputHash === expectedHash) {
        const response = new Response(null, { status: 302, headers: { Location: '/' } });
        response.headers.append(
          'Set-Cookie',
          `${COOKIE_NAME}=${inputHash}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`
        );
        return response;
      }

      return new Response(null, { status: 302, headers: { Location: '/?error=1' } });
    }

    // GET = check cookie
    const cookie = request.headers.get('Cookie') || '';
    const match = cookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));

    if (match && env.SITE_PASSWORD) {
      const expectedHash = await hashPassword(env.SITE_PASSWORD);
      if (match[1] === expectedHash) {
        return env.ASSETS.fetch(request);
      }
    }

    return new Response(getLoginPage(), {
      headers: { 'Content-Type': 'text/html;charset=UTF-8' },
    });
  },
};
