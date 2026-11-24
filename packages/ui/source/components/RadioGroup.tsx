import {type FieldMetadata, type FieldName} from '@conform-to/react';
import {RadioGroup as HeadlessRadioGroup} from '@headlessui/react';
import {
  type ComponentPropsWithoutRef,
  type ElementType,
  type PropsWithChildren,
  useCallback,
} from 'react';

import {
  type ComponentProps,
  type ComponentTheme,
  createComponentTheme,
} from '../theme/internals.js';
import {type ComponentRef} from './ComponentRef.js';
import {FieldContext, FieldNameContext, useFormId} from './internals.js';

export const useRadioGroupTheme = createComponentTheme('RadioGroup');

const RADIO_GROUP_ELEMENT = 'div';

export type RadioGroupProps<
  T extends ElementType,
  V extends boolean | number | string,
> = ComponentProps<typeof useRadioGroupTheme> &
  ComponentPropsWithoutRef<T> &
  ComponentRef<T> &
  PropsWithChildren & {disabled?: boolean | undefined; invalid?: boolean | undefined} & (
    | {
        as?: T | undefined;
        value?: V | undefined;
        defaultValue?: V | undefined;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- needed
        field?: FieldMetadata<any> | undefined;
        name?: undefined;
        className?: string | undefined;
        onChange?: ((value: V) => void) | undefined;
      }
    | {
        as?: T | undefined;
        value?: V | undefined;
        defaultValue?: V | undefined;
        field?: undefined;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- needed
        name?: FieldName<any, any> | string | undefined;
        className?: string;
        onChange?: ((value: V) => void) | undefined;
      }
  );

export function RadioGroup<
  T extends ElementType = typeof RADIO_GROUP_ELEMENT,
  V extends boolean | number | string = string,
>({
  // TODO: Headless UI's RadioGroup passes its disabled state only to its Radios, not to other
  // controls inside it (Field and Fieldset do), so e.g. a Button in a disabled RadioGroup stays
  // enabled.
  disabled,
  invalid,
  as = RADIO_GROUP_ELEMENT as T,
  value,
  defaultValue,
  field,
  name,
  className,
  onChange,
  // TODO: Headless UI's RadioGroup drops React 19 ref cleanups and ignores a changed ref, see
  // https://github.com/tailwindlabs/headlessui/issues/3911
  ref,
  children,
  ...rest
}: RadioGroupProps<T, V>) {
  let theme = useRadioGroupTheme();
  let formId = useFormId();
  let handleChange = useCallback(
    (newValue: V) => {
      onChange?.(newValue);
    },
    [onChange],
  );
  // Field errors also make it invalid.
  let isInvalid = invalid === true || field?.errors !== undefined;

  if (field) {
    let props = {
      ref,
      // Headless UI ignores a parent's disabled state when given `false` here, so we must pass
      // `undefined`.
      disabled: disabled ? true : undefined,
      // Headless UI has no `invalid` here, so we must set the attributes ourselves.
      'aria-invalid': isInvalid ? true : undefined,
      'data-invalid': isInvalid ? '' : undefined,
      defaultValue,
      name: field.name,
      form: formId,
      className: theme(null, className),
      onChange: handleChange,
      'data-component': 'radio-group',
      ...rest,
    };

    return (
      <FieldContext value={field}>
        <HeadlessRadioGroup {...props}>{children}</HeadlessRadioGroup>
      </FieldContext>
    );
  }

  if (name) {
    let props = {
      ref,
      // Headless UI ignores a parent's disabled state when given `false` here, so we must pass
      // `undefined`.
      disabled: disabled ? true : undefined,
      // Headless UI has no `invalid` here, so we must set the attributes ourselves.
      'aria-invalid': isInvalid ? true : undefined,
      'data-invalid': isInvalid ? '' : undefined,
      defaultValue,
      name,
      form: formId,
      className: theme(null, className),
      onChange: handleChange,
      'data-component': 'radio-group',
      ...rest,
    };

    return (
      <FieldNameContext value={name}>
        <HeadlessRadioGroup {...props}>{children}</HeadlessRadioGroup>
      </FieldNameContext>
    );
  }

  let props = {
    ref,
    // Headless UI ignores a parent's disabled state when given `false` here, so we must pass
    // `undefined`.
    disabled: disabled ? true : undefined,
    // Headless UI has no `invalid` here, so we must set the attributes ourselves.
    'aria-invalid': isInvalid ? true : undefined,
    'data-invalid': isInvalid ? '' : undefined,
    value,
    defaultValue,
    className: theme(null, className),
    onChange: handleChange,
    'data-component': 'radio-group',
    ...rest,
  };

  return <HeadlessRadioGroup {...props}>{children}</HeadlessRadioGroup>;
}

export const radioGroupTheme: ComponentTheme<typeof useRadioGroupTheme> = {
  className: 'group/radio-group flex flex-col gap-y-2',
};
