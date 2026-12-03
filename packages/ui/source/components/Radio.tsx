import {Radio as HeadlessRadio, type RadioProps as HeadlessRadioProps} from '@headlessui/react';
import {type ComponentPropsWithoutRef, type ElementType} from 'react';

import {
  type ComponentProps,
  type ComponentTheme,
  createComponentTheme,
} from '../theme/internals.js';
import {type ComponentRef} from './ComponentRef.js';
import {Icon} from './Icon.js';

export const useRadioTheme = createComponentTheme('Radio', {elements: ['root', 'icon']});

const RADIO_ELEMENT = 'span';

export type RadioProps<T extends ElementType, V extends boolean | number | string> = ComponentProps<
  typeof useRadioTheme
> &
  ComponentPropsWithoutRef<T> &
  ComponentRef<T> & {
    as?: T | undefined;
    value: V;
    disabled?: boolean | undefined;
    autoFocus?: boolean | undefined;
    className?: string;
  };

export function Radio<
  T extends ElementType = typeof RADIO_ELEMENT,
  V extends boolean | number | string = string,
>({
  disabled,
  as = RADIO_ELEMENT as T,
  value,
  autoFocus,
  className,
  ref,
  ...rest
}: RadioProps<T, V>) {
  let theme = useRadioTheme();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- needed
  let props: HeadlessRadioProps<any, V> = {
    as,
    ref,
    value,
    // Headless UI ignores a parent's disabled state when given `false` here, so we must pass
    // `undefined`.
    disabled: disabled ? true : undefined,
    autoFocus,
    className: theme.root('relative', className),
    'data-component': 'radio',
    ...rest,
  };

  return (
    <HeadlessRadio {...props}>
      <span className={theme.icon()}>
        <Icon>
          <svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" xmlSpace="preserve">
            <circle cx="10" cy="10" fill="currentColor" r="4" />
          </svg>
        </Icon>
      </span>
    </HeadlessRadio>
  );
}

export const radioTheme: ComponentTheme<typeof useRadioTheme> = {
  classNames: {
    root: 'group/radio inline-block size-5 rounded-full cursor-pointer data-disabled:cursor-not-allowed',
    icon: 'flex justify-content justify-item size-5 *:rounded-full *:bg-white *:border-2 *:border-neutral-100 *:hover:border-neutral-200 *:shadow-inner *:transition-colors *:text-transparent *:hover:text-neutral-100 group-data-[checked]/radio:*:bg-neutral-950 group-data-[checked]/radio:*:border-neutral-950 group-data-[checked]/radio:*:text-white group-data-[checked]/radio:*:hover:border-neutral-950 group-data-disabled/radio:*:hover:text-transparent group-data-disabled/radio:*:border-neutral-50 group-data-disabled/radio:*:hover:border-neutral-50 group-data-disabled/radio:group-data-[checked]/radio:*:bg-neutral-100 group-data-disabled/radio:group-data-[checked]/radio:*:border-neutral-100 group-data-disabled/radio:group-data-[checked]/radio:*:text-white group-data-disabled/radio:hover:group-data-[checked]/radio:*:border-neutral-100 group-data-disabled/radio:hover:group-data-[checked]/radio:*:text-white group-data-invalid/radio-group:*:border-danger-500 group-data-invalid/radio-group:*:hover:border-danger-500 group-data-invalid/radio-group:group-data-[checked]/radio:*:border-danger-500 group-data-invalid/radio-group:hover:group-data-[checked]/radio:*:border-danger-500',
  },
};
