import {describe, expect, test} from 'vitest';

import {createTailwindConfig, createTailwindMerge} from '../source/development.js';

describe(createTailwindMerge, () => {
  test('works', () => {
    let merge = createTailwindMerge(createTailwindConfig());

    expect(merge('rounded-1 rounded-2')).toBe('rounded-2');
    expect(merge('rounded-2 rounded-1')).toBe('rounded-1');
  });
});
