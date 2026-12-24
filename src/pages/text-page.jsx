import { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import portrait from '../assets/derek-notion-face.png?w=240&format=webp';
import ViewSwitchLink from '../components/ViewSwitchLink.jsx';
import ZhimaFace from '../components/ZhimaFace.jsx';
import { contacts } from '../data/contacts.js';
import experiences from '../data/experience.js';
import projects from '../data/projects.js';
import useCurrentlyReading from '../hooks/useCurrentlyReading.js';
import useTheme from '../hooks/useTheme.js';
import useTitle from '../hooks/useTitle.js';
import posts from '../lib/posts.js';
import { viewReady } from '../lib/switchView.js';

const featured = projects.filter((project) => project.featured);
const archive = projects.filter((project) => !project.featured);

// Wide enough for the preview to fit in the right margin
const canPreview = () => window.matchMedia('(min-width: 1260px) and (hover: hover)').matches;

const External = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

function Zhima() {
  const [calls, setCalls] = useState(0);

  return (
    <>
      <span className="zhima">
        {calls > 0 && (
          <span key={calls} className="zhima-peek">
            <ZhimaFace />
          </span>
        )}
        <button type="button" lang="zh" aria-label="芝麻, say hi" onClick={() => setCalls((n) => n + 1)}>
          芝麻
        </button>
      </span>
      <span role="status">{calls > 0 && ' (zhi ma, it means sesame)'}</span>
    </>
  );
}

function Job({ job, defaultOpen }) {
  return (
    <details open={defaultOpen}>
      <summary>
        <img src={job.logo} alt="" width="20" height="20" /> <b>{job.company}</b>, {job.title}{' '}
        <i>({job.time.replace(' - ', ' to ')})</i>
      </summary>
      <p>{job.summary}</p>
      <ul>
        {job.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
      <p>
        <i>Tools and skills: {job.stack.join(', ')}</i>
      </p>
    </details>
  );
}

function Project({ project }) {
  const [shown, setShown] = useState(false);

  const show = () => setShown(canPreview());
  const hide = () => setShown(false);

  return (
    <li
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      {project.url ? <External href={project.url}>{project.name}</External> : <b>{project.name}</b>} ({project.year})
      <br />
      {project.summary}
      {shown && (
        <span className="preview">
          <img src={project.src} alt="" />
        </span>
      )}
    </li>
  );
}

export default function TextPage() {
  const { isDark, toggleTheme } = useTheme();
  const book = useCurrentlyReading();
  useTitle('Just the text');

  useLayoutEffect(() => {
    viewReady();
    const { hash } = window.location;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <div className="text-view">
      <p className="controls">
        <ViewSwitchLink to="/">The full picture</ViewSwitchLink>{' '}
        <button type="button" onClick={toggleTheme}>
          {isDark ? 'Light mode' : 'Dark mode'}
        </button>
      </p>

      <main>
        <section id="about">
          <img
            className="portrait"
            data-shared="portrait"
            src={portrait}
            alt="Illustrated portrait of Derek Huang"
            width="120"
            height="120"
          />
          <h1 data-shared="name">Derek Huang</h1>
          <p>Hi, I&apos;m Derek. I build data-driven products for social impact.</p>
          <p>
            I&apos;m a software developer at <External href="https://cortico.health/">Cortico Health</External>, where I
            work on video visits and a phone dialer that clinicians use to call their patients. I studied business and
            computer science at <External href="https://www.sfu.ca/">Simon Fraser University</External>.
          </p>
          <p>
            Outside of work it&apos;s mostly{' '}
            <External href="https://www.goodreads.com/review/list/182676242-derek?shelf=read">books</External>, coffee,
            badminton, tinkering with mechanical keyboards, and my cat <Zhima />.
            {book && (
              <>
                {' '}
                Right now I&apos;m reading{' '}
                <External href={book.link}>
                  <i>{book.title}</i>
                </External>{' '}
                by {book.author}.
              </>
            )}
          </p>
          <nav aria-label="On this page">
            [ <a href="#experience">Work</a> | <a href="#projects">Projects</a> | <a href="#blogs">Blogs</a> |{' '}
            <a href="#elsewhere">Elsewhere</a> ]
          </nav>
        </section>

        <hr />

        <section id="experience">
          <h2>Work</h2>
          {experiences.map((job, i) => (
            <Job key={job.company} job={job} defaultOpen={i === 0} />
          ))}
        </section>

        <hr />

        <section id="projects">
          <h2>Projects</h2>
          <ul>
            {featured.map((project) => (
              <Project key={project.slug} project={project} />
            ))}
          </ul>
          <details>
            <summary>{archive.length} more projects</summary>
            <ul>
              {archive.map((project) => (
                <Project key={project.slug} project={project} />
              ))}
            </ul>
          </details>
        </section>

        <hr />

        {/* Full page loads, so posts and the gallery open at the top */}
        <section id="blogs">
          <h2>Blogs</h2>
          <ul>
            {posts.map((post) => (
              <li key={post.slug}>
                <Link to={`/blog/${post.slug}`} reloadDocument>
                  {post.title}
                </Link>{' '}
                (<time dateTime={post.date || undefined}>{post.displayDate}</time>)
              </li>
            ))}
          </ul>
        </section>

        <hr />

        <section id="elsewhere">
          <h2>Elsewhere</h2>
          <ul>
            {contacts.map((contact) => (
              <li key={contact.name}>
                {contact.href.startsWith('mailto:') ? (
                  <a href={contact.href}>{contact.name}</a>
                ) : (
                  <External href={contact.href}>{contact.name}</External>
                )}
              </li>
            ))}
            <li>
              <Link to="/gallery" reloadDocument>
                Gallery
              </Link>
            </li>
          </ul>
        </section>
      </main>

      <hr />

      <footer>
        <address>Thanks for visiting :)</address>
      </footer>
    </div>
  );
}
