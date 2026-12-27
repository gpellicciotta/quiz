import { configDefaults, defineConfig } from 'vitest/config';

// The task worktrees in .plan/ hold their own copies of the tests.
export default defineConfig({
    test: {
        testTimeout: 120_000,
        include: ['**/*.slow.test.*'],
        exclude: [...configDefaults.exclude, '.plan/**'],
    },
});
