import { Link } from 'react-router-dom';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';
import { FaBookOpen } from 'react-icons/fa';
import corticoLogo from '../assets/cortico-logo.jpeg';
import useCurrentlyReading from '../hooks/useCurrentlyReading.js';
import GrainyGradient from './GrainyGradient.jsx';
import HeroFigurine from './HeroFigurine.jsx';

const headline = 'I build data-driven products for social impact.';

const words = headline.split(' ');

const proofChips = [
  { label: '20k+ fan recaps generated', to: '/#canucks-wrapped' },
  { label: 'AI + full-stack product engineer' },
  { label: 'Data storytelling for social impact' },
  { label: 'Always building, learning and failing fast' },
  { label: 'Book doomscroller', href: 'https://www.goodreads.com/user/show/182676242-derek' },
];

// Badge that springs up above a `group/pop` link on hover or keyboard focus
const popBadge =
  'pointer-events-none absolute bottom-full left-1/2 mb-2 h-10 w-10 -translate-x-1/2 translate-y-2 -rotate-12 scale-50 rounded-xl opacity-0 shadow-lg transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/pop:translate-y-0 group-hover/pop:rotate-0 group-hover/pop:scale-100 group-hover/pop:opacity-100 group-focus-visible/pop:translate-y-0 group-focus-visible/pop:rotate-0 group-focus-visible/pop:scale-100 group-focus-visible/pop:opacity-100 motion-reduce:transition-opacity';

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
};

const fadeInWord = (i) => ({
  initial: { opacity: 0, y: '0.4em', filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  transition: { duration: 0.9, delay: 0.2 + i * 0.12, ease: [0.22, 1, 0.36, 1] },
});

// "impact." falls into the headline, squashes on landing and knocks the other words
const SLAM = { start: 1.3, fall: 0.28, settle: 0.4, from: 2.5, knock: 9 }; // seconds, scale, pixels
const slamLength = SLAM.fall + SLAM.settle;
const slamTiming = {
  delay: SLAM.start,
  duration: slamLength,
  times: [0, SLAM.fall / slamLength, (SLAM.fall + 0.07) / slamLength, (SLAM.fall + 0.2) / slamLength, 1],
  ease: [[0.6, 0, 1, 0.6], 'easeOut', 'easeInOut', 'easeOut'],
};
const slam = {
  initial: { opacity: 0, scaleX: SLAM.from, scaleY: SLAM.from, filter: 'blur(6px)' },
  animate: {
    opacity: 1,
    scaleX: [SLAM.from, 1, 1.07, 0.98, 1],
    scaleY: [SLAM.from, 1, 0.84, 1.05, 1],
    filter: 'blur(0px)',
  },
  transition: {
    ...slamTiming,
    opacity: { delay: SLAM.start, duration: 0.14 },
    filter: { delay: SLAM.start, duration: SLAM.fall },
  },
  style: { originX: 0.5, originY: 0.85 },
};
// Nearer words are knocked further
const jolt = (distance) => {
  if (!distance) return {};
  const push = SLAM.knock / distance;
  return {
    animate: { x: [0, -push, push * 0.25, 0], y: [0, -push * 0.7, push * 0.2, 0] },
    transition: { delay: SLAM.start + SLAM.fall, duration: 0.42, times: [0, 0.2, 0.6, 1], ease: 'easeOut' },
  };
};

// One spring for position, scale and tilt: a light settle, no wobble
const corticoLogoPop = {
  rest: { opacity: 0, y: 8, scale: 0.85, rotate: 14, transition: { duration: 0.15, ease: 'easeOut' } },
  hover: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotate: 0,
    transition: { type: 'spring', stiffness: 380, damping: 20, opacity: { duration: 0.15 } },
  },
};

function CorticoLink() {
  return (
    <motion.a
      href="https://cortico.health/"
      target="_blank"
      rel="noopener noreferrer"
      initial="rest"
      animate="rest"
      whileHover="hover"
      whileFocus="hover"
      className="relative font-medium text-ink underline decoration-sage/50 underline-offset-4 transition-colors hover:text-[#5B70FF] hover:decoration-[#5B70FF]/50 focus-visible:text-[#5B70FF] dark:text-fog dark:hover:text-[#8E9CFF] dark:hover:decoration-[#8E9CFF]/50 dark:focus-visible:text-[#8E9CFF]"
    >
      <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 mb-2 block h-10 w-10 -translate-x-1/2">
        <motion.img
          src={corticoLogo}
          alt=""
          variants={corticoLogoPop}
          className="relative block h-10 w-10 rounded-xl shadow-md outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
        />
      </span>
      Cortico Health
    </motion.a>
  );
}

export default function Hero() {
  const book = useCurrentlyReading();

  // Soft spotlight that trails the cursor (pointer devices only, via onPointerMove)
  const mouseX = useMotionValue(-1000);
  const mouseY = useMotionValue(-1000);
  const x = useSpring(mouseX, { stiffness: 120, damping: 20 });
  const y = useSpring(mouseY, { stiffness: 120, damping: 20 });
  const spotlight = useMotionTemplate`radial-gradient(28rem circle at ${x}px ${y}px, color-mix(in oklab, var(--color-sage) 18%, transparent), transparent 70%)`;

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <section
      onPointerMove={handlePointerMove}
      className="relative isolate flex min-h-[calc(100dvh-4rem)] items-center overflow-hidden"
    >
      {/* Faded at both ends so the hero has no visible edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(transparent,black_15%,black_60%,transparent)]"
      >
        <GrainyGradient className="absolute inset-0 h-full w-full dark:opacity-40" />
        <motion.div className="absolute inset-0" style={{ background: spotlight }} />
      </div>

      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-6 pb-12 pt-4 md:gap-12 md:grid-cols-[1.3fr_1fr] md:pt-16 lg:grid-cols-[1fr_24rem]">
        <motion.div initial="hidden" animate="show" transition={{ staggerChildren: 0.16 }}>
          <motion.p variants={fadeUp} className="eyebrow mb-5">
            Hello, I&apos;m Derek Huang
          </motion.p>

          <h1 className="mb-6 font-display text-5xl leading-[1.02] tracking-tight md:text-7xl">
            {words.map((word, i) => (
              <motion.span key={i} className="inline-block" {...jolt(words.length - 1 - i)}>
                <motion.span className="inline-block" {...(word === 'impact.' ? slam : fadeInWord(i))}>
                  {word === 'impact.' ? <em className="text-sage-deep dark:text-sage">{word}</em> : word}
                  {' '}
                </motion.span>
              </motion.span>
            ))}
          </h1>

          <motion.p variants={fadeUp} className="mb-3 max-w-xl text-lg text-ink/90 dark:text-fog/80">
            <span className="block">
              Software developer at <CorticoLink />.
            </span>
            <span className="block">
              Business + computer science at{' '}
              <a
                href="https://www.sfu.ca/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink underline decoration-sage/50 underline-offset-4 transition-colors hover:text-[#A6192E] dark:text-fog"
              >
                Simon Fraser University
              </a>
              .
            </span>
          </motion.p>
          <motion.p variants={fadeUp} className="mb-8 max-w-xl text-ink/90 dark:text-fog/70">
            Building full-stack apps with data at the core. Turning ideas into useful, human-centered products.
          </motion.p>

          <motion.div variants={fadeUp} className="mb-8 flex flex-wrap gap-3">
            <Link to="/#projects" className="btn-primary">
              View Projects
            </Link>
            <Link to="/blog" className="btn-ghost">
              Read Blog
            </Link>
          </motion.div>

          <motion.ul variants={fadeUp} className="mb-8 flex flex-wrap gap-2">
            {proofChips.map((chip) => (
              <li key={chip.label} className="chip">
                {chip.to ? (
                  <Link
                    to={chip.to}
                    className="underline decoration-sage/50 underline-offset-4 transition-colors after:absolute after:inset-0 after:rounded-full hover:text-sage-deep dark:hover:text-sage"
                  >
                    {chip.label}
                  </Link>
                ) : chip.href ? (
                  <a
                    href={chip.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/pop underline decoration-sage/50 underline-offset-4 transition-colors after:absolute after:inset-0 after:rounded-full hover:text-sage-deep dark:hover:text-sage"
                  >
                    <span className="relative">
                      <span aria-hidden="true" className={`${popBadge} flex items-center justify-center bg-sage text-lg text-white dark:text-forest`}>
                        <FaBookOpen />
                      </span>
                      {chip.label}
                    </span>
                  </a>
                ) : (
                  chip.label
                )}
              </li>
            ))}
          </motion.ul>

          <motion.dl variants={fadeUp} className="grid min-h-12 content-start gap-1.5 font-mono text-xs">
            <div className="flex items-center gap-3">
              <dt className="w-14 shrink-0 uppercase tracking-widest text-sage-deep dark:text-sage">Now</dt>
              <dd className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-sage" />
                </span>
                Building at Cortico Health
              </dd>
            </div>
            {book && (
              <div className="flex items-center gap-3 animate-fade-in">
                <dt className="w-14 shrink-0 uppercase tracking-widest text-sage-deep dark:text-sage">Reading</dt>
                <dd>
                  <a href={book.link} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                    {book.title}
                  </a>{' '}
                  by {book.author}
                </dd>
              </div>
            )}
          </motion.dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative order-first flex justify-center md:order-last"
        >
          <HeroFigurine />
        </motion.div>
      </div>
    </section>
  );
}
