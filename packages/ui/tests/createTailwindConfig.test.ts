import {describe, expect, test} from 'vitest';

import {createTailwindConfig} from '../source/development.js';

describe(createTailwindConfig, () => {
  test('turns the given colors into CSS variables', () => {
    let {theme} = createTailwindConfig({colors: {brand: '#006dca'}});

    expect(theme?.colors).toMatchObject({
      white: 'var(--color-white)',
      brand: {500: 'var(--color-brand-500)'},
    });
    expect(theme?.colors).not.toHaveProperty('primary');
  });
});
