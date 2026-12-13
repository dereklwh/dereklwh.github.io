import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PostArticle from '../components/PostArticle';
import posts, { parseFrontmatter, toPost } from '../lib/posts.js';
import { countTags } from '../lib/tags.js';
import {
  ACTIONS_URL,
  checkToken,
  deleteDraft,
  getFile,
  listDrafts,
  postPath,
  publishDraft,
  saveDraft,
} from '../lib/github.js';
import useTitle from '../hooks/useTitle.js';

const TOKEN_KEY = 'blog-editor';
const LOCAL_PREFIX = 'blog-editor:draft:';
const NEW_KEY = 'new';
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Softened Turbo Vision palette: slate desktop, grey bars, sage selection, amber focus
const fieldClass =
  'w-full border-0 bg-[#1A2236] px-2 py-1 text-[#EEF1F6] placeholder:text-[#C8CFDB]/50 [color-scheme:dark] focus:outline-2 focus:outline-[#E2C275] disabled:text-[#C8CFDB]/60';
const barButton =
  'px-2 py-0.5 text-[#1F2638] hover:bg-[#92ACA0] focus-visible:bg-[#92ACA0] focus-visible:outline-none disabled:text-[#6B7385] disabled:hover:bg-transparent';
const pushButton =
  'bg-[#8DB596] px-4 py-1 text-[#1F2638] shadow-[4px_4px_0_#141B2B] active:translate-x-1 active:translate-y-1 active:shadow-none focus-visible:outline-2 focus-visible:outline-[#E2C275] disabled:bg-[#6B7385] disabled:shadow-none';

const knownTags = countTags(posts).map((tag) => tag.name);
const splitTags = (text) =>
  text
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

// Tags stay a comma string in the doc so the frontmatter format doesn't change
function TagPicker({ id, value, onChange, className = '' }) {
  const [open, setOpen] = useState(false);
  const [newTag, setNewTag] = useState('');
  const rootRef = useRef(null);
  const selected = splitTags(value);
  const options = [...knownTags, ...selected.filter((tag) => !knownTags.includes(tag))];

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const setTags = (tags) => onChange(tags.join(', '));
  const toggle = (tag) => setTags(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag]);

  const addNewTag = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const tag = newTag.replace(/,/g, '').trim();
    if (tag && !selected.includes(tag)) setTags([...selected, tag]);
    setNewTag('');
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`${fieldClass} flex items-center justify-between gap-2 text-left`}
      >
        <span className={`truncate ${selected.length ? '' : 'text-[#C8CFDB]/50'}`}>
          {selected.length ? selected.join(', ') : 'Pick tags...'}
        </span>
        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 border-2 border-[#7D889C] bg-[#232D45] p-1 shadow-[6px_6px_0_#141B2B]">
          <ul className="max-h-60 overflow-auto overscroll-contain">
            {options.map((tag) => {
              const checked = selected.includes(tag);
              return (
                <li key={tag}>
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggle(tag)}
                    className="w-full px-2 py-0.5 text-left hover:bg-[#92ACA0] hover:text-[#1F2638] focus-visible:bg-[#92ACA0] focus-visible:text-[#1F2638] focus-visible:outline-none"
                  >
                    {checked ? '[x]' : '[ ]'} {tag}
                  </button>
                </li>
              );
            })}
          </ul>
          <input
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={addNewTag}
            placeholder="New tag, then Enter"
            aria-label="New tag"
            className={`${fieldClass} mt-1`}
          />
        </div>
      )}
    </div>
  );
}

function Frame({ title, active = false, className = '', bodyClassName = '', children }) {
  return (
    <section
      className={`relative min-h-0 flex-col border-[#7D889C] shadow-[6px_6px_0_#141B2B] ${
        active ? 'border-4 border-double' : 'border-2'
      } ${className}`}
    >
      <h2 className="absolute -top-3 left-1/2 max-w-[80%] -translate-x-1/2 truncate bg-[#232D45] px-2 text-[#EEF1F6]">
        {title}
      </h2>
      <div className={`flex min-h-0 flex-1 flex-col ${bodyClassName}`}>{children}</div>
    </section>
  );
}

// Local calendar day, which is what a post date means
const today = () => new Date().toLocaleDateString('en-CA');

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// While typing, keep a trailing dash so "my-" can become "my-post"
const slugifyTyping = (text) => slugify(`${text}x`).replace(/x$/, '');

const emptyDoc = () => ({
  slug: '',
  title: '',
  date: today(),
  tags: '',
  body: '',
  sha: null,
  onBranch: false,
  slugTouched: false,
});

function toMarkdown(doc) {
  return `---\ntitle: ${doc.title.trim()}\ndate: ${doc.date}\ntags: ${doc.tags.trim()}\n---\n\n${doc.body.trim()}\n`;
}

function fromMarkdown(slug, text) {
  const { data, content } = parseFrontmatter(text);
  return {
    ...emptyDoc(),
    slug,
    title: data.title || '',
    date: data.date || today(),
    tags: (data.tags || []).join(', '),
    body: content,
    slugTouched: true,
  };
}

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked; the branch is still the real copy
  }
}

function TokenSetup({ onSave }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setChecking(true);
    setError('');
    try {
      await checkToken(value.trim());
      onSave(value.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#232D45] p-6 font-mono">
      <form
        onSubmit={submit}
        className="relative w-full max-w-lg border-4 border-double border-[#1F2638] bg-[#B9C0CC] p-6 pt-8 text-[#1F2638] shadow-[8px_8px_0_#141B2B]"
      >
        <h1 className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#B9C0CC] px-2 text-lg">Connect GitHub</h1>
        <p className="leading-relaxed">
          Drafts are saved as <code>draft/&lt;slug&gt;</code> branches and publishing runs a GitHub Action, so this
          page needs a fine-grained token for this repo only, with Contents and Actions set to read and write. It
          stays in this browser.
        </p>
        <label className="mt-5 block">
          Token:
          <input
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="github_pat_..."
            className={`${fieldClass} mt-1`}
            autoComplete="off"
            autoFocus
          />
        </label>
        {error && <p className="mt-3 bg-[#A85553] px-2 py-1 text-[#EEF1F6]">{error}</p>}
        <div className="mt-6 flex items-center justify-between gap-3">
          <a
            href="https://github.com/settings/personal-access-tokens/new"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#232D45] underline"
          >
            Create a token
          </a>
          <button type="submit" className={pushButton} disabled={!value.trim() || checking}>
            {checking ? 'Checking...' : 'Connect'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function WritePage() {
  useTitle('Write');
  const [token, setToken] = useState(() => readStorage(TOKEN_KEY)?.token ?? null);
  const [drafts, setDrafts] = useState([]);
  const [doc, setDoc] = useState(() => readStorage(LOCAL_PREFIX + NEW_KEY)?.doc ?? emptyDoc());
  const [savedMarkdown, setSavedMarkdown] = useState(null);
  const [status, setStatus] = useState({ kind: 'idle', message: '' });
  const [tab, setTab] = useState('write');
  const [publishing, setPublishing] = useState(false);

  const markdown = useMemo(() => toMarkdown(doc), [doc]);
  const dirty = markdown !== savedMarkdown;
  const busy = status.kind === 'working';
  // Preview trails typing slightly so long posts never make the textarea lag
  const deferredMarkdown = useDeferredValue(markdown);
  const preview = useMemo(() => toPost(doc.slug || 'untitled', deferredMarkdown), [doc.slug, deferredMarkdown]);
  const words = doc.body.trim() ? doc.body.trim().split(/\s+/).length : 0;
  const localKey = LOCAL_PREFIX + (doc.onBranch ? doc.slug : NEW_KEY);

  const fail = (error) => setStatus({ kind: 'error', message: error.message });

  const refreshDrafts = useCallback(async () => {
    if (!token) return;
    try {
      setDrafts(await listDrafts(token));
    } catch (error) {
      if (error.status === 401) {
        writeStorage(TOKEN_KEY, null);
        setToken(null);
      }
      setStatus({ kind: 'error', message: error.message });
    }
  }, [token]);

  useEffect(() => {
    refreshDrafts();
  }, [refreshDrafts]);

  // Keep every keystroke locally so a closed tab never loses work between commits
  useEffect(() => {
    if (dirty) writeStorage(localKey, { doc, baseSha: doc.sha });
  }, [doc, dirty, localKey]);

  const connect = (value) => {
    writeStorage(TOKEN_KEY, { token: value });
    setToken(value);
  };

  const disconnect = () => {
    writeStorage(TOKEN_KEY, null);
    setToken(null);
    setDrafts([]);
  };

  const confirmDiscard = () => !dirty || window.confirm('You have unsaved changes. Discard them?');

  const update = (changes) => {
    setPublishing(false);
    setStatus((current) => (current.kind === 'working' ? current : { kind: 'idle', message: '' }));
    setDoc((current) => {
      const next = { ...current, ...changes };
      if ('title' in changes && !current.slugTouched && !current.onBranch) next.slug = slugify(changes.title);
      return next;
    });
  };

  const newDraft = () => {
    if (!confirmDiscard()) return;
    writeStorage(LOCAL_PREFIX + NEW_KEY, null);
    setDoc(emptyDoc());
    setSavedMarkdown(null);
    setStatus({ kind: 'idle', message: '' });
  };

  const openFrom = async (slug, ref, onBranch) => {
    if (!confirmDiscard()) return;
    setStatus({ kind: 'working', message: `Loading ${slug}...` });
    try {
      const { text, sha } = await getFile(token, postPath(slug), ref);
      const remote = { ...fromMarkdown(slug, text), sha, onBranch };
      const local = onBranch ? readStorage(LOCAL_PREFIX + slug) : null;
      // Only trust the local copy if it was built on top of the version the branch still has
      const restore = local && local.baseSha === sha;
      setDoc(restore ? local.doc : remote);
      setSavedMarkdown(onBranch ? toMarkdown(remote) : null);
      setStatus({ kind: 'idle', message: restore ? 'Restored unsaved changes from this browser' : '' });
    } catch (error) {
      fail(error);
    }
  };

  const openDraft = (slug) => openFrom(slug, `draft/${slug}`, true);

  const editPublished = (slug) => {
    if (!slug) return;
    if (drafts.includes(slug)) openDraft(slug);
    else openFrom(slug, 'main', false);
  };

  const save = async () => {
    if (!doc.title.trim()) return fail(new Error('Add a title first'));
    if (!SLUG_PATTERN.test(doc.slug)) return fail(new Error('Slug can only use a-z, 0-9 and single dashes between words'));
    setStatus({ kind: 'working', message: 'Saving draft...' });
    try {
      const sha = await saveDraft(token, doc.slug, markdown, doc.sha);
      writeStorage(localKey, null);
      setDoc((current) => ({ ...current, sha, onBranch: true }));
      setSavedMarkdown(markdown);
      setDrafts((current) => (current.includes(doc.slug) ? current : [...current, doc.slug].sort()));
      setStatus({ kind: 'idle', message: `Saved to draft/${doc.slug}` });
      return true;
    } catch (error) {
      if (error.status === 422 && !doc.sha) {
        fail(new Error(`A post named "${doc.slug}" already exists. Pick another slug or use Edit published.`));
      } else if (error.status === 409) {
        fail(new Error('This draft changed somewhere else. Reopen it to get the latest version.'));
      } else {
        fail(error);
      }
      return false;
    }
  };

  const publish = async () => {
    if (!window.confirm(`Publish "${doc.title}" to the blog?`)) return;
    if ((dirty || !doc.onBranch) && !(await save())) return;
    setStatus({ kind: 'working', message: 'Starting publish...' });
    try {
      await publishDraft(token, doc.slug);
      writeStorage(LOCAL_PREFIX + doc.slug, null);
      setDrafts((current) => current.filter((slug) => slug !== doc.slug));
      setPublishing(true);
      setDoc(emptyDoc());
      setSavedMarkdown(null);
      setStatus({ kind: 'idle', message: `Publishing ${doc.slug}. It goes live once the deploy finishes (about 2 minutes).` });
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the draft "${doc.slug}"? This removes its branch.`)) return;
    setStatus({ kind: 'working', message: 'Deleting draft...' });
    try {
      await deleteDraft(token, doc.slug);
      writeStorage(LOCAL_PREFIX + doc.slug, null);
      setDrafts((current) => current.filter((slug) => slug !== doc.slug));
      setDoc(emptyDoc());
      setSavedMarkdown(null);
      setStatus({ kind: 'idle', message: 'Draft deleted' });
    } catch (error) {
      fail(error);
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!token) return <TokenSetup onSave={connect} />;

  const fileName = doc.slug ? `src/blog/${doc.slug}.md` : 'untitled.md';
  const statusText =
    status.message || (dirty ? 'Unsaved changes' : doc.onBranch ? `Saved to draft/${doc.slug}` : 'New draft');

  return (
    <div className="flex min-h-screen flex-col bg-[#232D45] font-mono text-sm text-[#C8CFDB] selection:bg-[#92ACA0] selection:text-[#1F2638] lg:h-screen">
      <nav aria-label="Editor" className="flex flex-wrap items-center gap-1 bg-[#B9C0CC] px-2 py-1 text-[#1F2638]">
        <span className="mr-3 px-2 font-bold">write.exe</span>
        <button type="button" onClick={newDraft} className={barButton}>
          New
        </button>
        <button type="button" onClick={save} disabled={busy || (!dirty && doc.onBranch)} className={barButton}>
          Save draft <kbd className="text-[#6B7385]">⌘S</kbd>
        </button>
        <button type="button" onClick={publish} disabled={busy || !doc.title.trim()} className={barButton}>
          Publish
        </button>
        {doc.onBranch && (
          <button type="button" onClick={remove} disabled={busy} className={`${barButton} text-[#8A3B39]`}>
            Delete
          </button>
        )}
        <Link to="/blog" className={`${barButton} ml-auto`}>
          ← Blog
        </Link>
      </nav>

      <div className="grid min-h-0 flex-1 gap-8 p-6 pt-8 lg:grid-cols-[15rem_minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <Frame title="drafts" className="flex" bodyClassName="gap-6 overflow-auto p-3 pt-4">
          {drafts.length === 0 ? (
            <p>
              C:\BLOG&gt; no drafts yet
              <span aria-hidden="true" className="ml-1 inline-block w-2 animate-pulse bg-[#C8CFDB] motion-reduce:animate-none">
                &nbsp;
              </span>
            </p>
          ) : (
            <ul>
              {drafts.map((slug) => {
                const current = doc.onBranch && doc.slug === slug;
                return (
                  <li key={slug}>
                    <button
                      type="button"
                      onClick={() => openDraft(slug)}
                      aria-current={current || undefined}
                      className={`w-full truncate px-1 text-left focus-visible:outline-2 focus-visible:outline-[#E2C275] ${
                        current ? 'bg-[#92ACA0] text-[#1F2638]' : 'hover:bg-white/10'
                      }`}
                    >
                      {current ? '> ' : '  '}
                      {slug}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <label className="block">
            Edit published:
            <select value="" onChange={(e) => editPublished(e.target.value)} className={`${fieldClass} mt-1`}>
              <option value="">Pick a post...</option>
              {posts.map((post) => (
                <option key={post.slug} value={post.slug}>
                  {post.title}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={disconnect}
            className="mt-auto self-start text-[#C8CFDB]/70 hover:text-[#EEF1F6] focus-visible:outline-2 focus-visible:outline-[#E2C275]"
          >
            Forget token
          </button>
        </Frame>

        <div className="flex min-h-0 flex-col gap-8">
          <div className="flex gap-2 lg:hidden" role="tablist">
            {['write', 'preview'].map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={tab === name}
                onClick={() => setTab(name)}
                className={`px-3 py-0.5 capitalize ${tab === name ? 'bg-[#92ACA0] text-[#1F2638]' : 'bg-[#B9C0CC] text-[#1F2638]'}`}
              >
                {name}
              </button>
            ))}
          </div>

          <Frame
            title={`${fileName}${dirty ? ' *' : ''}`}
            active
            className={`flex-1 ${tab === 'write' ? 'flex' : 'hidden lg:flex'}`}
            bodyClassName="p-3 pt-4"
          >
            <div className="grid gap-x-3 gap-y-2 sm:grid-cols-[auto_1fr_auto_1fr] sm:items-center">
              <label htmlFor="post-title">Title:</label>
              <input
                id="post-title"
                value={doc.title}
                onChange={(e) => update({ title: e.target.value })}
                className={`${fieldClass} sm:col-span-3`}
              />
              <label htmlFor="post-slug">Slug:</label>
              <input
                id="post-slug"
                value={doc.slug}
                disabled={doc.onBranch || doc.sha !== null}
                title={doc.onBranch || doc.sha !== null ? 'The slug is fixed once saved because it names the branch' : undefined}
                onChange={(e) => update({ slug: slugifyTyping(e.target.value), slugTouched: true })}
                onBlur={() => update({ slug: slugify(doc.slug) })}
                className={fieldClass}
              />
              <label htmlFor="post-date">Date:</label>
              <input
                id="post-date"
                type="date"
                value={doc.date}
                onChange={(e) => update({ date: e.target.value })}
                className={fieldClass}
              />
              <label htmlFor="post-tags">Tags:</label>
              <TagPicker
                id="post-tags"
                value={doc.tags}
                onChange={(tags) => update({ tags })}
                className="sm:col-span-3"
              />
            </div>
            <div aria-hidden="true" className="my-3 border-t border-dashed border-[#7D889C]/40" />
            <textarea
              aria-label="Post body in Markdown"
              value={doc.body}
              onChange={(e) => update({ body: e.target.value })}
              placeholder="Write in Markdown..."
              spellCheck
              className="min-h-[50vh] flex-1 resize-none bg-transparent leading-relaxed text-[#EEF1F6] caret-[#E2C275] placeholder:text-[#C8CFDB]/50 focus:outline-none lg:min-h-0"
            />
          </Frame>
        </div>

        <Frame
          title="preview"
          className={tab === 'preview' ? 'flex' : 'hidden lg:flex'}
          bodyClassName="overflow-auto bg-paper p-8 font-sans text-base text-ink dark:bg-forest dark:text-fog"
        >
          <PostArticle post={preview} linkTags={false} />
        </Frame>
      </div>

      <footer className="flex flex-wrap items-center gap-x-4 bg-[#B9C0CC] px-3 py-1 text-[#1F2638]">
        <p role="status" className={`mr-auto ${status.kind === 'error' ? 'bg-[#A85553] px-2 text-[#EEF1F6]' : ''}`}>
          {statusText}
          {publishing && status.kind !== 'error' && (
            <>
              {' '}
              <a href={ACTIONS_URL} target="_blank" rel="noopener noreferrer" className="text-[#232D45] underline">
                View progress
              </a>
            </>
          )}
        </p>
        <span>{words} words</span>
        <span>{preview.readingTime} min read</span>
      </footer>
    </div>
  );
}
