import {type Meta, type StoryObj} from '@storybook/react-vite';

import {Example} from './Forms.js';

const meta = {
  title: 'Components/Forms',
  component: Example,
} satisfies Meta<typeof Example>;

export default meta;

export const Default = {} satisfies StoryObj<typeof meta>;
