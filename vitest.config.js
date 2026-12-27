import { configDefaults, defineConfig } from 'vitest/config';

// The task worktrees in .plan/ hold their own copies of the tests.
export default defineConfig({
    test: {
        testTimeout: 30_000,
        exclude: [...configDefaults.exclude, '.plan/**', '**/*.slow.test.*'],
    },
});
