import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import lazyWithPreload from './lazyWithPreload';

const moduleWith = (Component) => Promise.resolve({ default: Component });

test('suspends and then renders when the module is not loaded yet', async () => {
  const load = jest.fn(() => moduleWith(({ label }) => <p>{label}</p>));
  const Lazy = lazyWithPreload(load);

  render(<Lazy label="hello" />);

  expect(screen.queryByText('hello')).not.toBeInTheDocument();
  expect(await screen.findByText('hello')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
});

test('renders synchronously once preloaded, without suspending', async () => {
  const load = jest.fn(() => moduleWith(({ label }) => <p>{label}</p>));
  const Lazy = lazyWithPreload(load);

  await act(() => Lazy.preload());
  render(<Lazy label="ready" />);

  expect(screen.getByText('ready')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
});

test('keeps component state when the module finishes loading while mounted', async () => {
  function Counter() {
    const [count, setCount] = useState(0);
    return <button onClick={() => setCount((c) => c + 1)}>{`count ${count}`}</button>;
  }
  const Lazy = lazyWithPreload(() => moduleWith(Counter));
  const { rerender } = render(<Lazy />);
  fireEvent.click(await screen.findByRole('button', { name: 'count 0' }));

  rerender(<Lazy />);

  expect(screen.getByRole('button', { name: 'count 1' })).toBeInTheDocument();
});

test('retries the import after a failed preload', async () => {
  const load = jest
    .fn()
    .mockRejectedValueOnce(new Error('chunk failed'))
    .mockImplementation(() => moduleWith(() => <p>loaded</p>));
  const Lazy = lazyWithPreload(load);

  await expect(Lazy.preload()).rejects.toThrow('chunk failed');
  await act(() => Lazy.preload());
  render(<Lazy />);

  expect(screen.getByText('loaded')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});

const chunkError = () => Object.assign(new Error('Loading chunk 786 failed.'), { name: 'ChunkLoadError' });

test('a chunk load failure calls onError instead of crashing, and a later mount retries', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  const onClose = jest.fn();
  const load = jest
    .fn()
    .mockRejectedValueOnce(chunkError())
    .mockImplementation(() => moduleWith(() => <p>dialog</p>));
  const Lazy = lazyWithPreload(load, { onError: (props) => props.onClose() });

  const { unmount } = render(<Lazy onClose={onClose} />);
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('dialog')).not.toBeInTheDocument();
  unmount();

  render(<Lazy onClose={onClose} />);
  expect(await screen.findByText('dialog')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
  consoleError.mockRestore();
});

test('a chunk load failure can render an error fallback', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  const Lazy = lazyWithPreload(() => Promise.reject(chunkError()), {
    errorFallback: <p role="alert">Could not load</p>,
  });

  render(<Lazy />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
  consoleError.mockRestore();
});

test('errors thrown by the loaded component still reach the outer error boundary', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  class Outer extends React.Component {
    state = { error: null };
    static getDerivedStateFromError(error) { return { error }; }
    render() {
      const { error } = this.state;
      const { children } = this.props;
      return error ? <p>outer caught {error.message}</p> : children;
    }
  }
  const Broken = () => { throw new Error('render bug'); };
  const Lazy = lazyWithPreload(() => moduleWith(Broken), { onError: jest.fn() });

  render(<Outer><Lazy /></Outer>);

  expect(await screen.findByText('outer caught render bug')).toBeInTheDocument();
  consoleError.mockRestore();
});
