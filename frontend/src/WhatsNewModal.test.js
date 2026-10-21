import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import WhatsNewModal from './WhatsNewModal';
import { WHATS_NEW_ANNOUNCEMENT } from './whatsNewConfig';

function renderModal(overrides = {}) {
  const props = {
    isOpen: true,
    announcement: WHATS_NEW_ANNOUNCEMENT,
    onDismiss: jest.fn(),
    onExplore: jest.fn(),
    ...overrides,
  };
  const view = render(<WhatsNewModal {...props} />);
  return { ...props, ...view };
}

test('presents all announcement content in an accessible dialog', () => {
  renderModal();

  const dialog = screen.getByRole('dialog', { name: /what's new/i });
  expect(dialog).toHaveAccessibleDescription(WHATS_NEW_ANNOUNCEMENT.subtitle);
  expect(screen.getByText('Project Cover Page Generator')).toBeInTheDocument();
  expect(screen.getByText('Lab Task Cover Page Generator')).toBeInTheDocument();
  expect(screen.getByText('Feedback System')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Explore New Features' })).toHaveFocus();
});

test.each([
  ['close button', () => fireEvent.click(screen.getByRole('button', { name: /close what's new/i }))],
  ['maybe later', () => fireEvent.click(screen.getByRole('button', { name: 'Maybe Later' }))],
  ['escape', () => screen.getByRole('dialog').dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }))],
])('%s dismisses the announcement', (_label, dismiss) => {
  const props = renderModal();
  dismiss();
  if (_label === 'escape') {
    screen.getByRole('dialog').close();
  }
  expect(props.onDismiss).toHaveBeenCalledTimes(1);
  expect(props.onExplore).not.toHaveBeenCalled();
});

test('explore reports the primary action', () => {
  const props = renderModal();
  fireEvent.click(screen.getByRole('button', { name: 'Explore New Features' }));
  expect(props.onExplore).toHaveBeenCalledTimes(1);
  expect(props.onDismiss).not.toHaveBeenCalled();
});

test('backdrop click does not dismiss and document scrolling is restored after intentional close', () => {
  document.body.style.overflow = 'auto';
  document.body.style.overscrollBehavior = 'contain';
  document.documentElement.style.overflow = 'scroll';
  document.documentElement.style.overscrollBehavior = 'auto';
  const props = renderModal();
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog).toHaveAttribute('open');
  expect(document.body.style.overflow).toBe('hidden');
  expect(document.body.style.overscrollBehavior).toBe('none');
  expect(document.documentElement.style.overflow).toBe('hidden');
  expect(document.documentElement.style.overscrollBehavior).toBe('none');

  fireEvent.pointerDown(dialog);
  fireEvent.pointerUp(dialog);

  expect(props.onDismiss).not.toHaveBeenCalled();
  expect(dialog).toHaveAttribute('open');

  fireEvent.click(screen.getByRole('button', { name: /close what's new/i }));
  expect(props.onDismiss).toHaveBeenCalledTimes(1);
  props.unmount();
  expect(document.body.style.overflow).toBe('auto');
  expect(document.body.style.overscrollBehavior).toBe('contain');
  expect(document.documentElement.style.overflow).toBe('scroll');
  expect(document.documentElement.style.overscrollBehavior).toBe('auto');

  document.body.style.overflow = '';
  document.body.style.overscrollBehavior = '';
  document.documentElement.style.overflow = '';
  document.documentElement.style.overscrollBehavior = '';
});
