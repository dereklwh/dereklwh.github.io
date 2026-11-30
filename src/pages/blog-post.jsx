import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import BackButton from '../components/BackButton';
import PostArticle from '../components/PostArticle';
import posts, { getPost } from '../lib/posts.js';
import useTitle from '../hooks/useTitle.js';

function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-16 z-40 h-0.5 origin-left bg-sage"
      style={{ scaleX }}
    />
  );
}

const BlogPost = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const post = getPost(slug);
  useTitle(post ? post.title : 'Post not found');

  if (!post) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <BackButton label="Back to blog" className="mb-8" onClick={() => navigate('/blog')} />
        <article className="card p-8">
          <p className="eyebrow">404</p>
          <h1 className="mt-2 font-display text-4xl">Post not found</h1>
          <p className="mt-2 text-ink/70 dark:text-fog/70">
            The post for <code>{slug}</code> does not exist.
          </p>
        </article>
      </div>
    );
  }

  const index = posts.indexOf(post);
  const newer = posts[index - 1];
  const older = posts[index + 1];

  return (
    <>
      <ReadingProgress />
      <div className="mx-auto max-w-3xl px-6 py-16">
        <BackButton label="All posts" className="mb-10" onClick={() => navigate('/blog')} />

        <PostArticle post={post} />

        <nav aria-label="More posts" className="mt-16 grid gap-4 border-t border-ink/10 pt-8 sm:grid-cols-2 dark:border-fog/10">
          {older ? (
            <Link to={`/blog/${older.slug}`} className="card group p-5 transition-colors hover:border-sage">
              <p className="eyebrow mb-1">← Older</p>
              <p className="font-display text-xl group-hover:text-sage-deep dark:group-hover:text-sage">{older.title}</p>
            </Link>
          ) : (
            <span />
          )}
          {newer && (
            <Link to={`/blog/${newer.slug}`} className="card group p-5 text-right transition-colors hover:border-sage">
              <p className="eyebrow mb-1">Newer →</p>
              <p className="font-display text-xl group-hover:text-sage-deep dark:group-hover:text-sage">{newer.title}</p>
            </Link>
          )}
        </nav>
      </div>
    </>
  );
};

export default BlogPost;
