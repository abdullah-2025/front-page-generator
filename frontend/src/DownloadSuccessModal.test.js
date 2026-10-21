import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import DownloadSuccessModal from './DownloadSuccessModal';

beforeEach(() => jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
afterEach(() => jest.restoreAllMocks());

test('opens an accessible success confirmation and restores scrolling', () => {
  document.body.style.overflow = 'auto';
  const { rerender } = render(<DownloadSuccessModal isOpen={false} onClose={() => {}} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  rerender(<DownloadSuccessModal isOpen onClose={() => {}} />);
  expect(screen.getByRole('dialog', { name: 'Your cover page is ready!' })).toHaveAccessibleDescription('Thanks for downloading. Find your file in your browser’s Downloads section.');
  expect(screen.queryByText('YOUR DOCUMENT')).not.toBeInTheDocument();
  expect(screen.getByText('Cover page generated')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');
  rerender(<DownloadSuccessModal isOpen={false} onClose={() => {}} />);
  expect(document.body.style.overflow).toBe('auto');
  document.body.style.overflow = '';
});

test('uses the Lab Task name for task download confirmations', () => {
  render(<DownloadSuccessModal isOpen pageType="task" onClose={() => {}} />);

  expect(screen.getByRole('dialog', {
    name: 'Your lab task cover page is ready!',
  })).toHaveAccessibleDescription(
    'Thanks for downloading. Find your lab task cover page in your browser’s Downloads section.'
  );
  expect(screen.getByText('Lab Task cover page generated')).toBeInTheDocument();
});

test.each(['Done', 'Close download confirmation'])('%s dismisses the dialog', (name) => {
  const onClose = jest.fn();
  render(<DownloadSuccessModal isOpen onClose={onClose} />);
  fireEvent.click(screen.getByRole('button', { name }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('only a pointer click outside the card dismisses the backdrop', () => {
  const onClose = jest.fn();
  render(<DownloadSuccessModal isOpen onClose={onClose} />);
  const dialog = screen.getByRole('dialog');
  dialog.querySelector('.download-success__card').getBoundingClientRect = () => ({ left: 100, right: 540, top: 100, bottom: 650 });
  fireEvent.click(screen.getByRole('heading', { name: 'Your cover page is ready!' }));
  expect(onClose).not.toHaveBeenCalled();
  // Supply pointer coordinates because JSDOM lacks PointerEvent.
  const pointerDown = new MouseEvent('pointerdown', { bubbles: true, clientX: 20, clientY: 20 });
  fireEvent(dialog, pointerDown);
  fireEvent.click(dialog, { clientX: 20, clientY: 20 });
  expect(onClose).toHaveBeenCalledTimes(1);
});
