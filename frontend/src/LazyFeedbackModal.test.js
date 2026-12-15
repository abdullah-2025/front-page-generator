import React from 'react';
import { render, screen } from '@testing-library/react';
import LazyFeedbackModal from './LazyFeedbackModal';

// Jest runs a mock factory the first time the module is required, so this
// counts how often the lazy import actually happens.
const mockFeedbackModuleLoads = jest.fn();
jest.mock('./FeedbackModal', () => {
  mockFeedbackModuleLoads();
  return {
    __esModule: true,
    default: ({ isOpen, defaultFeature }) => (
      <div role="dialog" aria-label="Feedback">{`open=${isOpen} feature=${defaultFeature}`}</div>
    ),
  };
});

test('does not load the feedback modal module until it is opened', async () => {
  const { rerender } = render(
    <LazyFeedbackModal isOpen={false} onClose={() => {}} defaultFeature="general" />
  );
  expect(mockFeedbackModuleLoads).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="general" />);

  expect(await screen.findByRole('dialog', { name: 'Feedback' })).toHaveTextContent(
    'open=true feature=general'
  );
  expect(mockFeedbackModuleLoads).toHaveBeenCalledTimes(1);
});

test('closing renders nothing and reopening does not import again', async () => {
  const { rerender } = render(
    <LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="general" />
  );
  expect(await screen.findByRole('dialog')).toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen={false} onClose={() => {}} defaultFeature="general" />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="gpa_calculator" />);
  // Already loaded, so it renders without suspending. CRA resets mock call
  // counts between tests, and the module stays cached, so no new import runs.
  expect(screen.getByRole('dialog')).toHaveTextContent('feature=gpa_calculator');
  expect(mockFeedbackModuleLoads).not.toHaveBeenCalled();
});
