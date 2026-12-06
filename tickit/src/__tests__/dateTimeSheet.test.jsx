import { fireEvent, render } from '@testing-library/react-native';

import DateTimeSheet from '../components/warm/DateTimeSheet';
import { ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

async function renderSheet(overrides = {}) {
  const onConfirm = jest.fn();
  const onClose = jest.fn();

  const view = await render(
    <DateTimeSheet
      ordinal={TODAY_ORDINAL}
      start={540}
      onClose={onClose}
      onConfirm={onConfirm}
      {...overrides}
    />,
  );

  return { view, onConfirm, onClose };
}

test('picks another day and a later start time', async () => {
  const { view, onConfirm } = await renderSheet();
  const tomorrow = ordinalToDateInfo(TODAY_ORDINAL + 1);

  expect(view.getAllByText('09:00 AM').length).toBeGreaterThan(0);

  await fireEvent.press(view.getByLabelText('Later start time'));
  expect(view.getAllByText('09:15 AM').length).toBeGreaterThan(0);

  await fireEvent.press(
    view.getByLabelText(`${tomorrow.day} ${tomorrow.monthShort}`),
  );
  await fireEvent.press(view.getByLabelText('Set date and time'));

  expect(onConfirm).toHaveBeenCalledWith({
    ordinal: TODAY_ORDINAL + 1,
    start: 555,
  });
});

test('the stepper cannot go below midnight', async () => {
  const { view, onConfirm } = await renderSheet({ start: 0 });

  await fireEvent.press(view.getByLabelText('Earlier start time'));
  await fireEvent.press(view.getByLabelText('Set date and time'));

  expect(onConfirm).toHaveBeenCalledWith({ ordinal: TODAY_ORDINAL, start: 0 });
});

test('paging months keeps the selected day', async () => {
  const { view, onConfirm } = await renderSheet();

  await fireEvent.press(view.getByLabelText('Next month'));
  await fireEvent.press(view.getByLabelText('Previous month'));
  await fireEvent.press(view.getByLabelText('Set date and time'));

  expect(onConfirm).toHaveBeenCalledWith({
    ordinal: TODAY_ORDINAL,
    start: 540,
  });
});
