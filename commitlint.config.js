const CO_AUTHOR_LINE = /^\s*co-authored-by\s*:/im;

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-co-authored-by': ({ raw }) => [
          !CO_AUTHOR_LINE.test(raw ?? ''),
          'commit message must not contain a Co-authored-by line',
        ],
      },
    },
  ],
  rules: {
    'no-co-authored-by': [2, 'always'],
  },
};
