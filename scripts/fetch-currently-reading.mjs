// Snapshot the Goodreads "currently reading" shelf into public/ so the site never fetches Goodreads at runtime.
// Uses Goodreads' own website widget: the shelf RSS feed is gone and profile pages now sit behind a bot check.
import { writeFile } from 'node:fs/promises';

const WIDGETS = 'https://www.goodreads.com/review';
const SHELF_QUERY = '182676242.x?shelf=currently-reading&sort=date_updated&order=d&num_books=5&widget_id=1';
const SHELF_URL = 'https://www.goodreads.com/review/list/182676242-derek?shelf=currently-reading';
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

// Widgets are scripts holding HTML in a string, so quotes and slashes arrive escaped
async function fetchWidget(name, options = '') {
  const response = await fetch(`${WIDGETS}/${name}/${SHELF_QUERY}${options}`);
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`); // bot checks answer 202
  const script = await response.text();
  if (!script.includes('widget_code')) throw new Error('unexpected widget response');
  return script.replace(/\\n/g, '\n').replace(/\\(["'/])/g, '$1');
}

const reviewId = (html) => html.match(/\/review\/show\/(\d+)/)?.[1];

// Widget links lead to a sign-in page, but cover filenames hold the public book id
const parseBookIds = (html) =>
  new Map(
    html
      .split('gr_grid_book_container')
      .slice(1)
      .map((entry) => [reviewId(entry), entry.match(/\/books\/\w+\/(\d+)\./)?.[1]])
  );

const parseBooks = (html, bookIds) =>
  html
    .split('gr_custom_each_container_1')
    .slice(1)
    .map((entry) => {
      const title = entry.match(/gr_custom_title_1">\s*<a [^>]*>([^<]+)</)?.[1];
      const author = entry.match(/gr_custom_author_1">\s*by <a [^>]*>([^<]+)</)?.[1];
      if (!title || !author) throw new Error('could not parse a book');
      const bookId = bookIds.get(reviewId(entry));
      return {
        title: decode(title),
        author: decode(author),
        link: bookId ? `https://www.goodreads.com/book/show/${bookId}` : SHELF_URL,
      };
    });

try {
  const [list, covers] = await Promise.all([
    fetchWidget('custom_widget', '&show_title=1&show_author=1'),
    fetchWidget('grid_widget'),
  ]);
  const books = parseBooks(list, parseBookIds(covers));
  await writeFile(OUT_FILE, JSON.stringify(books, null, 2) + '\n');
  console.log(`Wrote ${books.length} currently reading book(s)`);
} catch (error) {
  // Keep the last committed snapshot rather than failing the deploy
  console.warn(`Could not refresh currently reading, keeping existing file: ${error.message}`);
}
