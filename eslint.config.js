import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

export default [
    { ignores: ['node_modules/**', '.venv/**', '.github/**', '.plan/**', 'work/**', 'dist/**'] },
    js.configs.recommended,
    {
        plugins: { '@stylistic': stylistic },
        rules: {
            'no-unused-vars': 'error',
            'no-unreachable': 'error',
            'curly': ['error', 'all'],
            '@stylistic/brace-style': ['error', 'stroustrup'],
            '@stylistic/indent': ['error', 4],
            '@stylistic/semi': ['error', 'always'],
        },
    },
    {
        files: ['src/web/**/*.js'],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['src/*.js', 'scripts/*.js', 'tests/**/*.js', '*.config.js'],
        languageOptions: { globals: globals.node },
    },
];
