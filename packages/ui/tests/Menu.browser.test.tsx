import {describe, expect, test} from 'vitest';
import {render} from 'vitest-browser-react';
import {page} from 'vitest/browser';

import {
  defaultTheme,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  ThemeProvider,
} from '../source/main.js';

import '../.storybook/tailwind.css';

describe(Menu, () => {
  test.each([
    [false, 'pointer'],
    [true, 'not-allowed'],
  ] as const)(
    'shows the right cursor over a MenuButton (disabled: %s)',
    async (disabled, cursor) => {
      await render(
        <ThemeProvider theme={defaultTheme}>
          <Menu>
            <MenuButton disabled={disabled}>Open</MenuButton>
            <MenuItems>
              <MenuItem>Item</MenuItem>
            </MenuItems>
          </Menu>
        </ThemeProvider>,
      );

      await expect.element(page.getByRole('button', {name: 'Open'})).toHaveStyle({cursor});
    },
  );

  test.each([
    [false, 'pointer'],
    [true, 'not-allowed'],
  ] as const)('shows the right cursor over a MenuItem (disabled: %s)', async (disabled, cursor) => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Menu>
          <MenuButton>Open</MenuButton>
          <MenuItems>
            <MenuItem disabled={disabled}>Item</MenuItem>
          </MenuItems>
        </Menu>
      </ThemeProvider>,
    );
    await page.getByRole('button', {name: 'Open'}).click();

    await expect.element(page.getByRole('menuitem', {name: 'Item'})).toHaveStyle({cursor});
  });
});
