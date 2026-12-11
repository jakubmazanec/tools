import {describe, expect, test} from 'vitest';

import {createTailwindThemeColors} from '../source/development/internals.js';

describe(createTailwindThemeColors, () => {
  test('keeps the given color at stop 500 and gets darker with each stop', () => {
    let {brand} = createTailwindThemeColors({brand: '#006dca'});
    let lightness = Object.values(brand ?? {}).map((color) =>
      Number.parseFloat(color.slice('oklch('.length)),
    );

    expect(brand).toMatchObject({500: 'oklch(53.6% 0.166 253.21 / 1)'});
    expect(lightness).toEqual(lightness.toSorted((a, b) => b - a));
  });

  test('keeps the given swatches', () => {
    let {sun} = createTailwindThemeColors({
      sun: {
        swatches: [
          {hex: '#ffe06f', stop: 200},
          {hex: '#9e6300', stop: 500},
        ],
      },
    });

    expect(sun).toMatchObject({200: 'oklch(91.07% 0.136 94.2 / 1)'});
  });

  test('requires a swatch for stop 500', () => {
    expect(() =>
      createTailwindThemeColors({sun: {swatches: [{hex: '#ffe06f', stop: 200}]}}),
    ).toThrow('Swatches are missing color for stop "500"!');
  });
});
