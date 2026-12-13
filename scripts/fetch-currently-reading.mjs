// Snapshot the Goodreads "currently reading" shelf into public/ so the site never fetches Goodreads at runtime.
// Goodreads dropped the shelf RSS feed, so this reads the public profile page instead.
import { writeFile } from 'node:fs/promises';

const PROFILE_URL = 'https://www.goodreads.com/user/show/182676242-derek';
const OUT_FILE = new URL('../public/currently-reading.json', import.meta.url);

const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

function parseBooks(html) {
  const start = html.indexOf('id="currentlyReadingReviews"');
  if (start === -1) return [];
  const section = html.slice(start, html.indexOf('bigBoxBottom', start));
  const pattern =
    /class="bookTitle" href="([^"]+)">([^<]+)<\/a>[\s\S]*?class="authorName" href="[^"]+">([^<]+)<\/a>/g;
  return [...section.matchAll(pattern)].map(([, href, title, author]) => ({
    title: decode(title),
    author: decode(author),
    link: new URL(href, PROFILE_URL).href,
  }));
}

try {
  const response = await fetch(PROFILE_URL, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const books = parseBooks(await response.text());
  await writeFile(OUT_FILE, JSON.stringify(books, null, 2) + '\n');
  console.log(`Wrote ${books.length} currently reading book(s)`);
} catch (error) {
  // Keep the last committed snapshot rather than failing the deploy
  console.warn(`Could not refresh currently reading, keeping existing file: ${error.message}`);
}
