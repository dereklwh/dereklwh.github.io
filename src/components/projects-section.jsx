import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FaGithub, FaPlus } from 'react-icons/fa';
import projects from '../data/projects.js';

const featured = projects.filter((p) => p.featured);
const archive = projects.filter((p) => !p.featured);
const PREVIEW_ROWS = 5;

const ease = [0.22, 1, 0.36, 1];

const RepoLink = ({ url }) =>
  url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-sm font-medium text-ink transition-colors hover:text-sage-deep dark:text-fog dark:hover:text-sage"
    >
      <FaGithub /> View project <span aria-hidden="true">↗</span>
    </a>
  ) : (
    <span className="font-mono text-xs text-ink/85 dark:text-fog/70">Private repo</span>
  );

const StatusBadge = ({ status }) =>
  status ? (
    <span className="rounded-full border border-sage/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-sage-deep dark:text-sage">
      {status}
    </span>
  ) : null;

const Stack = ({ stack }) => (
  <ul className="flex flex-wrap gap-1.5">
    {stack.map((tech) => (
      <li key={tech} className="rounded-md border border-ink/10 px-2 py-0.5 font-mono text-[11px] text-ink/85 dark:border-fog/10 dark:text-fog/70">
        {tech}
      </li>
    ))}
  </ul>
);

function FeaturedCard({ project }) {
  return (
    <article id={project.slug} className="card flex scroll-mt-24 flex-col overflow-hidden">
      <img
        src={project.src}
        alt={`${project.name} screenshot`}
        loading="lazy"
        className="aspect-[2/1] w-full border-b border-ink/10 bg-mist object-cover object-top dark:border-fog/10 dark:bg-forest"
      />
      <div className="flex flex-1 flex-col gap-3 p-6">
        <div className="flex min-h-[22px] flex-wrap items-center gap-3 font-mono text-xs text-sage-deep dark:text-sage">
          <span>{project.year}</span>
          <StatusBadge status={project.status} />
        </div>
        <h3 className="font-display text-3xl leading-none">{project.name}</h3>
        <p className="text-sm font-medium">{project.impact}</p>
        <p className="text-sm leading-relaxed text-ink/90 dark:text-fog/80">{project.summary}</p>
        <Stack stack={project.stack} />
        <div className="mt-auto pt-2">
          <RepoLink url={project.url} />
        </div>
      </div>
    </article>
  );
}

function ProjectRow({ project, open, onToggle }) {
  const reduceMotion = useReducedMotion();
  const panelId = `${project.slug}-details`;
  return (
    <li id={project.slug} className="scroll-mt-24">
      <h4>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          className="grid w-full cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-1 py-4 text-left transition-colors hover:text-sage-deep dark:hover:text-sage md:grid-cols-[1fr_1fr_auto_auto] md:gap-x-6"
        >
          <span className="font-display text-2xl leading-tight">{project.name}</span>
          <span className="col-start-1 row-start-2 text-sm text-ink/85 md:col-start-2 md:row-start-1 dark:text-fog/70">
            {project.stack.join(', ')}
          </span>
          <span className="font-mono text-xs text-sage-deep dark:text-sage">{project.year}</span>
          <FaPlus
            aria-hidden="true"
            className={`text-xs text-sage transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-45' : ''}`}
          />
        </button>
      </h4>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.35, ease }}
            className="overflow-hidden"
          >
            <div className="grid gap-5 pb-6 pt-2 md:grid-cols-[18rem_1fr] md:gap-8">
              <img
                src={project.src}
                alt={`${project.name} screenshot`}
                className="aspect-video w-full rounded-lg bg-mist object-cover object-top outline outline-1 -outline-offset-1 outline-black/10 dark:bg-forest dark:outline-white/10"
              />
              <div className="flex flex-col items-start gap-4">
                <p className="max-w-prose text-sm leading-relaxed text-ink/90 dark:text-fog/80">{project.desc}</p>
                <RepoLink url={project.url} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

const ProjectsSection = () => {
  const [showAll, setShowAll] = useState(false);
  const [openSlug, setOpenSlug] = useState(null);
  const visible = showAll ? archive : archive.slice(0, PREVIEW_ROWS);

  const toggleAll = () => {
    setShowAll((value) => !value);
    setOpenSlug(null);
  };

  return (
    <div>
      <div className="mb-16 grid gap-6 md:grid-cols-3">
        {featured.map((project) => (
          <FeaturedCard key={project.slug} project={project} />
        ))}
      </div>

      <h3 className="mb-4 font-display text-3xl md:text-4xl">More projects</h3>
      <ul className="divide-y divide-ink/10 border-y border-ink/10 dark:divide-fog/10 dark:border-fog/10">
        {visible.map((project) => (
          <ProjectRow
            key={project.slug}
            project={project}
            open={openSlug === project.slug}
            onToggle={() => setOpenSlug((slug) => (slug === project.slug ? null : project.slug))}
          />
        ))}
      </ul>
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={toggleAll} aria-expanded={showAll} className="btn-ghost cursor-pointer">
          {showAll ? 'Show fewer' : `Show all ${archive.length}`}
        </button>
      </div>
    </div>
  );
};

export default ProjectsSection;
