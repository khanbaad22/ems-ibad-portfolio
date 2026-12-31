export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading application"
      className="grid min-h-[calc(100vh-4rem)] place-items-center bg-slate-50 px-5 text-sm text-slate-600"
    >
      <div role="status" className="flex items-center gap-3">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700" />
        <span>Loading workspace...</span>
      </div>
    </main>
  )
}
