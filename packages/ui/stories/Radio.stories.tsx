import {type Meta, type StoryObj} from '@storybook/react-vite';

import {Radio, RadioGroup} from '../source/main.js';

const meta = {
  title: 'Components/Radio',
  component: Radio,
  decorators: [
    (Story, {parameters}) => (
      <RadioGroup invalid={parameters.invalid === true}>
        <Story />
      </RadioGroup>
    ),
  ],
} satisfies Meta<typeof Radio>;

export default meta;

export const Default = {
  args: {value: ''},
} satisfies StoryObj<typeof meta>;

export const Disabled = {
  args: {value: '', disabled: true},
} satisfies StoryObj<typeof meta>;

export const Invalid = {
  args: {value: ''},
  parameters: {invalid: true},
} satisfies StoryObj<typeof meta>;
