import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

export default [
    // The two root scripts are pandoc include files wrapped in <script> tags, so they are not plain JavaScript.
    { ignores: ['node_modules/**', '.venv/**', '.plan/**', 'work/**', 'dist/**', 'slides/**', 'quiz-logic.js', 'quiz-snow.js'] },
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
        files: ['src/*.js', 'tests/**/*.js', '*.config.js'],
        languageOptions: { globals: globals.node },
    },
];
