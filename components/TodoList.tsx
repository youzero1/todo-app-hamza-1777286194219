'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Todo } from '@/types';
import { getSupabaseClient } from '@/lib/supabase';
import TodoItem from '@/components/TodoItem';

type FilterType = 'all' | 'active' | 'completed';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

export default function TodoList() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [useLocal, setUseLocal] = useState(false);

  const supabase = getSupabaseClient();

  const loadTodos = useCallback(async () => {
    if (supabase) {
      const { data, error } = await supabase
        .from('todos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Supabase fetch failed, falling back to local storage:', error.message);
        setUseLocal(true);
        loadLocalTodos();
      } else {
        setTodos(
          (data || []).map((item: Record<string, unknown>) => ({
            id: String(item.id),
            text: String(item.text || ''),
            completed: Boolean(item.completed),
            created_at: String(item.created_at || new Date().toISOString()),
          }))
        );
      }
    } else {
      setUseLocal(true);
      loadLocalTodos();
    }
    setIsLoading(false);
  }, [supabase]);

  function loadLocalTodos() {
    try {
      const stored = localStorage.getItem('todos');
      if (stored) {
        setTodos(JSON.parse(stored) as Todo[]);
      }
    } catch {
      setTodos([]);
    }
  }

  function saveLocalTodos(updated: Todo[]) {
    try {
      localStorage.setItem('todos', JSON.stringify(updated));
    } catch {
      // silently ignore
    }
  }

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  async function addTodo() {
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    const newTodo: Todo = {
      id: generateId(),
      text: trimmed,
      completed: false,
      created_at: new Date().toISOString(),
    };

    if (!useLocal && supabase) {
      const { data, error } = await supabase
        .from('todos')
        .insert({ text: trimmed, completed: false })
        .select()
        .single();

      if (error) {
        console.warn('Insert failed, saving locally:', error.message);
        const updated = [newTodo, ...todos];
        setTodos(updated);
        saveLocalTodos(updated);
      } else if (data) {
        const insertedTodo: Todo = {
          id: String((data as Record<string, unknown>).id),
          text: String((data as Record<string, unknown>).text || ''),
          completed: Boolean((data as Record<string, unknown>).completed),
          created_at: String(
            (data as Record<string, unknown>).created_at || new Date().toISOString()
          ),
        };
        setTodos((prev) => [insertedTodo, ...prev]);
      }
    } else {
      const updated = [newTodo, ...todos];
      setTodos(updated);
      saveLocalTodos(updated);
    }

    setInputValue('');
  }

  async function toggleTodo(id: string) {
    const target = todos.find((t) => t.id === id);
    if (!target) return;

    const updatedCompleted = !target.completed;

    if (!useLocal && supabase) {
      const { error } = await supabase
        .from('todos')
        .update({ completed: updatedCompleted })
        .eq('id', id);

      if (error) {
        console.warn('Toggle failed on Supabase:', error.message);
      }
    }

    const updated = todos.map((t) =>
      t.id === id ? { ...t, completed: updatedCompleted } : t
    );
    setTodos(updated);
    if (useLocal) saveLocalTodos(updated);
  }

  async function deleteTodo(id: string) {
    if (!useLocal && supabase) {
      const { error } = await supabase.from('todos').delete().eq('id', id);
      if (error) {
        console.warn('Delete failed on Supabase:', error.message);
      }
    }

    const updated = todos.filter((t) => t.id !== id);
    setTodos(updated);
    if (useLocal) saveLocalTodos(updated);
  }

  async function clearCompleted() {
    const completedIds = todos.filter((t) => t.completed).map((t) => t.id);
    if (completedIds.length === 0) return;

    if (!useLocal && supabase) {
      const { error } = await supabase.from('todos').delete().in('id', completedIds);
      if (error) {
        console.warn('Clear completed failed on Supabase:', error.message);
      }
    }

    const updated = todos.filter((t) => !t.completed);
    setTodos(updated);
    if (useLocal) saveLocalTodos(updated);
  }

  const filteredTodos = todos.filter((todo) => {
    if (filter === 'active') return !todo.completed;
    if (filter === 'completed') return todo.completed;
    return true;
  });

  const activeCount = todos.filter((t) => !t.completed).length;
  const completedCount = todos.filter((t) => t.completed).length;

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      addTodo();
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Input */}
      <div className="flex gap-3">
        <input
          type="text"
          value={inputValue}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What needs to be done?"
          className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm transition-all placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
        <button
          onClick={addTodo}
          disabled={!inputValue.trim()}
          className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
          {(['all', 'active', 'completed'] as FilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                filter === f
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-gray-500">
            {activeCount} item{activeCount !== 1 ? 's' : ''} left
          </span>
          {completedCount > 0 && (
            <button
              onClick={clearCompleted}
              className="text-xs text-red-500 transition-colors hover:text-red-700"
            >
              Clear completed
            </button>
          )}
        </div>
      </div>

      {/* List */}
      {filteredTodos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 py-12">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="mb-3 h-12 w-12 text-gray-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 5h6"
            />
          </svg>
          <p className="text-sm text-gray-400">
            {filter === 'all'
              ? 'No todos yet. Add one above!'
              : filter === 'active'
              ? 'No active todos.'
              : 'No completed todos.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filteredTodos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={toggleTodo}
              onDelete={deleteTodo}
            />
          ))}
        </ul>
      )}

      {/* Local storage notice */}
      {useLocal && (
        <p className="text-center text-xs text-amber-600">
          Running in local mode — todos are saved in your browser.
          Connect Supabase for cloud persistence.
        </p>
      )}
    </div>
  );
}
