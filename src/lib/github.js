// Minimal GitHub REST client for the /write editor. Drafts live on `draft/<slug>` branches.
const API = 'https://api.github.com/repos/dereklwh/dereklwh.github.io';
export const ACTIONS_URL = 'https://github.com/dereklwh/dereklwh.github.io/actions/workflows/publish-draft.yml';
const DRAFT_PREFIX = 'draft/';

export const draftBranch = (slug) => `${DRAFT_PREFIX}${slug}`;
export const postPath = (slug) => `src/blog/${slug}.md`;

export class GitHubError extends Error {
  constructor(status, body) {
    super(body?.message || `GitHub request failed (${status})`);
    this.status = status;
    this.body = body;
  }
}

async function request(token, path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new GitHubError(response.status, data);
  return data;
}

// atob/btoa only handle Latin-1, so go through bytes to keep emoji and accents intact
function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function decodeBase64(base64) {
  const binary = atob(base64.replace(/\n/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export const checkToken = (token) => request(token, '');

export async function listDrafts(token) {
  const refs = await request(token, `/git/matching-refs/heads/${DRAFT_PREFIX}`);
  return refs.map((ref) => ref.ref.replace(`refs/heads/${DRAFT_PREFIX}`, ''));
}

export async function getFile(token, path, ref) {
  const file = await request(token, `/contents/${path}?ref=${encodeURIComponent(ref)}`);
  return { text: decodeBase64(file.content), sha: file.sha };
}

async function ensureBranch(token, branch) {
  try {
    await request(token, `/git/ref/heads/${branch}`);
  } catch (error) {
    if (error.status !== 404) throw error;
    const main = await request(token, '/git/ref/heads/main');
    await request(token, '/git/refs', {
      method: 'POST',
      body: { ref: `refs/heads/${branch}`, sha: main.object.sha },
    });
  }
}

// `sha` is the blob we last loaded or saved; GitHub rejects the write (409) if the file moved on since
export async function saveDraft(token, slug, markdown, sha) {
  const branch = draftBranch(slug);
  await ensureBranch(token, branch);
  const result = await request(token, `/contents/${postPath(slug)}`, {
    method: 'PUT',
    body: {
      message: `content(blog): draft ${slug}`,
      content: encodeBase64(markdown),
      branch,
      ...(sha ? { sha } : {}),
    },
  });
  return result.content.sha;
}

export const deleteDraft = (token, slug) =>
  request(token, `/git/refs/heads/${draftBranch(slug)}`, { method: 'DELETE' });

export const publishDraft = (token, slug) =>
  request(token, '/actions/workflows/publish-draft.yml/dispatches', {
    method: 'POST',
    body: { ref: 'main', inputs: { slug } },
  });
