import TodoList from '@/components/TodoList';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col px-4 py-12">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          ✅ Todo App
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Organize your day, one task at a time.
        </p>
      </div>

      {/* Todo List */}
      <TodoList />

      {/* Footer */}
      <footer className="mt-auto pt-12 text-center text-xs text-gray-400">
        Built with Next.js, Tailwind CSS &amp; Supabase
      </footer>
    </main>
  );
}
