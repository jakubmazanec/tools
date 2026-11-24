import {useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {describe, expect, test, vitest} from 'vitest';
import {render} from 'vitest-browser-react';
import {page} from 'vitest/browser';

import {
  Button,
  Combobox,
  ComboboxOption,
  defaultTheme,
  Field,
  ThemeProvider,
} from '../source/main.js';
import {disableTransitions, getBorderColor} from './borderColor.js';
import {ConformForm} from './ConformForm.js';

import '../.storybook/tailwind.css';

let items = [
  {value: 'apples', label: 'Apples'},
  {value: 'bananas', label: 'Bananas'},
];

describe(Combobox, () => {
  test.each([
    [false, 'pointer'],
    [true, 'not-allowed'],
  ] as const)(
    'shows the right cursor over its chevron (disabled: %s)',
    async (disabled, cursor) => {
      await render(
        <ThemeProvider theme={defaultTheme}>
          <Combobox disabled={disabled} items={[{value: 'done', label: 'Done'}]} />
        </ThemeProvider>,
      );

      let chevron = page.getByRole('combobox').element().parentElement?.querySelector('button');

      expect(chevron && getComputedStyle(chevron).cursor).toBe(cursor);
    },
  );

  test('filters its options by the typed query', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Combobox items={items} />
      </ThemeProvider>,
    );
    await page.getByRole('combobox').fill('ban');

    await expect.element(page.getByRole('option', {name: 'Bananas'})).toBeInTheDocument();
    await expect.element(page.getByRole('option', {name: 'Apples'})).not.toBeInTheDocument();
  });

  test('offers the typed query as a custom value', async () => {
    let onChange = vitest.fn<(value?: string) => void>();

    await render(
      <ThemeProvider theme={defaultTheme}>
        <Combobox customValue items={items} onChange={onChange} />
      </ThemeProvider>,
    );
    await page.getByRole('combobox').fill('Cherries');
    await page.getByRole('option', {name: 'Cherries'}).click();

    expect(onChange).toHaveBeenCalledWith('Cherries');
  });

  test.each([
    [{virtual: true}, 'Combobox requires `items` prop in virtual scrolling mode!'],
    [
      {virtual: true, customValue: true, items},
      "Combobox doesn't support `customValue` prop in virtual scrolling mode!",
    ],
    [
      {items, children: <ComboboxOption value="apples">Apples</ComboboxOption>},
      'Combobox accepts only either `items` prop, or children!',
    ],
  ])('throws for invalid props (%o)', (props, message) => {
    let error: unknown;
    let root = createRoot(document.createElement('div'), {
      onUncaughtError: (thrownError) => {
        error = thrownError;
      },
    });

    flushSync(() => {
      root.render(
        <ThemeProvider theme={defaultTheme}>
          <Combobox {...props} />
        </ThemeProvider>,
      );
    });

    expect(error).toEqual(new Error(message));
  });

  test('stays controlled when value is null', async () => {
    let consoleError = vitest.spyOn(console, 'error');

    function App() {
      let [value, setValue] = useState<string | null>(null);

      return (
        <ThemeProvider theme={defaultTheme}>
          <Combobox
            items={[{value: 'done', label: 'Done'}]}
            value={value}
            onChange={(selectedValue) => {
              setValue(selectedValue ?? null);
            }}
          />
          <Button
            onClick={() => {
              setValue(null);
            }}
          >
            Reset
          </Button>
        </ThemeProvider>
      );
    }

    await render(<App />);
    await page.getByRole('combobox').click();
    await page.getByRole('option', {name: 'Done'}).click();
    await page.getByRole('button', {name: 'Reset'}).click();

    expect(consoleError).not.toHaveBeenCalledWith(expect.stringContaining('uncontrolled'));

    consoleError.mockRestore();
  });

  test('marks its input invalid', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Combobox invalid items={[{value: 'done', label: 'Done'}]} />
      </ThemeProvider>,
    );

    await expect.element(page.getByRole('combobox')).toHaveAttribute('data-invalid');
    await expect.element(page.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
  });

  test.each([undefined, false])(
    'is invalid when its field has errors (invalid=%s)',
    async (invalid) => {
      await render(
        <ConformForm>
          {(fields) => (
            <Field field={fields.combobox}>
              <Combobox invalid={invalid} items={[{value: 'done', label: 'Done'}]} />
            </Field>
          )}
        </ConformForm>,
      );
      await page.getByRole('button', {name: 'Submit'}).click();

      await expect.element(page.getByRole('combobox')).toHaveAttribute('data-invalid');
      await expect.element(page.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
    },
  );

  test('is valid without the prop or field errors', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Combobox items={[{value: 'done', label: 'Done'}]} />
      </ThemeProvider>,
    );

    await expect.element(page.getByRole('combobox')).not.toHaveAttribute('data-invalid');
    await expect.element(page.getByRole('combobox')).not.toHaveAttribute('aria-invalid');
  });

  test('keeps a danger border when invalid, also on hover and when disabled', async () => {
    disableTransitions();
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Combobox items={[{value: 'done', label: 'Done'}]} />
        <Combobox invalid items={[{value: 'done', label: 'Done'}]} />
        <Combobox disabled invalid items={[{value: 'done', label: 'Done'}]} />
      </ThemeProvider>,
    );

    let valid = page.getByRole('combobox').nth(0);
    let invalid = page.getByRole('combobox').nth(1);
    let both = page.getByRole('combobox').nth(2);

    // Move the mouse off the measured controls; an earlier test may have left it over one.
    await valid.hover();

    let invalidColor = getBorderColor(invalid.element());

    expect(getBorderColor(both.element())).toBe(invalidColor);

    await invalid.hover();

    expect(getBorderColor(valid.element())).not.toBe(invalidColor);
    expect(getBorderColor(invalid.element())).toBe(invalidColor);

    await both.hover();

    expect(getBorderColor(both.element())).toBe(invalidColor);
  });
});
