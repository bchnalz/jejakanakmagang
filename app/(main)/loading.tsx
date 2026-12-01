// Shown immediately when moving between pages, while the server prepares the new page.
// It also lets Next.js prefetch the page shell for links in view.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Memuat" className="animate-pulse space-y-3 pt-1">
      <div className="h-7 w-2/3 rounded-full bg-teal-50" />
      <div className="h-4 w-1/2 rounded-full bg-teal-50" />
      <div className="card h-24" />
      <div className="card h-24" />
      <div className="card h-24" />
    </div>
  );
}
