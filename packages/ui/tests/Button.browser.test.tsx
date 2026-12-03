import {type ComponentProps} from 'react';
import {describe, expect, test, vitest} from 'vitest';
import {render} from 'vitest-browser-react';
import {page, userEvent} from 'vitest/browser';

import {Button, defaultTheme, Field, Fieldset, ThemeProvider} from '../source/main.js';

import '../.storybook/tailwind.css';

function CustomLink({to, ...rest}: ComponentProps<'a'> & {to: string}) {
  return <a href={to} {...rest} />;
}

describe(Button, () => {
  test.each(['solid', 'outline', 'text', 'invisible'] as const)(
    'shows a pointer cursor with the %s variant',
    async (variant) => {
      await render(
        <ThemeProvider theme={defaultTheme}>
          <Button variant={variant}>Save</Button>
        </ThemeProvider>,
      );

      await expect
        .element(page.getByRole('button', {name: 'Save'}))
        .toHaveStyle({cursor: 'pointer'});
    },
  );

  test('shows a not-allowed cursor while pending', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button submit idle={false}>
          Save
        </Button>
      </ThemeProvider>,
    );

    await expect
      .element(page.getByRole('button', {name: 'Save'}))
      .toHaveStyle({cursor: 'not-allowed'});
  });

  test('marks a pending submit Button', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button submit aria-label="Pending" idle={false}>
          Save
        </Button>
        <Button disabled aria-label="Disabled">
          Save
        </Button>
      </ThemeProvider>,
    );

    let pending = page.getByRole('button', {name: 'Pending'});
    let disabled = page.getByRole('button', {name: 'Disabled'});

    await expect.element(pending).toHaveAttribute('data-pending');
    await expect.element(pending).toHaveAttribute('data-disabled');
    await expect.element(pending).toBeDisabled();
    await expect.element(pending).not.toHaveStyle({pointerEvents: 'none'});
    expect(getComputedStyle(pending.element()).backgroundColor).not.toBe(
      getComputedStyle(disabled.element()).backgroundColor,
    );
  });

  test('shows the not-allowed cursor on every disabled Button, also on links', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Link" as="a" href="#target">
          Link
        </Button>
        <Button disabled aria-label="Native">
          Native
        </Button>
        <Fieldset disabled>
          <Button aria-label="Inherited">Inherited</Button>
        </Fieldset>
      </ThemeProvider>,
    );

    for (let element of [
      page.getByRole('link', {name: 'Link'}),
      page.getByRole('button', {name: 'Native'}),
      page.getByRole('button', {name: 'Inherited'}),
    ]) {
      await expect.element(element).not.toHaveStyle({pointerEvents: 'none'});
      await expect.element(element).toHaveStyle({cursor: 'not-allowed'});
    }
  });

  test.each([
    ['by its prop', false],
    ['by a Fieldset', true],
  ] as const)('turns a link disabled %s into one that cannot be opened', async (_, inherited) => {
    let link = (
      <Button aria-label="Link" as="a" disabled={!inherited} href="#target">
        Link
      </Button>
    );

    await render(
      <ThemeProvider theme={defaultTheme}>
        {inherited ?
          <Fieldset disabled>{link}</Fieldset>
        : link}
      </ThemeProvider>,
    );

    let element = page.getByRole('link', {name: 'Link'});

    await expect.element(element).not.toHaveAttribute('href');
    await expect.element(element).toHaveAttribute('role', 'link');
    await expect.element(element).toHaveAttribute('aria-disabled', 'true');
    await expect.element(element).toHaveAttribute('tabindex', '-1');
  });

  test('keeps the role a disabled link was given', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Tab" as="a" href="#target" role="tab">
          Tab
        </Button>
      </ThemeProvider>,
    );

    let element = page.getByRole('tab', {name: 'Tab'});

    await expect.element(element).not.toHaveAttribute('href');
    await expect.element(element).toHaveAttribute('aria-disabled', 'true');
  });

  test('disables a link inside a disabled Field', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Field disabled>
          <Button aria-label="Link" as={CustomLink} to="#target">
            Link
          </Button>
        </Field>
      </ThemeProvider>,
    );

    let element = page.getByRole('link', {name: 'Link'});

    await expect.element(element).toHaveAttribute('aria-disabled', 'true');
    await expect.element(element).toHaveAttribute('tabindex', '-1');
  });

  test('keeps an enabled link as it is', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button aria-label="Link" as="a" href="#target">
          Link
        </Button>
      </ThemeProvider>,
    );

    let element = page.getByRole('link', {name: 'Link'});

    await expect.element(element).toHaveAttribute('href', '#target');
    await expect.element(element).not.toHaveAttribute('role');
    await expect.element(element).not.toHaveAttribute('aria-disabled');
    await expect.element(element).not.toHaveAttribute('tabindex');
  });

  test.each(['click', 'auxclick', 'contextmenu', 'dragstart'])(
    'blocks %s on a custom link inside a disabled Fieldset and keeps it from the parent',
    async (type) => {
      let parentListener = vitest.fn<() => void>();
      let {container} = await render(
        <ThemeProvider theme={defaultTheme}>
          <Fieldset disabled>
            <Button aria-label="Link" as={CustomLink} to="#target">
              Link
            </Button>
          </Fieldset>
        </ThemeProvider>,
      );

      container.addEventListener(type, parentListener);

      let element = page.getByRole('link', {name: 'Link'});

      await expect.element(element).toHaveAttribute('aria-disabled', 'true');
      await expect.element(element).toHaveAttribute('tabindex', '-1');
      expect(
        element.element().dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true})),
      ).toBe(false);
      expect(parentListener).not.toHaveBeenCalled();
    },
  );

  test('renders function children with its state', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Fieldset disabled>
          <Button aria-label="Save">
            {({disabled}) => <span>{disabled ? 'Off' : 'On'}</span>}
          </Button>
        </Fieldset>
      </ThemeProvider>,
    );

    await expect.element(page.getByRole('button', {name: 'Save'})).toHaveTextContent('Off');
  });

  test('does not take focus when a disabled custom link is clicked', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Link" as={CustomLink} to="#target">
          Link
        </Button>
      </ThemeProvider>,
    );
    await userEvent.click(page.getByRole('link', {name: 'Link'}), {force: true});

    await expect.element(page.getByRole('link', {name: 'Link'})).not.toHaveFocus();
  });

  test('lets Tab leave a focused disabled custom link that has onKeyDown', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Link" as={CustomLink} to="#target" onKeyDown={() => {}}>
          Link
        </Button>
        <input aria-label="Next" />
      </ThemeProvider>,
    );
    (page.getByRole('link', {name: 'Link'}).element() as HTMLElement).focus();
    await userEvent.keyboard('{Tab}');

    await expect.element(page.getByRole('textbox', {name: 'Next'})).toHaveFocus();
  });

  test('runs ref cleanups and attaches a changed ref', async () => {
    let log: string[] = [];
    let callback = (label: string) => (node: HTMLElement | null) => {
      log.push(`${label}:${node?.tagName ?? 'null'}`);

      return () => {
        log.push(`cleanup-${label}`);
      };
    };
    let screen = await render(
      <ThemeProvider theme={defaultTheme}>
        <Button ref={callback('A')}>Save</Button>
      </ThemeProvider>,
    );

    await screen.rerender(
      <ThemeProvider theme={defaultTheme}>
        <Button ref={callback('B')}>Save</Button>
      </ThemeProvider>,
    );
    await screen.unmount();

    expect(log).toEqual(['A:BUTTON', 'cleanup-A', 'B:BUTTON', 'cleanup-B']);
  });

  test('passes ref to the rendered element', async () => {
    let element: HTMLElement | null = null;

    await render(
      <ThemeProvider theme={defaultTheme}>
        <Fieldset disabled>
          <Button
            ref={(node: HTMLAnchorElement | null) => {
              element = node;
            }}
            aria-label="Link"
            as="a"
            href="#target"
          >
            Link
          </Button>
        </Fieldset>
      </ThemeProvider>,
    );

    expect(element).toBe(page.getByRole('link', {name: 'Link'}).element());
  });

  test('blocks Enter on a disabled link', async () => {
    globalThis.location.hash = '';
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Link" as={CustomLink} to="#target">
          Link
        </Button>
      </ThemeProvider>,
    );

    let link = page.getByRole('link', {name: 'Link'});

    await expect.element(link).toHaveAttribute('aria-disabled', 'true');
    await expect.element(link).toHaveAttribute('tabindex', '-1');

    (link.element() as HTMLElement).focus();

    await expect.element(link).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    expect(globalThis.location.hash).not.toBe('#target');
  });

  test('blocks Enter on a link inside a disabled Fieldset', async () => {
    globalThis.location.hash = '';
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Fieldset disabled>
          <Button aria-label="Link" as={CustomLink} to="#target">
            Link
          </Button>
        </Fieldset>
      </ThemeProvider>,
    );

    let link = page.getByRole('link', {name: 'Link'});

    (link.element() as HTMLElement).focus();

    await expect.element(link).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    expect(globalThis.location.hash).not.toBe('#target');
  });

  test('blocks Enter on a link inside a disabled Fieldset when onClick is undefined', async () => {
    globalThis.location.hash = '';
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Fieldset disabled>
          <Button aria-label="Link" as={CustomLink} to="#target" onClick={undefined}>
            Link
          </Button>
        </Fieldset>
      </ThemeProvider>,
    );

    let link = page.getByRole('link', {name: 'Link'});

    (link.element() as HTMLElement).focus();

    await expect.element(link).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    expect(globalThis.location.hash).not.toBe('#target');
  });

  test('lets className replace the theme hover class', async () => {
    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button aria-label="Save" className="hover:bg-red-600">
          Save
        </Button>
      </ThemeProvider>,
    );

    let button = page.getByRole('button', {name: 'Save'});

    await expect.element(button).toHaveClass('hover:bg-red-600');
    await expect.element(button).not.toHaveClass('hover:bg-neutral-800');
  });

  test('ignores a consumer onClick on a disabled link', async () => {
    let onClick = vitest.fn<() => void>();

    await render(
      <ThemeProvider theme={defaultTheme}>
        <Button disabled aria-label="Link" as="a" href="#target" onClick={onClick}>
          Link
        </Button>
      </ThemeProvider>,
    );
    (page.getByRole('link', {name: 'Link'}).element() as HTMLElement).click();

    expect(onClick).not.toHaveBeenCalled();
  });
});
