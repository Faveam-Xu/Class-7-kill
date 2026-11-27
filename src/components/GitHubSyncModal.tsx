import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  FolderPlus,
  GitBranch,
  Github,
  Loader2,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import type { GeneralCardData } from '../types/card';

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubAuthState {
  sessionToken: string;
  user: GitHubUser;
}

interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

interface SyncTargetPrefs {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
}

interface GitHubSyncModalProps {
  auth: GitHubAuthState | null;
  onAuthChange: (next: GitHubAuthState | null) => void;
  savedDeck: GeneralCardData[];
  currentDraft: GeneralCardData;
  onSaveDraftAndGetDeck: () => GeneralCardData[];
  onMergeDeck: (remoteCards: GeneralCardData[]) => number;
  onReplaceDeck: (remoteCards: GeneralCardData[]) => void;
  onClose: () => void;
}

const STORAGE_KEY_SYNC_TARGET = 'sgs_github_sync_target_v1';

function loadTargetPrefs(): SyncTargetPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYNC_TARGET);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SyncTargetPrefs>;
      return {
        owner: typeof p.owner === 'string' ? p.owner : '',
        repo: typeof p.repo === 'string' ? p.repo : '',
        branch: typeof p.branch === 'string' && p.branch.trim() ? p.branch : 'main',
        filePath:
          typeof p.filePath === 'string' && p.filePath.trim()
            ? p.filePath
            : 'sgs-generals-deck.json',
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    owner: '',
    repo: '',
    branch: 'main',
    filePath: 'sgs-generals-deck.json',
  };
}

function isSafeGitHubUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
  } catch {
    return false;
  }
}

export function GitHubSyncModal({
  auth,
  onAuthChange,
  savedDeck,
  currentDraft,
  onSaveDraftAndGetDeck,
  onMergeDeck,
  onReplaceDeck,
  onClose,
}: GitHubSyncModalProps) {
  const [configLoading, setConfigLoading] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(true);
  const [callbackUrl, setCallbackUrl] = useState('');
  const [copiedCb, setCopiedCb] = useState(false);

  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [target, setTarget] = useState<SyncTargetPrefs>(() => loadTargetPrefs());

  const [showCreateRepo, setShowCreateRepo] = useState(false);
  const [newRepoName, setNewRepoName] = useState('sgs-diy-generals');
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);

  const [includeDraft, setIncludeDraft] = useState(savedDeck.length === 0);
  const [syncBusy, setSyncBusy] = useState<'connect' | 'push' | 'merge' | 'replace' | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  // Persist non-sensitive repository target preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SYNC_TARGET, JSON.stringify(target));
    } catch {
      // Ignore storage errors
    }
  }, [target]);

  const checkConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const res = await fetch('/api/github/config');
      if (res.ok) {
        const data = (await res.json()) as { configured: boolean; callbackUrl: string };
        setOauthConfigured(Boolean(data.configured));
        setCallbackUrl(data.callbackUrl || `${window.location.origin}/auth/github/callback`);
      } else {
        setCallbackUrl(`${window.location.origin}/auth/github/callback`);
      }
    } catch {
      setCallbackUrl(`${window.location.origin}/auth/github/callback`);
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    checkConfig();
  }, [checkConfig]);

  const fetchRepos = useCallback(
    async (sessionToken: string) => {
      setLoadingRepos(true);
      try {
        const res = await fetch('/api/github/repos', {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (res.status === 401) {
          onAuthChange(null);
          setStatusMessage({
            type: 'error',
            text: 'GitHub 会话已过期，请重新连接账号。',
          });
          return;
        }
        const data = (await res.json()) as { repos?: GitHubRepoItem[]; error?: string };
        if (!res.ok || !Array.isArray(data.repos)) {
          setStatusMessage({
            type: 'error',
            text: data.error || '加载仓库列表失败。',
          });
          return;
        }
        setRepos(data.repos);
        setTarget((prev) => {
          if (
            prev.owner &&
            prev.repo &&
            data.repos!.some((r) => r.owner === prev.owner && r.name === prev.repo)
          ) {
            return prev;
          }
          const first = data.repos![0];
          if (!first) return prev;
          return {
            ...prev,
            owner: first.owner,
            repo: first.name,
            branch: first.defaultBranch || 'main',
          };
        });
      } catch {
        setStatusMessage({ type: 'error', text: '网络异常，无法读取 GitHub 仓库列表。' });
      } finally {
        setLoadingRepos(false);
      }
    },
    [onAuthChange]
  );

  useEffect(() => {
    if (auth?.sessionToken) {
      fetchRepos(auth.sessionToken);
    }
  }, [auth?.sessionToken, fetchRepos]);

  // Listen for OAuth popup postMessage callback
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        origin !== window.location.origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost')
      ) {
        return;
      }
      if (event.data?.type === 'GITHUB_OAUTH_SUCCESS') {
        const sessionToken =
          typeof event.data.sessionToken === 'string' ? event.data.sessionToken : '';
        const user = event.data.user as GitHubUser | undefined;
        if (sessionToken && user?.login) {
          onAuthChange({ sessionToken, user });
          setStatusMessage({
            type: 'success',
            text: `已成功连接 GitHub 账号 @${user.login}`,
          });
        }
        setSyncBusy(null);
      } else if (event.data?.type === 'GITHUB_OAUTH_ERROR') {
        setStatusMessage({
          type: 'error',
          text:
            typeof event.data.message === 'string'
              ? event.data.message
              : 'GitHub 授权未完成，请重试。',
        });
        setSyncBusy(null);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onAuthChange]);

  const handleConnectGitHub = async () => {
    setSyncBusy('connect');
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/auth-url');
      const data = (await res.json()) as { url?: string; error?: string; callbackUrl?: string };
      if (!res.ok || !data.url) {
        if (data.callbackUrl) setCallbackUrl(data.callbackUrl);
        setOauthConfigured(false);
        setStatusMessage({
          type: 'error',
          text: data.error || '无法发起 GitHub 授权，请检查 OAuth 环境变量配置。',
        });
        setSyncBusy(null);
        return;
      }

      const popup = window.open(
        data.url,
        'github_oauth_popup',
        'width=620,height=720,noopener=no'
      );
      if (!popup) {
        setStatusMessage({
          type: 'error',
          text: '浏览器拦截了授权弹窗，请允许本页面弹出窗口后再次点击连接。',
        });
        setSyncBusy(null);
        return;
      }

      // Reset busy flag if user manually closes the popup without finishing
      const pollTimer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(pollTimer);
          setSyncBusy((curr) => (curr === 'connect' ? null : curr));
        }
      }, 600);
    } catch {
      setStatusMessage({ type: 'error', text: '请求授权链接失败，请检查网络连接。' });
      setSyncBusy(null);
    }
  };

  const handleDisconnect = async () => {
    if (auth?.sessionToken) {
      await fetch('/api/github/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.sessionToken}` },
      }).catch(() => {});
    }
    onAuthChange(null);
    setRepos([]);
    setStatusMessage(null);
  };

  const handleCreateRepo = async () => {
    if (!auth?.sessionToken) return;
    const trimmed = newRepoName.trim();
    if (!trimmed) {
      setStatusMessage({ type: 'error', text: '请输入新仓库名称（英文、数字或连字符）。' });
      return;
    }
    setCreatingRepo(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/repos', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: trimmed,
          isPrivate: newRepoPrivate,
          description: '七班杀 / 三国杀 DIY 武将库云同步仓库',
        }),
      });
      const data = (await res.json()) as { repo?: GitHubRepoItem; error?: string };
      if (!res.ok || !data.repo) {
        setStatusMessage({ type: 'error', text: data.error || '创建仓库失败。' });
        return;
      }
      setRepos((prev) => [data.repo!, ...prev]);
      setTarget((prev) => ({
        ...prev,
        owner: data.repo!.owner,
        repo: data.repo!.name,
        branch: data.repo!.defaultBranch || 'main',
      }));
      setShowCreateRepo(false);
      setStatusMessage({
        type: 'success',
        text: `已创建仓库 ${data.repo.fullName} 并自动选中，现在可以直接上传武将库。`,
        linkUrl: data.repo.htmlUrl,
        linkLabel: '查看仓库',
      });
    } catch {
      setStatusMessage({ type: 'error', text: '创建仓库时发生网络错误。' });
    } finally {
      setCreatingRepo(false);
    }
  };

  const handlePushDeck = async () => {
    if (!auth?.sessionToken) return;
    if (!target.owner || !target.repo) {
      setStatusMessage({ type: 'error', text: '请先选择一个目标 GitHub 仓库或新建仓库。' });
      return;
    }

    const deckToSync = includeDraft ? onSaveDraftAndGetDeck() : savedDeck;
    if (deckToSync.length === 0) {
      setStatusMessage({
        type: 'error',
        text: '当前武将库为空，请先勾选“同时保存当前编辑武将”或在工坊点击保存武将。',
      });
      return;
    }

    setSyncBusy('push');
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/sync/push', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          owner: target.owner,
          repo: target.repo,
          branch: target.branch.trim() || 'main',
          filePath: target.filePath.trim() || 'sgs-generals-deck.json',
          deck: deckToSync,
        }),
      });

      if (res.status === 401) {
        onAuthChange(null);
        setStatusMessage({ type: 'error', text: 'GitHub 登录已过期，请重新连接。' });
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        count?: number;
        fileUrl?: string;
        commitUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setStatusMessage({ type: 'error', text: data.error || '同步上传失败。' });
        return;
      }

      setStatusMessage({
        type: 'success',
        text: `已成功将 ${data.count ?? deckToSync.length} 张武将牌同步提交到 ${target.owner}/${target.repo}！`,
        linkUrl: data.fileUrl || data.commitUrl,
        linkLabel: '在 GitHub 查看文件',
      });
    } catch {
      setStatusMessage({ type: 'error', text: '上传同步失败，请检查网络或文件体积。' });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePullDeck = async (mode: 'merge' | 'replace') => {
    if (!auth?.sessionToken) return;
    if (!target.owner || !target.repo) {
      setStatusMessage({ type: 'error', text: '请先选择要拉取的 GitHub 仓库。' });
      return;
    }
    if (mode === 'replace' && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setConfirmReplace(false);
    setSyncBusy(mode);
    setStatusMessage(null);

    try {
      const params = new URLSearchParams({
        owner: target.owner,
        repo: target.repo,
        branch: target.branch.trim() || 'main',
        filePath: target.filePath.trim() || 'sgs-generals-deck.json',
      });
      const res = await fetch(`/api/github/sync/pull?${params.toString()}`, {
        headers: { Authorization: `Bearer ${auth.sessionToken}` },
      });

      if (res.status === 401) {
        onAuthChange(null);
        setStatusMessage({ type: 'error', text: 'GitHub 登录已过期，请重新连接。' });
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        generals?: GeneralCardData[];
        error?: string;
      };

      if (!res.ok || !data.ok || !Array.isArray(data.generals)) {
        setStatusMessage({ type: 'error', text: data.error || '拉取远程武将库失败。' });
        return;
      }

      const validCards = data.generals.filter(
        (item) => item && typeof item.name === 'string' && Array.isArray(item.skills)
      );

      if (validCards.length === 0) {
        setStatusMessage({ type: 'error', text: '远程同步文件中没有有效的武将牌数据。' });
        return;
      }

      if (mode === 'merge') {
        const addedOrUpdated = onMergeDeck(validCards);
        setStatusMessage({
          type: 'success',
          text: `已从 GitHub 拉取并合并 ${addedOrUpdated} 张武将牌到本地武将库。`,
        });
      } else {
        onReplaceDeck(validCards);
        setStatusMessage({
          type: 'success',
          text: `已使用 GitHub 云端的 ${validCards.length} 张武将牌更新本地武将库。`,
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: '从 GitHub 拉取时发生网络错误。' });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleCopyCallback = async () => {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCb(true);
      window.setTimeout(() => setCopiedCb(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const selectedRepoKey = target.owner && target.repo ? `${target.owner}/${target.repo}` : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GitHub 武将库云同步"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] max-h-[90vh] flex flex-col rounded-2xl bg-[#16181c] border border-white/12 shadow-[0_28px_72px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Github className="w-5 h-5 text-[#d8b566]" />
            <div>
              <h2 className="font-serif-sc text-lg font-bold text-[#f3efe6]">
                GitHub 武将库云同步
              </h2>
              <p className="text-xs text-[#9d9990] mt-0.5">
                将 DIY 武将库（含自定义立绘、技能与构图）直接保存至你的 GitHub 仓库
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭同步窗口"
            className="p-2 rounded-lg text-[#9d9990] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {statusMessage && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                  : 'bg-red-950/45 border-red-500/40 text-red-200'
              }`}
            >
              <span>{statusMessage.text}</span>
              {statusMessage.linkUrl && isSafeGitHubUrl(statusMessage.linkUrl) && (
                <a
                  href={statusMessage.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline hover:text-white whitespace-nowrap"
                >
                  <span>{statusMessage.linkLabel || '查看'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {!auth ? (
            /* STEP 1: NOT CONNECTED */
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-[#111215] border border-white/8 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#f3efe6]">
                    授权连接 GitHub 账号
                  </h3>
                  <p className="text-xs leading-relaxed text-[#9d9990]">
                    连接后可一键选择或新建私有/公开仓库，将本地武将库 JSON 档案推送到 GitHub 长期留存，也能在任意设备拉取恢复。
                  </p>
                </div>

                {configLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#9d9990] py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>正在检测 GitHub OAuth 配置...</span>
                  </div>
                ) : oauthConfigured ? (
                  <button
                    type="button"
                    onClick={handleConnectGitHub}
                    disabled={syncBusy === 'connect'}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#dbb96b] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {syncBusy === 'connect' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Github className="w-4 h-4" />
                    )}
                    <span>
                      {syncBusy === 'connect' ? '请在弹出窗口完成 GitHub 授权...' : '连接 GitHub 账号'}
                    </span>
                  </button>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="text-xs text-[#e8c674] font-medium">
                      首次启用前，请先在 GitHub 创建 OAuth App 并在 AI Studio Secrets 填入密钥：
                    </div>
                    <ol className="text-xs text-[#b8b3a8] space-y-2 list-decimal pl-4 leading-relaxed">
                      <li>
                        前往 GitHub Developer Settings（<span className="text-[#f3efe6]">github.com/settings/developers</span>）新建一个 OAuth App。
                      </li>
                      <li>
                        将以下回调地址填入 <span className="text-[#f3efe6]">Authorization callback URL</span>：
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <code className="flex-1 px-2.5 py-1.5 rounded bg-[#181a1f] border border-white/10 text-[11px] font-mono-tabular text-[#f5dda0] truncate">
                            {callbackUrl}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyCallback}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1e2128] border border-white/10 text-[11px] text-[#e6e1d6] hover:border-[#c8a253]/60 cursor-pointer shrink-0"
                          >
                            {copiedCb ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedCb ? '已复制' : '复制'}</span>
                          </button>
                        </div>
                      </li>
                      <li>
                        在 AI Studio 设置面板（Secrets）中添加环境变量{' '}
                        <code className="px-1 py-0.5 rounded bg-white/8 text-[#f5dda0]">
                          GITHUB_CLIENT_ID
                        </code>{' '}
                        和{' '}
                        <code className="px-1 py-0.5 rounded bg-white/8 text-[#f5dda0]">
                          GITHUB_CLIENT_SECRET
                        </code>
                        ，然后点击下方重新检测。
                      </li>
                    </ol>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={checkConfig}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#23262e] border border-[#c8a253]/50 text-[#f5dda0] hover:bg-[#c8a253]/18 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>已配置，重新检测</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* STEP 2: CONNECTED — REPO PICKER & SYNC CONTROLS */
            <>
              {/* Account Row */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#111215] border border-white/8">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={auth.user.avatar_url}
                    alt={auth.user.login}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full border border-[#c8a253]/50 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#f3efe6] truncate">
                      {auth.user.name || auth.user.login}
                    </div>
                    <div className="text-xs text-[#9d9990] font-mono-tabular truncate">
                      @{auth.user.login}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-white/10 text-[#a39f96] hover:text-red-300 hover:border-red-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>断开连接</span>
                </button>
              </div>

              {/* Repository & Path Selection */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#d8b566]">
                    目标 GitHub 仓库与同步路径
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fetchRepos(auth.sessionToken)}
                      disabled={loadingRepos}
                      className="inline-flex items-center gap-1 text-xs text-[#9d9990] hover:text-white cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingRepos ? 'animate-spin' : ''}`} />
                      <span>刷新列表</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreateRepo((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs text-[#c8a253] hover:text-[#f2d68a] cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>{showCreateRepo ? '取消新建' : '新建仓库'}</span>
                    </button>
                  </div>
                </div>

                {showCreateRepo && (
                  <div className="p-3.5 rounded-xl bg-[#111215] border border-[#c8a253]/35 space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newRepoName}
                        onChange={(e) => setNewRepoName(e.target.value)}
                        placeholder="输入新仓库名，例如：sgs-diy-generals"
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#181a1f] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                      />
                      <button
                        type="button"
                        onClick={handleCreateRepo}
                        disabled={creatingRepo}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#dbb96b] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        {creatingRepo && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>立即创建</span>
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-[#b8b3a8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRepoPrivate}
                        onChange={(e) => setNewRepoPrivate(e.target.checked)}
                        className="accent-[#c8a253]"
                      />
                      <span>设为私有仓库（Private，仅自己可见）</span>
                    </label>
                  </div>
                )}

                <div className="space-y-2.5">
                  <label className="block space-y-1">
                    <span className="block text-xs text-[#9d9990]">选择仓库</span>
                    <select
                      value={selectedRepoKey}
                      onChange={(e) => {
                        const found = repos.find((r) => r.fullName === e.target.value);
                        if (found) {
                          setTarget((prev) => ({
                            ...prev,
                            owner: found.owner,
                            repo: found.name,
                            branch: found.defaultBranch || 'main',
                          }));
                        }
                      }}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                    >
                      {repos.length === 0 ? (
                        <option value="">
                          {loadingRepos ? '正在加载你的仓库...' : '暂无可用仓库，请点击右上角「新建仓库」'}
                        </option>
                      ) : (
                        repos.map((r) => (
                          <option key={r.id} value={r.fullName}>
                            {r.fullName} {r.isPrivate ? '（私有）' : '（公开）'}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="flex items-center gap-1 text-xs text-[#9d9990]">
                        <GitBranch className="w-3 h-3" />
                        <span>目标分支</span>
                      </span>
                      <input
                        type="text"
                        value={target.branch}
                        onChange={(e) =>
                          setTarget((prev) => ({ ...prev, branch: e.target.value }))
                        }
                        placeholder="main"
                        className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="block text-xs text-[#9d9990]">保存文件名 (.json)</span>
                      <input
                        type="text"
                        value={target.filePath}
                        onChange={(e) =>
                          setTarget((prev) => ({ ...prev, filePath: e.target.value }))
                        }
                        placeholder="sgs-generals-deck.json"
                        className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg bg-[#111215] border border-white/10 text-[#f3efe6] focus:outline-none focus:border-[#c8a253]/70"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/8" />

              {/* Push & Pull Action Cards */}
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs text-[#cfc9bc] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDraft}
                    onChange={(e) => setIncludeDraft(e.target.checked)}
                    className="accent-[#c8a253]"
                  />
                  <span>
                    上传时同时将当前工坊正在编辑的「{currentDraft.name || '未命名武将'}」存入武将库并一并同步
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handlePushDeck}
                  disabled={syncBusy !== null || !selectedRepoKey}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#c8a253] text-[#14120e] hover:bg-[#dbb96b] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  {syncBusy === 'push' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  <span>
                    {syncBusy === 'push'
                      ? '正在提交同步至 GitHub...'
                      : `同步保存武将库到 GitHub（当前库内 ${savedDeck.length} 张）`}
                  </span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePullDeck('merge')}
                    disabled={syncBusy !== null || !selectedRepoKey}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#111215] border border-white/12 text-[#ece7dc] hover:border-[#c8a253]/60 hover:text-[#f5dda0] disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    {syncBusy === 'merge' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudDownload className="w-3.5 h-3.5 text-[#d8b566]" />
                    )}
                    <span>从 GitHub 合并到本地</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePullDeck('replace')}
                    disabled={syncBusy !== null || !selectedRepoKey}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-45 ${
                      confirmReplace
                        ? 'bg-red-950/60 border-red-500/60 text-red-200'
                        : 'bg-[#111215] border-white/12 text-[#b8b3a8] hover:border-red-400/40 hover:text-red-200'
                    }`}
                  >
                    {syncBusy === 'replace' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudDownload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {confirmReplace ? '再次点击确认覆盖本地' : '从 GitHub 覆盖本地'}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
