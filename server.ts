import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

interface GitHubSession {
  accessToken: string;
  user: GitHubUserProfile;
  expiresAt: number;
}

interface OAuthStateEntry {
  redirectUri: string;
  expiresAt: number;
}

interface AuthenticatedRequest extends Request {
  githubSession?: GitHubSession;
  sessionToken?: string;
}

// In-memory stores (private GitHub access tokens never leave the server)
const oauthStates = new Map<string, OAuthStateEntry>();
const githubSessions = new Map<string, GitHubSession>();

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const OWNER_REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const BRANCH_RE = /^[A-Za-z0-9._/-]{1,120}$/;
const SAFE_PATH_SEGMENT_RE = /^[A-Za-z0-9._\u4e00-\u9fa5-]+$/;

function cleanupExpiredStores() {
  const now = Date.now();
  for (const [k, v] of oauthStates.entries()) {
    if (v.expiresAt <= now) oauthStates.delete(k);
  }
  for (const [k, v] of githubSessions.entries()) {
    if (v.expiresAt <= now) githubSessions.delete(k);
  }
}

function getAppBaseUrl(): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  return `http://localhost:${PORT}`;
}

function getGitHubCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function validateOwnerRepo(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!OWNER_REPO_RE.test(trimmed) || trimmed === '.' || trimmed === '..') {
    return null;
  }
  return trimmed;
}

function validateBranch(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (
    !BRANCH_RE.test(trimmed) ||
    trimmed.startsWith('/') ||
    trimmed.endsWith('/') ||
    trimmed.includes('..') ||
    trimmed.includes('//')
  ) {
    return null;
  }
  return trimmed;
}

function sanitizeRepoFilePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/^\/+/, '').replace(/\/+$/, '');
  if (!normalized || normalized.length > 180 || normalized.includes('\\')) {
    return null;
  }
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !SAFE_PATH_SEGMENT_RE.test(seg)) {
      return null;
    }
  }
  const finalPath = normalized.toLowerCase().endsWith('.json')
    ? normalized
    : `${normalized}.json`;
  return finalPath;
}

function encodeGitHubPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function githubApiFetch(
  accessToken: string,
  apiPath: string,
  init: RequestInit = {}
): Promise<globalThis.Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  headers.set('User-Agent', 'SanGuoSha-DIY-Forge');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`https://api.github.com${apiPath}`, {
    ...init,
    headers,
  });
}

function requireGitHubSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  cleanupExpiredStores();
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]{32,128})$/);
  if (!match) {
    res.status(401).json({ error: '请先连接 GitHub 账号。' });
    return;
  }
  const token = match[1];
  const session = githubSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    githubSessions.delete(token);
    res.status(401).json({ error: 'GitHub 登录状态已失效，请重新连接。' });
    return;
  }
  req.githubSession = session;
  req.sessionToken = token;
  next();
}

function renderPopupCallbackHtml(payload: Record<string, unknown>, messageText: string): string {
  const safeJson = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  const safeText = messageText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <title>GitHub 授权回调</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #111215;
        color: #f3efe6;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
      }
      .box {
        padding: 24px 28px;
        border-radius: 12px;
        background: #181a1f;
        border: 1px solid rgba(200, 162, 83, 0.35);
        text-align: center;
        max-width: 360px;
      }
      p { margin: 0; font-size: 14px; line-height: 1.6; }
    </style>
  </head>
  <body>
    <div class="box">
      <p>${safeText}</p>
    </div>
    <script>
      (function () {
        var payload = ${safeJson};
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, '*');
          setTimeout(function () { window.close(); }, 350);
        }
      })();
    </script>
  </body>
</html>`;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Standard JSON parser for regular API routes
  app.use('/api/github/repos', express.json({ limit: '1mb' }));
  app.use('/api/github/logout', express.json({ limit: '64kb' }));
  // Larger body limit for deck sync containing custom base64 general portraits
  app.use('/api/github/sync/push', express.json({ limit: '25mb' }));

  // 1. Check whether GitHub OAuth env secrets are configured
  app.get('/api/github/config', (_req, res) => {
    const creds = getGitHubCredentials();
    const callbackUrl = `${getAppBaseUrl()}/auth/github/callback`;
    res.json({
      configured: Boolean(creds),
      callbackUrl,
    });
  });

  // 2. Construct GitHub OAuth authorization URL (popup opens GitHub directly)
  app.get('/api/github/auth-url', (_req, res) => {
    cleanupExpiredStores();
    const creds = getGitHubCredentials();
    if (!creds) {
      res.status(503).json({
        error: '尚未配置 GitHub OAuth 密钥，请先在环境变量中设置 GITHUB_CLIENT_ID 与 GITHUB_CLIENT_SECRET。',
        callbackUrl: `${getAppBaseUrl()}/auth/github/callback`,
      });
      return;
    }

    const redirectUri = `${getAppBaseUrl()}/auth/github/callback`;
    const state = crypto.randomBytes(24).toString('hex');
    oauthStates.set(state, {
      redirectUri,
      expiresAt: Date.now() + STATE_TTL_MS,
    });

    const params = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: redirectUri,
      scope: 'repo',
      state,
      allow_signup: 'true',
    });

    res.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
  });

  // 3. GitHub OAuth callback (handles both trailing slash and non-trailing slash)
  const handleGitHubCallback = async (req: Request, res: Response) => {
    cleanupExpiredStores();
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error.trim() : '';

    if (oauthError) {
      res
        .status(400)
        .type('html')
        .send(
          renderPopupCallbackHtml(
            { type: 'GITHUB_OAUTH_ERROR', message: '已取消或拒绝 GitHub 授权。' },
            '已取消 GitHub 授权，窗口即将关闭。'
          )
        );
      return;
    }

    const storedState = state ? oauthStates.get(state) : undefined;
    if (state) oauthStates.delete(state);

    if (!code || !storedState || storedState.expiresAt <= Date.now()) {
      res
        .status(400)
        .type('html')
        .send(
          renderPopupCallbackHtml(
            { type: 'GITHUB_OAUTH_ERROR', message: '授权校验已过期，请重新点击连接 GitHub。' },
            '授权状态校验失败，请关闭窗口后重试。'
          )
        );
      return;
    }

    const creds = getGitHubCredentials();
    if (!creds) {
      res
        .status(503)
        .type('html')
        .send(
          renderPopupCallbackHtml(
            { type: 'GITHUB_OAUTH_ERROR', message: '服务端未配置 GitHub OAuth 密钥。' },
            '服务端未配置 GitHub OAuth 密钥。'
          )
        );
      return;
    }

    try {
      // Exchange authorization code for access token
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'SanGuoSha-DIY-Forge',
        },
        body: JSON.stringify({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code,
          redirect_uri: storedState.redirectUri,
        }),
      });

      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenJson.access_token) {
        res
          .status(400)
          .type('html')
          .send(
            renderPopupCallbackHtml(
              {
                type: 'GITHUB_OAUTH_ERROR',
                message: tokenJson.error_description || '换取 GitHub 访问令牌失败。',
              },
              '授权失败，请关闭窗口后重试。'
            )
          );
        return;
      }

      // Fetch authenticated GitHub profile
      const userRes = await githubApiFetch(tokenJson.access_token, '/user');
      if (!userRes.ok) {
        res
          .status(502)
          .type('html')
          .send(
            renderPopupCallbackHtml(
              { type: 'GITHUB_OAUTH_ERROR', message: '读取 GitHub 用户信息失败。' },
              '读取用户信息失败，请重试。'
            )
          );
        return;
      }

      const userData = (await userRes.json()) as GitHubUserProfile;
      const user: GitHubUserProfile = {
        login: userData.login,
        name: userData.name ?? null,
        avatar_url: userData.avatar_url,
        html_url: userData.html_url,
      };

      const sessionToken = crypto.randomBytes(32).toString('hex');
      githubSessions.set(sessionToken, {
        accessToken: tokenJson.access_token,
        user,
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res
        .status(200)
        .type('html')
        .send(
          renderPopupCallbackHtml(
            {
              type: 'GITHUB_OAUTH_SUCCESS',
              sessionToken,
              user,
            },
            `已连接 GitHub 账号 @${user.login}，正在返回工坊...`
          )
        );
    } catch {
      res
        .status(500)
        .type('html')
        .send(
          renderPopupCallbackHtml(
            { type: 'GITHUB_OAUTH_ERROR', message: '连接 GitHub 服务时发生网络异常。' },
            '网络异常，请关闭窗口后重试。'
          )
        );
    }
  };

  app.get(['/auth/github/callback', '/auth/github/callback/'], handleGitHubCallback);

  // 4. Authenticated GitHub user info
  app.get('/api/github/me', requireGitHubSession, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.githubSession!.user });
  });

  // 5. Logout (revoke server-side session token)
  app.post('/api/github/logout', requireGitHubSession, (req: AuthenticatedRequest, res) => {
    if (req.sessionToken) {
      githubSessions.delete(req.sessionToken);
    }
    res.json({ ok: true });
  });

  // 6. List user's GitHub repositories
  app.get('/api/github/repos', requireGitHubSession, async (req: AuthenticatedRequest, res) => {
    try {
      const ghRes = await githubApiFetch(
        req.githubSession!.accessToken,
        '/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator'
      );
      if (!ghRes.ok) {
        const errBody = await ghRes.text();
        res.status(ghRes.status).json({
          error: '获取 GitHub 仓库列表失败。',
          detail: errBody.slice(0, 200),
        });
        return;
      }

      const rawRepos = (await ghRes.json()) as Array<{
        id: number;
        name: string;
        full_name: string;
        private: boolean;
        default_branch: string;
        html_url: string;
        owner: { login: string };
      }>;

      res.json({
        repos: rawRepos.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          owner: r.owner.login,
          isPrivate: r.private,
          defaultBranch: r.default_branch || 'main',
          htmlUrl: r.html_url,
        })),
      });
    } catch {
      res.status(502).json({ error: '访问 GitHub API 时出现网络错误。' });
    }
  });

  // 7. Create a new GitHub repository dedicated for syncing the general deck
  app.post('/api/github/repos', requireGitHubSession, async (req: AuthenticatedRequest, res) => {
    const repoName = validateOwnerRepo(req.body?.name);
    if (!repoName) {
      res.status(400).json({
        error: '仓库名称只能包含英文字母、数字、连字符、下划线或点号。',
      });
      return;
    }
    const isPrivate = req.body?.isPrivate !== false;
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 200)
        : '三国杀 DIY 武将库云同步仓库';

    try {
      const ghRes = await githubApiFetch(req.githubSession!.accessToken, '/user/repos', {
        method: 'POST',
        body: JSON.stringify({
          name: repoName,
          description,
          private: isPrivate,
          auto_init: true,
        }),
      });

      const data = (await ghRes.json()) as {
        id?: number;
        name?: string;
        full_name?: string;
        private?: boolean;
        default_branch?: string;
        html_url?: string;
        owner?: { login: string };
        message?: string;
      };

      if (!ghRes.ok || !data.name || !data.owner?.login) {
        res.status(ghRes.status === 422 ? 409 : ghRes.status).json({
          error:
            ghRes.status === 422
              ? '该仓库名已存在或不可用，请更换名称或直接从列表中选择。'
              : data.message || '创建 GitHub 仓库失败。',
        });
        return;
      }

      res.status(201).json({
        repo: {
          id: data.id,
          name: data.name,
          fullName: data.full_name,
          owner: data.owner.login,
          isPrivate: Boolean(data.private),
          defaultBranch: data.default_branch || 'main',
          htmlUrl: data.html_url,
        },
      });
    } catch {
      res.status(502).json({ error: '创建 GitHub 仓库时发生网络错误。' });
    }
  });

  // 8. Push (sync/save) general deck JSON to GitHub repository
  app.post('/api/github/sync/push', requireGitHubSession, async (req: AuthenticatedRequest, res) => {
    const owner = validateOwnerRepo(req.body?.owner);
    const repo = validateOwnerRepo(req.body?.repo);
    const branch = validateBranch(req.body?.branch || 'main');
    const filePath = sanitizeRepoFilePath(req.body?.filePath || 'sgs-generals-deck.json');
    const deck = req.body?.deck;

    if (!owner || !repo) {
      res.status(400).json({ error: '无效的 GitHub 仓库归属或名称。' });
      return;
    }
    if (!branch) {
      res.status(400).json({ error: '无效的分支名称。' });
      return;
    }
    if (!filePath) {
      res.status(400).json({ error: '无效的同步文件路径，请使用合法的 .json 路径。' });
      return;
    }
    if (!Array.isArray(deck)) {
      res.status(400).json({ error: '武将库数据格式无效。' });
      return;
    }

    const encodedPath = encodeGitHubPath(filePath);
    const contentEndpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/contents/${encodedPath}`;

    try {
      // Check if file already exists to obtain its SHA for update
      let existingSha: string | undefined;
      const checkRes = await githubApiFetch(
        req.githubSession!.accessToken,
        `${contentEndpoint}?ref=${encodeURIComponent(branch)}`
      );
      if (checkRes.ok) {
        const existingData = (await checkRes.json()) as { sha?: string; type?: string };
        if (existingData.type === 'file' && typeof existingData.sha === 'string') {
          existingSha = existingData.sha;
        }
      } else if (checkRes.status !== 404) {
        const errJson = (await checkRes.json().catch(() => ({}))) as { message?: string };
        res.status(checkRes.status).json({
          error: errJson.message || '无法读取目标仓库文件状态，请确认分支名称和仓库写入权限。',
        });
        return;
      }

      const syncedAt = new Date().toISOString();
      const payloadObj = {
        schemaVersion: 1,
        syncedAt,
        count: deck.length,
        generals: deck,
      };
      const base64Content = Buffer.from(
        JSON.stringify(payloadObj, null, 2),
        'utf-8'
      ).toString('base64');

      const commitMessage =
        typeof req.body?.message === 'string' && req.body.message.trim()
          ? req.body.message.trim().slice(0, 120)
          : `chore(deck): 同步 ${deck.length} 张自定义武将牌 (${syncedAt.slice(0, 16).replace('T', ' ')})`;

      const putRes = await githubApiFetch(req.githubSession!.accessToken, contentEndpoint, {
        method: 'PUT',
        body: JSON.stringify({
          message: commitMessage,
          content: base64Content,
          branch,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });

      const putData = (await putRes.json()) as {
        content?: { html_url?: string; sha?: string };
        commit?: { sha?: string; html_url?: string };
        message?: string;
      };

      if (!putRes.ok) {
        res.status(putRes.status).json({
          error: putData.message || '提交武将库到 GitHub 失败，请检查分支是否存在。',
        });
        return;
      }

      res.json({
        ok: true,
        count: deck.length,
        syncedAt,
        commitSha: putData.commit?.sha || '',
        commitUrl: putData.commit?.html_url || '',
        fileUrl: putData.content?.html_url || '',
      });
    } catch {
      res.status(502).json({ error: '同步上传到 GitHub 时出现网络异常。' });
    }
  });

  // 9. Pull (restore/merge) general deck JSON from GitHub repository
  app.get('/api/github/sync/pull', requireGitHubSession, async (req: AuthenticatedRequest, res) => {
    const owner = validateOwnerRepo(req.query.owner);
    const repo = validateOwnerRepo(req.query.repo);
    const branch = validateBranch(req.query.branch || 'main');
    const filePath = sanitizeRepoFilePath(req.query.filePath || 'sgs-generals-deck.json');

    if (!owner || !repo || !branch || !filePath) {
      res.status(400).json({ error: '仓库名、分支或文件路径参数无效。' });
      return;
    }

    const encodedPath = encodeGitHubPath(filePath);
    const contentEndpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;

    try {
      const ghRes = await githubApiFetch(req.githubSession!.accessToken, contentEndpoint);
      if (ghRes.status === 404) {
        res.status(404).json({
          error: `仓库 ${owner}/${repo} 的 ${branch} 分支中尚未找到 ${filePath}，请先点击上传同步。`,
        });
        return;
      }
      if (!ghRes.ok) {
        const errJson = (await ghRes.json().catch(() => ({}))) as { message?: string };
        res.status(ghRes.status).json({
          error: errJson.message || '从 GitHub 拉取武将库失败。',
        });
        return;
      }

      const fileData = (await ghRes.json()) as {
        content?: string;
        encoding?: string;
        sha?: string;
        size?: number;
      };

      let rawJsonText = '';
      if (fileData.content && fileData.encoding === 'base64') {
        rawJsonText = Buffer.from(fileData.content.replace(/\n/g, ''), 'base64').toString('utf-8');
      } else if (fileData.sha) {
        // Files larger than 1MB use Git Blobs API cleanly
        const blobRes = await githubApiFetch(
          req.githubSession!.accessToken,
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(fileData.sha)}`
        );
        if (!blobRes.ok) {
          res.status(blobRes.status).json({ error: '读取大体积武将库文件失败。' });
          return;
        }
        const blobData = (await blobRes.json()) as { content?: string };
        rawJsonText = Buffer.from((blobData.content || '').replace(/\n/g, ''), 'base64').toString(
          'utf-8'
        );
      } else {
        res.status(422).json({ error: '无法解析远程文件内容。' });
        return;
      }

      const parsed = JSON.parse(rawJsonText) as
        | { generals?: unknown[]; syncedAt?: string }
        | unknown[];

      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.generals)
        ? parsed.generals
        : null;

      if (!list) {
        res.status(422).json({ error: '远程 JSON 文件不包含有效的武将库数组。' });
        return;
      }

      res.json({
        ok: true,
        generals: list,
        syncedAt: !Array.isArray(parsed) && typeof parsed.syncedAt === 'string' ? parsed.syncedAt : null,
      });
    } catch {
      res.status(502).json({ error: '解析或拉取 GitHub 武将库文件失败。' });
    }
  });

  // Mount Vite middleware in development or serve built static files in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App not built');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
