import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const MarkdownLink = ({ href, children, ...props }) => {
  const external = /^https?:\/\//.test(href);
  return (
    <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...props}>
      {children}
    </a>
  );
};

const remarkPlugins = [remarkGfm];
const components = { a: MarkdownLink };

// Shared by the live post page and the editor preview so a draft looks exactly like it will once published
export default function PostArticle({ post, linkTags = true }) {
  return (
    <>
      <header className="mb-10 border-b border-ink/10 pb-8 dark:border-fog/10">
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-ink/60 dark:text-fog/60">
          <time dateTime={post.date}>{post.displayDate}</time>
          <span aria-hidden="true">·</span>
          <span>{post.readingTime} min read</span>
        </div>
        <h1 className="font-display text-5xl leading-[1.05] md:text-6xl">{post.title}</h1>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {post.tags.map((tag) =>
            linkTags ? (
              <Link key={tag} to={`/blog?tag=${encodeURIComponent(tag)}`} className="tag">
                {tag}
              </Link>
            ) : (
              <span key={tag} className="tag">
                {tag}
              </span>
            )
          )}
        </div>
      </header>

      <article className="prose prose-lg max-w-none dark:prose-invert">
        <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
          {post.content}
        </ReactMarkdown>
      </article>
    </>
  );
}
