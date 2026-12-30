import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { Activity, StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useCrud, type CrudApi } from './useCrud';

interface Task {
  id: string;
  title: string;
  done: boolean;
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Lets every queued promise callback run. */
const settle = () => new Promise((done) => setTimeout(done, 0));

const unused = () => Promise.reject(new Error('not used by this test'));

/** An api whose list requests stay pending until the test settles them, in call order. */
function pendingLists() {
  const lists = [deferred<Task[]>(), deferred<Task[]>()];
  let calls = 0;
  const api: CrudApi<Task> = {
    list: vi.fn(() => lists[calls++].promise),
    create: unused,
    update: unused,
    remove: unused,
  };
  return { api, lists };
}

const older: Task = { id: 'older', title: 'Older', done: false };
const newer: Task = { id: 'newer', title: 'Newer', done: false };

describe('useCrud loading', () => {
  it('covers the first load with its initial loading state', async () => {
    const { api, lists } = pendingLists();
    const { result } = renderHook(() => useCrud(api));
    expect(result.current.status).toBe('loading');

    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });
    expect(result.current).toMatchObject({
      status: 'ready',
      items: [older],
      error: null,
    });
  });

  it('shows loading as soon as refresh is called, then applies the new list', async () => {
    const { api, lists } = pendingLists();
    const { result } = renderHook(() => useCrud(api));
    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });

    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });
    expect(result.current.status).toBe('loading');

    await act(async () => {
      lists[1].resolve([newer]);
      await refreshing;
    });
    expect(result.current).toMatchObject({ status: 'ready', items: [newer] });
  });

  it('reports a failed refresh', async () => {
    const { api, lists } = pendingLists();
    const { result } = renderHook(() => useCrud(api));
    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });

    await act(async () => {
      const refreshing = result.current.refresh();
      lists[1].reject(new Error('Network down'));
      await refreshing;
    });
    expect(result.current).toMatchObject({
      status: 'error',
      error: 'Network down',
    });
  });

  it('ignores an older failure that settles after a newer refresh', async () => {
    const { api, lists } = pendingLists();
    const { result } = renderHook(() => useCrud(api));
    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });

    await act(async () => {
      lists[1].resolve([newer]);
      await refreshing;
    });
    await act(async () => {
      lists[0].reject(new Error('stale failure'));
      await settle();
    });
    expect(result.current).toMatchObject({
      status: 'ready',
      items: [newer],
      error: null,
    });
  });

  it('ignores an older list that settles before a newer refresh', async () => {
    const { api, lists } = pendingLists();
    const { result } = renderHook(() => useCrud(api));
    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });

    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });
    expect(result.current).toMatchObject({ status: 'loading', items: [] });

    await act(async () => {
      lists[1].resolve([newer]);
      await refreshing;
    });
    expect(result.current).toMatchObject({ status: 'ready', items: [newer] });
  });

  it('drops the first Strict Mode load once the remount supersedes it', async () => {
    const { api, lists } = pendingLists();
    // Strict Mode runs the mount effect, its cleanup, and the effect again.
    const { result } = renderHook(() => useCrud(api), { wrapper: StrictMode });
    await act(settle);
    expect(api.list).toHaveBeenCalledTimes(2);

    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });
    expect(result.current).toMatchObject({ status: 'loading', items: [] });

    await act(async () => {
      lists[1].resolve([newer]);
      await settle();
    });
    expect(result.current).toMatchObject({ status: 'ready', items: [newer] });
  });

  it('ignores a list that settles after effect cleanup when no newer request exists', async () => {
    const { api, lists } = pendingLists();
    // Hiding an Activity cleans up its effects but keeps the hook's state, and
    // no newer request exists until it is shown again.
    const activity: { mode: 'visible' | 'hidden' } = { mode: 'visible' };
    const { result, rerender } = renderHook(() => useCrud(api), {
      wrapper: ({ children }) => (
        <Activity mode={activity.mode}>{children}</Activity>
      ),
    });
    await act(settle);
    expect(api.list).toHaveBeenCalledTimes(1);

    activity.mode = 'hidden';
    rerender();
    await act(async () => {
      lists[0].resolve([older]);
      await settle();
    });

    activity.mode = 'visible';
    rerender();
    await act(settle);
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ status: 'loading', items: [] });

    await act(async () => {
      lists[1].resolve([newer]);
      await settle();
    });
    expect(result.current).toMatchObject({ status: 'ready', items: [newer] });
  });

  it('turns a synchronous throw from list into the error state', async () => {
    const api: CrudApi<Task> = {
      list: () => {
        throw new Error('Client not configured');
      },
      create: unused,
      update: unused,
      remove: unused,
    };
    const { result } = renderHook(() => useCrud(api));
    await act(settle);
    expect(result.current).toMatchObject({
      status: 'error',
      error: 'Client not configured',
      items: [],
    });
  });
});

describe('useCrud under Strict Mode', () => {
  it('keeps refresh and update working after the simulated remount', async () => {
    const api: CrudApi<Task> = {
      list: async () => [older],
      create: unused,
      update: async (id, patch) => ({ id, ...patch }),
      remove: unused,
    };
    const { result } = renderHook(() => useCrud(api), { wrapper: StrictMode });
    await act(settle);

    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current).toMatchObject({ status: 'ready', items: [older] });

    await act(async () => {
      await result.current.update('older', { done: true });
    });
    expect(result.current).toMatchObject({
      items: [{ ...older, done: true }],
      pending: false,
      error: null,
    });
  });
});

/**
 * A stand-in for the service: rows persist across mounts, and each operation
 * awaits the client first, as `await getRayfinClient()` does in the skill.
 */
function createBackend(initial: Task[]) {
  const rows = new Map(initial.map((task) => [task.id, { ...task }]));
  const writes: Partial<Task>[] = [];
  let clientReady: Promise<void> = Promise.resolve();
  let writeError: Error | null = null;

  const acquireClient = async () => {
    await clientReady;
    return {
      list: () => [...rows.values()].map((task) => ({ ...task })),
      update: (id: string, patch: Partial<Omit<Task, 'id'>>) => {
        writes.push(patch);
        if (writeError) throw writeError;
        rows.set(id, { ...rows.get(id)!, ...patch });
        // Rayfin update mutations return only the fields that were sent.
        return { id, ...patch };
      },
    };
  };

  const api: CrudApi<Task> = {
    list: async () => (await acquireClient()).list(),
    update: async (id, patch) => (await acquireClient()).update(id, patch),
    create: unused,
    remove: unused,
  };

  return {
    api,
    rows,
    writes,
    acquireClient,
    /** Holds client acquisition until the returned function is called. */
    delayClient() {
      const gate = deferred<void>();
      clientReady = gate.promise;
      return () => gate.resolve();
    },
    failWrites(error: Error | null) {
      writeError = error;
    },
  };
}

/** The checkbox pattern the skill documents. */
function TaskList({ api, heading }: { api: CrudApi<Task>; heading: string }) {
  const crud = useCrud<Task>(api);
  const [submitted, setSubmitted] = useState<Pick<Task, 'id' | 'done'> | null>(
    null
  );
  if (crud.status !== 'ready') return <p>{crud.status}</p>;
  const completed = crud.items.filter((task) => task.done).length;
  const saved =
    submitted !== null &&
    !crud.pending &&
    crud.error === null &&
    crud.items.some(
      (task) => task.id === submitted.id && task.done === submitted.done
    );

  return (
    <section aria-label={heading}>
      {crud.error ? <p role="alert">{crud.error}</p> : null}
      {saved ? <p role="status">Saved</p> : null}
      <p>
        {completed} of {crud.items.length} done
      </p>
      {crud.items.map((task) => (
        <input
          key={task.id}
          type="checkbox"
          aria-label={task.title}
          checked={task.done}
          disabled={crud.pending}
          onChange={(e) => {
            const done = e.currentTarget.checked;
            setSubmitted({ id: task.id, done });
            void crud.update(task.id, { done });
          }}
        />
      ))}
    </section>
  );
}

const brief = (done: boolean): Task => ({
  id: 'brief',
  title: 'Read the brief',
  done,
});
const plan: Task = { id: 'plan', title: 'Draft the plan', done: false };
const findBrief = () =>
  screen.findByRole<HTMLInputElement>('checkbox', { name: 'Read the brief' });

describe('useCrud checkbox toggles', () => {
  it.each([
    { from: false, to: true },
    { from: true, to: false },
  ])(
    'persists $from -> $to and blocks repeated toggles while the client is acquired late',
    async ({ from, to }) => {
      const backend = createBackend([brief(from), plan]);
      const { rerender, unmount } = render(
        <TaskList api={backend.api} heading="Tasks" />
      );
      const box = await findBrief();
      expect(box.checked).toBe(from);
      expect(screen.queryByRole('status')).toBeNull();

      const releaseClient = backend.delayClient();
      fireEvent.click(box);
      rerender(<TaskList api={backend.api} heading="Tasks, rerendered" />);
      expect(box.disabled).toBe(true);
      act(() => box.click());
      expect(box.checked).toBe(to);
      expect(screen.queryByRole('status')).toBeNull();
      await act(async () => {
        releaseClient();
        await settle();
      });

      expect(backend.writes).toEqual([{ done: to }]);
      expect(backend.rows.get('brief')?.done).toBe(to);
      expect(box.checked).toBe(to);
      expect(box.disabled).toBe(false);
      expect(screen.getByText(`${to ? 1 : 0} of 2 done`)).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('status').textContent).toBe('Saved');

      // A fresh mount reads the stored row, as a page reload would.
      unmount();
      render(<TaskList api={backend.api} heading="Tasks" />);
      expect((await findBrief()).checked).toBe(to);
    }
  );

  it('restores the saved value and reports a rejected write, then retries', async () => {
    const backend = createBackend([brief(false), plan]);
    const { rerender } = render(<TaskList api={backend.api} heading="Tasks" />);
    const box = await findBrief();

    backend.failWrites(new Error('Could not save the task'));
    const releaseClient = backend.delayClient();
    fireEvent.click(box);
    rerender(<TaskList api={backend.api} heading="Tasks, rerendered" />);
    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(true);
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => {
      releaseClient();
      await settle();
    });

    expect(backend.writes).toEqual([{ done: true }]);
    expect(backend.rows.get('brief')?.done).toBe(false);
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
    expect(screen.getByText('0 of 2 done')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(
      'Could not save the task'
    );
    expect(screen.queryByRole('status')).toBeNull();

    // The restored checkbox stays usable, so toggling it again is the retry.
    backend.failWrites(null);
    fireEvent.click(box);
    await waitFor(() => expect(backend.rows.get('brief')?.done).toBe(true));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(box.checked).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Saved');
  });

  it('shows the hazard: reading the event after awaiting the client sends the old value', async () => {
    const backend = createBackend([brief(false)]);
    const sent: boolean[] = [];
    function LateRead({ label }: { label: string }) {
      return (
        <input
          type="checkbox"
          aria-label={label}
          checked={false}
          onChange={async (e) => {
            await backend.acquireClient();
            sent.push(e.target.checked);
          }}
        />
      );
    }

    const { rerender } = render(<LateRead label="Read the brief" />);
    const releaseClient = backend.delayClient();
    fireEvent.click(screen.getByRole('checkbox'));
    rerender(<LateRead label="Read the brief, rerendered" />);
    await act(async () => {
      releaseClient();
      await settle();
    });

    // The user checked the box, but React restored the controlled value first.
    expect(sent).toEqual([false]);
  });
});
