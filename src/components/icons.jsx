// The site's own line icons: a 24px grid, 2px rounded strokes, in the colour of the text around them. Add new ones here
// instead of using emoji. Example: <ChevronDownIcon size={18} />

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const Svg = ({ size = 20, children, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} {...rest}>
    {children}
  </svg>
);

export const ChevronDownIcon = props => (
  <Svg {...props}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </Svg>
);

// two photos on top of each other: an album
export const AlbumIcon = props => (
  <Svg {...props}>
    <rect x="3.5" y="8" width="13" height="12.5" rx="2" />
    <path d="M8 4h10.5a2 2 0 0 1 2 2v10" />
  </Svg>
);

export const InstagramIcon = props => (
  <Svg {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="3.9" />
    <path d="M16.9 7.1h.01" />
  </Svg>
);

export const FacebookIcon = props => (
  <Svg {...props} fill="currentColor" strokeWidth="0">
    <path d="M13.8 21.5v-8h2.75l.5-3.35H13.8V8.1c0-1.05.45-1.7 1.8-1.7h1.6V3.3c-.55-.1-1.4-.2-2.3-.2-2.75 0-4.5 1.65-4.5 4.5v2.55H7.5v3.35h2.9v8z" />
  </Svg>
);

export const MailIcon = props => (
  <Svg {...props}>
    <rect x="3" y="5.2" width="18" height="13.6" rx="2.4" />
    <path d="m4.2 7.4 7.8 6 7.8-6" />
  </Svg>
);
