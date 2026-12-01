// Re-mounts on every navigation inside the app, so each page arrives with a
// blur dissolve. Fixed-position UI on pages (FAB, chat composer) is portalled
// to <body> so the brief filter here never shifts it.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-dissolve">{children}</div>;
}
