import React, { Component, lazy, Suspense, useState } from 'react';

// webpack names a failed JS chunk "ChunkLoadError"; mini-css-extract-plugin
// tags a failed CSS chunk with this code.
const isChunkLoadError = (error) =>
  error?.name === 'ChunkLoadError' || error?.code === 'CSS_CHUNK_LOAD_FAILED';

// Catches only chunk-load failures (offline, or a stale tab after a deploy
// removed the old chunk). Any other error is rethrown to the next boundary.
class ChunkErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (isChunkLoadError(error)) {
      console.error('Could not load a page section:', error);
      this.props.onChunkError();
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (!isChunkLoadError(error)) throw error;
    return this.props.errorFallback;
  }
}

/**
 * React.lazy with a preload hook and chunk-error handling.
 *
 * React.lazy suspends on its first render even when the chunk has already
 * downloaded, and React 19 then holds the reveal for about 300 ms. Once the
 * module has loaded, this renders it directly instead, so a preloaded dialog
 * appears at once. The choice is made when the component mounts, so an
 * instance that started on the lazy path keeps its state.
 *
 * Options:
 * - fallback: shown while the chunk loads (default: nothing).
 * - errorFallback: shown if the chunk fails to load (default: nothing).
 * - onError(props): called once when the chunk fails to load; dialogs use it
 *   to close themselves so the user can open them again to retry.
 */
export default function lazyWithPreload(load, { fallback = null, errorFallback = null, onError } = {}) {
  let Loaded = null;
  let pending = null;
  let Lazy = null;

  const preload = () => {
    if (!pending) {
      pending = load().then(
        (module) => {
          Loaded = module.default;
          return module;
        },
        (error) => {
          // React.lazy caches a rejection, so start over on the next mount.
          pending = null;
          Lazy = lazy(preload);
          throw error;
        }
      );
    }
    return pending;
  };

  Lazy = lazy(preload);

  function LazyWithPreload(props) {
    const [Ready] = useState(() => Loaded);
    const [LazyForThisMount] = useState(() => Lazy);
    if (Ready) return <Ready {...props} />;
    return (
      <ChunkErrorBoundary errorFallback={errorFallback} onChunkError={() => onError?.(props)}>
        <Suspense fallback={fallback}>
          <LazyForThisMount {...props} />
        </Suspense>
      </ChunkErrorBoundary>
    );
  }

  LazyWithPreload.preload = preload;
  return LazyWithPreload;
}
