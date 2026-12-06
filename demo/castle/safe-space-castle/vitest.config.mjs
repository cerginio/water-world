import { defineConfig } from 'vitest/config';
import base from '../../../vitest.config.js';

export default defineConfig({
  ...base,
  test: { ...base.test, include: [...base.test.include, 'demo/castle/safe-space-castle/castle-c2.test.js'] },
});
