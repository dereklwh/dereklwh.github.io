export default function ZhimaFace({ className }) {
  return (
    <svg viewBox="0 0 64 60" aria-hidden="true" className={className}>
      <path
        d="M9 8 C9 3 14 2 17 5 L27 14 Q32 13 37 14 L47 5 C50 2 55 3 55 8 L56 28 C60 45 48 56 32 56 C16 56 4 45 8 28 Z"
        fill="#686a70"
      />
      <path d="M14 11 L22 18 Q17 21 14 25 Z M50 11 L42 18 Q47 21 50 25 Z" fill="#a89f9d" strokeLinejoin="round" stroke="#a89f9d" strokeWidth="2" />
      <g className="origin-[50%_58%] transition-transform duration-200 group-hover/cat:scale-y-110 group-active/cat:scale-y-[0.15]">
        <ellipse cx="21" cy="35" rx="6" ry="6.5" fill="#c6d488" />
        <ellipse cx="43" cy="35" rx="6" ry="6.5" fill="#c6d488" />
        <ellipse cx="21.5" cy="35" rx="3" ry="5" fill="#222326" />
        <ellipse cx="42.5" cy="35" rx="3" ry="5" fill="#222326" />
        <circle cx="23" cy="32.5" r="1.3" fill="#fff" />
        <circle cx="44" cy="32.5" r="1.3" fill="#fff" />
      </g>
      <path d="M29 42.5 Q32 41 35 42.5 Q34.5 46 32 46 Q29.5 46 29 42.5 Z" fill="#222326" />
      <path d="M32 46 Q31.5 49.5 27.5 49 M32 46 Q32.5 49.5 36.5 49" fill="none" stroke="#222326" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M14 44 L3 42 M14 47 L4 49 M50 44 L61 42 M50 47 L60 49" stroke="#e8ecef" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
