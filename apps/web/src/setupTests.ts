import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest runs with `globals: false`, so Testing Library cannot register its
// automatic cleanup. Do it explicitly to keep each test's DOM isolated.
afterEach(() => {
  cleanup();
});
