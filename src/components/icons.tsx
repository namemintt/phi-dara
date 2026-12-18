type P = { size?: number };
const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const SunIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
  </svg>
);
export const LeafIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" />
    <path d="M5 19l7-7" />
  </svg>
);
export const WalletIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="6" width="18" height="13" rx="3" />
    <path d="M3 10h18M16 14.5h2" />
  </svg>
);
export const SparkIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z" />
    <path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" />
  </svg>
);
export const SearchIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);
export const PlusIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const BellIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </svg>
);
export const MoonIcon = ({ size = 18 }: P) => (
  <svg {...base(size)}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
export const SuitcaseIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="7" width="18" height="13" rx="3" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
  </svg>
);
export const PinIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
    <circle cx="12" cy="9" r="2.5" />
  </svg>
);
export const PlaneIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M2 16l20-6-3-3-7 2-5-5-2 1 3 6-4 1-2-1-1 1z" />
  </svg>
);
export const BedIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3" />
    <circle cx="7" cy="10.5" r="1.5" />
  </svg>
);
export const TrainIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <rect x="5" y="3" width="14" height="14" rx="3" />
    <path d="M5 11h14M8 21l2-4M16 21l-2-4" />
  </svg>
);
export const TicketIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
  </svg>
);
export const LinkIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
    <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
  </svg>
);
export const ShareIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
  </svg>
);
export const PdfIcon = ({ size = 16 }: P) => (
  <svg {...base(size)}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M12 12v6M9 15l3 3 3-3" />
  </svg>
);
