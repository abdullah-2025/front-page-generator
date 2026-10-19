import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FeedbackModal from './FeedbackModal';
import * as feedbackApi from './feedbackApi';

jest.mock('./feedbackApi');

describe('FeedbackModal Component', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('does not render when isOpen is false', () => {
    render(<FeedbackModal isOpen={false} onClose={mockOnClose} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('renders dialog with header, star rating, feature pills, message, and optional inputs when isOpen is true', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="general" />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /share your feedback/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /overall website/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /assignment front page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /project front page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /task front page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /gpa calculator/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/5 of 5 stars/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your feedback & suggestions/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. ali/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. student@szabist\.pk/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit feedback/i })).toBeInTheDocument();
  });

  test('submits project front page feedback under the project category', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="project_cover" />);

    expect(screen.getByRole('radio', { name: /project front page/i })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByPlaceholderText(/tell us what you like/i), {
      target: { value: 'The project front page looks excellent.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));

    await waitFor(() => expect(feedbackApi.submitUserFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ feature: 'project_cover' })
    ));
  });

  test('shows validation message if rating is not selected', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    const submitBtn = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/please select a rating/i)).toBeInTheDocument();
    expect(feedbackApi.submitUserFeedback).not.toHaveBeenCalled();
  });

  test('submits task front page feedback with the task category', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="task_cover" />);
    expect(screen.getByRole('radio', { name: /task front page/i })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'The task front page is helpful.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    await waitFor(() => expect(feedbackApi.submitUserFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ feature: 'task_cover' })
    ));
  });

  test('shows validation message if message is empty', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    // Select 5 stars
    const fiveStars = screen.getByLabelText(/5 of 5 stars/i);
    fireEvent.click(fiveStars);

    const submitBtn = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/please enter a feedback message/i)).toBeInTheDocument();
    expect(feedbackApi.submitUserFeedback).not.toHaveBeenCalled();
  });

  test('submits feedback successfully and shows thank-you state', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({
      ok: true,
      message: 'Feedback received successfully.',
    });

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="assignment_cover" />);

    // Select 5 stars
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));

    // Type feedback message
    const messageInput = screen.getByPlaceholderText(/tell us what you like/i);
    fireEvent.change(messageInput, { target: { value: 'The assignment generator is fantastic!' } });

    // Optional name and email
    const nameInput = screen.getByPlaceholderText(/e\.g\. ali/i);
    fireEvent.change(nameInput, { target: { value: 'Zubair' } });

    // Submit
    const submitBtn = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/thank you for your feedback!/i)).toBeInTheDocument();
    });

    expect(feedbackApi.submitUserFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        rating: 5,
        message: 'The assignment generator is fantastic!',
        feature: 'assignment_cover',
        userName: 'Zubair',
      })
    );
  });

  test('displays error banner if submission fails', async () => {
    feedbackApi.submitUserFeedback.mockRejectedValueOnce(
      new Error('Failed to connect to database')
    );

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.click(screen.getByLabelText(/4 of 5 stars/i));
    const messageInput = screen.getByPlaceholderText(/tell us what you like/i);
    fireEvent.change(messageInput, { target: { value: 'Good tool but needs dark mode.' } });

    const submitBtn = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/failed to connect to database/i)).toBeInTheDocument();
    });
  });

  test('closes modal on close button click and escape key', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    const closeBtn = screen.getByRole('button', { name: /close feedback modal/i });
    fireEvent.click(closeBtn);
    expect(mockOnClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(mockOnClose).toHaveBeenCalledTimes(2);
  });
});
