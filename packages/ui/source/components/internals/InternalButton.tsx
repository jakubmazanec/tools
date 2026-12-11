import {type ElementType, type SyntheticEvent} from 'react';

export type InternalButtonProps = Record<string, unknown> & {
  renderAs: ElementType;
  disabled?: boolean | undefined;
};

// Headless UI renders this as the Button's element and passes `disabled` also when a Fieldset or
// Field disabled the Button, which the Button itself has no access to.
export function InternalButton({renderAs: Component, disabled, ...rest}: InternalButtonProps) {
  if (!disabled || Component === 'button') {
    return <Component {...rest} disabled={disabled} />;
  }

  // The browser blocks only a disabled `<button>`, so we must block other elements ourselves.
  return (
    <Component
      // An `<a>` without `href` cannot be opened; it keeps the link role unless it has another one.
      {...(Component === 'a' ? {role: 'link', ...rest, href: undefined} : rest)}
      aria-disabled
      disabled
      tabIndex={-1}
      onAuxClickCapture={blockEvent}
      onClickCapture={blockEvent}
      onContextMenuCapture={blockEvent}
      onDragStartCapture={blockEvent}
      // Headless UI turns `onKeyDown` into `preventDefault` when disabled, which would trap Tab.
      onKeyDown={undefined}
      onMouseDownCapture={blockFocus}
    />
  );
}

function blockEvent(event: SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function blockFocus(event: SyntheticEvent) {
  event.preventDefault();
}
