import {
  Combobox as HeadlessCombobox,
  ComboboxButton as HeadlessComboboxButton,
  ComboboxInput as HeadlessComboboxInput,
  ComboboxOptions as HeadlessComboboxOptions,
  type ComboboxProps as HeadlessComboboxProps,
} from '@headlessui/react';
import {ChevronDownIcon} from '@heroicons/react/24/outline';
import {
  type ChangeEvent,
  Children,
  type ComponentPropsWithoutRef,
  type ElementType,
  Fragment,
  type PropsWithChildren,
  useCallback,
  useState,
} from 'react';

import {
  type ComponentProps,
  type ComponentTheme,
  createComponentTheme,
} from '../theme/internals.js';
import {ComboboxOption} from './ComboboxOption.js';
import {type ComponentRef} from './ComponentRef.js';
import {Icon} from './Icon.js';
import {useFormId} from './internals.js';
import {useField} from './useField.js';
import {useFieldName} from './useFieldName.js';

export const useComboboxTheme = createComponentTheme('Combobox', {
  elements: ['root', 'input', 'icon', 'options'],
});

const COMBOBOX_ELEMENT = Fragment;

export type ComboboxItem<V> = {
  value: V;
  label: string;
};

export type ComboboxProps<
  T extends ElementType,
  V extends boolean | number | string,
> = ComponentProps<typeof useComboboxTheme> &
  ComponentPropsWithoutRef<T> &
  ComponentRef<T> &
  PropsWithChildren & {disabled?: boolean | undefined; invalid?: boolean | undefined} & (
    | {
        as?: T | undefined;
        value?: V[] | undefined;
        defaultValue?: V[] | undefined;
        multiple: true;
        items?: Array<ComboboxItem<V>> | undefined;
        placeholder?: string;
        immediate?: boolean | undefined;
        virtual?: boolean | undefined;
        customValue?: boolean | undefined;
        name?: string | undefined;
        className?: string;
        onChange?: (selectedValue: V[] | undefined) => void;
      }
    | {
        as?: T | undefined;
        value?: V | null | undefined;
        defaultValue?: V | undefined;
        multiple?: false | undefined;
        items?: Array<ComboboxItem<V>> | undefined;
        placeholder?: string;
        immediate?: boolean | undefined;
        virtual?: boolean | undefined;
        customValue?: boolean | undefined;
        name?: string | undefined;
        className?: string;
        onChange?: (selectedValue: V | undefined) => void;
      }
  );

export function Combobox<
  T extends ElementType = typeof COMBOBOX_ELEMENT,
  V extends boolean | number | string = string,
>({
  disabled,
  invalid,
  as = COMBOBOX_ELEMENT as unknown as T,
  value,
  defaultValue,
  multiple,
  items,
  placeholder,
  immediate = true,
  virtual = false,
  customValue = false,
  name,
  className,
  onChange,
  ref,
  children,
  ...rest
}: ComboboxProps<T, V>) {
  let theme = useComboboxTheme();
  let formId = useFormId();
  let field = useField();
  let fieldName = useFieldName();
  let [query, setQuery] = useState('');
  let handleChange = useCallback(
    (selectedValue: V | null) => {
      if (selectedValue) {
        onChange?.(selectedValue as V & V[]);
      }

      if (selectedValue === null) {
        onChange?.(undefined);
      }
    },
    [onChange],
  );
  let displayValue = useCallback(
    (option: string) => {
      if (items) {
        let selectedItem = items.find((item) => item.value === option);

        if (selectedItem) {
          return selectedItem.label;
        }
      }

      return option;
    },
    [items],
  );
  let handleQueryChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
  }, []);

  if (virtual && !items) {
    throw new Error('Combobox requires `items` prop in virtual scrolling mode!');
  }

  if (virtual && customValue) {
    throw new Error("Combobox doesn't support `customValue` prop in virtual scrolling mode!");
  }

  if (items && children) {
    throw new Error('Combobox accepts only either `items` prop, or children!');
  }

  let filteredItems =
    query ?
      items?.filter((item) =>
        `${item.label as number | string}`
          .toLowerCase()
          .replaceAll(/\s+/g, '')
          .includes(query.toLowerCase().replaceAll(/\s+/g, '')),
      )
    : items;
  let filteredChildren =
    query ?
      Children.toArray(children).filter((child) => {
        if (
          typeof child === 'object' &&
          'props' in child &&
          typeof child.props === 'object' &&
          typeof (child.props as {children?: unknown[] | string}).children === 'string' &&
          (child.props as {children: string}).children
            .toLowerCase()
            .replaceAll(/\s+/g, '')
            .includes(query.toLowerCase().replaceAll(/\s+/g, ''))
        ) {
          return true;
        }

        return false;
      })
    : children;
  // Field errors also make it invalid.
  let isInvalid = invalid === true || field?.errors !== undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- needed
  let props: HeadlessComboboxProps<any, any, any> = {
    as,
    ref,
    name: field?.name ?? fieldName ?? name,
    value,
    defaultValue,
    multiple,
    // Headless UI ignores a parent's disabled state when given `false` here, so we must pass
    // `undefined`.
    disabled: disabled ? true : undefined,
    invalid: isInvalid,
    immediate,
    form: formId,
    onChange: handleChange,
    ...rest,
  };

  if (virtual) {
    props.virtual = {
      options: filteredItems?.map((item) => item.value) ?? [],
    };
  }

  return (
    <HeadlessCombobox {...props}>
      <div className={theme.root('relative', className)} data-component="combobox">
        <HeadlessComboboxInput
          // Headless UI leaves `aria-invalid` off the combobox input although ARIA allows it
          aria-invalid={isInvalid ? true : undefined}
          className={theme.input(null, className)}
          displayValue={displayValue}
          size={1} // so the input default width without styling is small
          onChange={handleQueryChange}
        />
        <HeadlessComboboxButton className={theme.icon('absolute')}>
          <Icon>
            <ChevronDownIcon />
          </Icon>
        </HeadlessComboboxButton>
      </div>

      {virtual && filteredItems ?
        <HeadlessComboboxOptions anchor="bottom start" className={theme.options()}>
          {({option}: {option: V}) => (
            <ComboboxOption value={option}>
              {items?.find((item) => item.value === option)?.label}
            </ComboboxOption>
          )}
        </HeadlessComboboxOptions>
      : null}

      {!virtual && filteredItems ?
        <HeadlessComboboxOptions anchor="bottom start" className={theme.options()}>
          {customValue && query.length ?
            <ComboboxOption key={query} value={query}>
              {query}
            </ComboboxOption>
          : null}
          {filteredItems.map((item) => (
            <ComboboxOption key={String(item.value)} value={item.value}>
              {item.label}
            </ComboboxOption>
          ))}
        </HeadlessComboboxOptions>
      : null}

      {!filteredItems && Array.isArray(filteredChildren) ?
        <HeadlessComboboxOptions anchor="bottom start" className={theme.options()}>
          {customValue && query.length ?
            <ComboboxOption value={query}>{query}</ComboboxOption>
          : null}
          {filteredChildren}
        </HeadlessComboboxOptions>
      : null}
    </HeadlessCombobox>
  );
}

export const comboboxTheme: ComponentTheme<typeof useComboboxTheme> = {
  classNames: {
    root: 'w-full min-w-32 has-data-disabled:text-neutral-200 has-data-disabled:cursor-not-allowed',
    input:
      'flex w-full items-center rounded-2 border-2 border-neutral-100 hover:border-neutral-200 bg-white px-2.5 h-9 pr-9 gap-x-2 transition-colors shadow-inner font-sans text-sm data-disabled:cursor-not-allowed data-disabled:hover:border-neutral-100 data-invalid:border-danger-500 data-disabled:data-invalid:hover:border-danger-500',
    icon: 'text-neutral-500 size-5 top-2 right-2 cursor-pointer data-disabled:text-neutral-200 data-disabled:cursor-not-allowed',
    options:
      'flex flex-col gap-y-1 shadow p-1 z-30 rounded-2 border-2 border-neutral-100 hover:border-neutral-200 bg-white text-left w-[var(--input-width)] [--anchor-gap:var(--spacing)] [--anchor-padding:calc(var(--spacing)*2)] [scrollbar-width:thin] empty:invisible transition-colors',
  },
};
