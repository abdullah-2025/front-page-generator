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
    expect(screen.getByRole('radio', { name: /assignment cover page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /project cover page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /lab task cover page/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /gpa calculator/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/5 of 5 stars/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your feedback & suggestions/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. ali/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. student@szabist\.pk/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^submit$/i })).toBeInTheDocument();
  });

  test('keeps the form body and actions in separate responsive regions', () => {
    const { container } = render(
      <FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="general" />
    );

    const form = container.querySelector('.feedback-modal-form');
    expect(form).toBeInTheDocument();
    expect(form.querySelector('.feedback-modal-body')).toBeInTheDocument();
    expect(form.querySelector('.feedback-modal-footer')).toContainElement(
      screen.getByRole('button', { name: /^submit$/i })
    );
  });

  test('locks document scrolling while open and restores previous styles on close', () => {
    document.body.style.overflow = 'auto';
    document.body.style.overscrollBehavior = 'contain';
    document.documentElement.style.overflow = 'scroll';
    document.documentElement.style.overscrollBehavior = 'auto';

    const { rerender } = render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.overscrollBehavior).toBe('none');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');

    rerender(<FeedbackModal isOpen={false} onClose={mockOnClose} />);

    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.style.overscrollBehavior).toBe('contain');
    expect(document.documentElement.style.overflow).toBe('scroll');
    expect(document.documentElement.style.overscrollBehavior).toBe('auto');

    document.body.style.overflow = '';
    document.body.style.overscrollBehavior = '';
    document.documentElement.style.overflow = '';
    document.documentElement.style.overscrollBehavior = '';
  });

  test('submits project cover page feedback under the project category', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="project_cover" />);

    expect(screen.getByRole('radio', { name: /project cover page/i })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByPlaceholderText(/tell us what you like/i), {
      target: { value: 'The project cover page looks excellent.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    await waitFor(() => expect(feedbackApi.submitUserFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ feature: 'project_cover' })
    ));
  });

  test('shows and reveals the rating validation message if rating is not selected', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'Helpful feedback' },
    });

    const ratingGroup = screen.getByRole('radiogroup', { name: /star rating from 1 to 5/i });
    const ratingSection = ratingGroup.closest('.feedback-field-group');
    ratingSection.scrollIntoView = jest.fn();

    const submitBtn = screen.getByRole('button', { name: /^submit$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/please select a rating/i)).toBeInTheDocument();
    expect(ratingGroup).toHaveAttribute('aria-invalid', 'true');
    expect(ratingGroup).toHaveAttribute('aria-describedby', 'feedback-rating-error');
    await waitFor(() => {
      expect(ratingSection.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(screen.getByLabelText(/1 of 5 stars/i)).toHaveFocus();
    });
    expect(feedbackApi.submitUserFeedback).not.toHaveBeenCalled();
  });

  test('shows both required-field errors when feedback and rating are empty', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    const messageInput = screen.getByLabelText(/your feedback & suggestions/i);
    const messageSection = messageInput.closest('.feedback-field-group');
    messageSection.scrollIntoView = jest.fn();
    const ratingGroup = screen.getByRole('radiogroup', { name: /star rating from 1 to 5/i });

    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    expect(screen.getByText(/please enter a feedback message/i)).toBeInTheDocument();
    expect(screen.getByText(/please select a rating/i)).toBeInTheDocument();
    expect(messageInput).toHaveAttribute('aria-invalid', 'true');
    expect(ratingGroup).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => {
      expect(messageSection.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(messageInput).toHaveFocus();
    });
    expect(feedbackApi.submitUserFeedback).not.toHaveBeenCalled();
  });

  test('submits task cover page feedback with the task category', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="task_cover" />);
    expect(screen.getByRole('radio', { name: /lab task cover page/i })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'The task cover page is helpful.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    await waitFor(() => expect(feedbackApi.submitUserFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ feature: 'task_cover' })
    ));
  });

  test('shows and reveals the validation message if feedback is empty', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    const fiveStars = screen.getByLabelText(/5 of 5 stars/i);
    fireEvent.click(fiveStars);

    const messageInput = screen.getByLabelText(/your feedback & suggestions/i);
    const messageSection = messageInput.closest('.feedback-field-group');
    messageSection.scrollIntoView = jest.fn();

    const submitBtn = screen.getByRole('button', { name: /^submit$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/please enter a feedback message/i)).toBeInTheDocument();
    expect(messageInput).toHaveAttribute('aria-invalid', 'true');
    expect(messageInput).toHaveAttribute('aria-describedby', 'feedback-message-error');
    await waitFor(() => {
      expect(messageSection.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(messageInput).toHaveFocus();
    });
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
    const submitBtn = screen.getByRole('button', { name: /^submit$/i });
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

    const submitBtn = screen.getByRole('button', { name: /^submit$/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/failed to connect to database/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/thank you for your feedback!/i)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /share your feedback/i })).toBeInTheDocument();
    expect(submitBtn).toBeEnabled();
  });

  test('waits for confirmation and prevents duplicate submissions while pending', async () => {
    let resolveSubmission;
    feedbackApi.submitUserFeedback.mockReturnValueOnce(new Promise((resolve) => {
      resolveSubmission = resolve;
    }));
    const { container } = render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'Great tools!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    expect(screen.getByRole('button', { name: /submitting/i })).toBeDisabled();
    expect(screen.queryByText(/thank you for your feedback!/i)).not.toBeInTheDocument();
    fireEvent.submit(container.querySelector('form'));
    expect(feedbackApi.submitUserFeedback).toHaveBeenCalledTimes(1);

    resolveSubmission({ ok: true });
    expect(await screen.findByRole('dialog', { name: /feedback submitted/i })).toBeInTheDocument();
    expect(screen.getByText('Your feedback has been submitted successfully. Your suggestions help us improve the experience for everyone at SZABIST.')).toBeInTheDocument();
  });

  test('Submit Another returns to a fresh form with the default category', async () => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} defaultFeature="assignment_cover" />);
    fireEvent.click(screen.getByRole('radio', { name: /gpa calculator/i }));
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'Great tools!' },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ali/i), { target: { value: 'Ali' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. student@szabist\.pk/i), {
      target: { value: 'ali@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /submit another/i }));

    expect(screen.getByRole('dialog', { name: /share your feedback/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/your feedback & suggestions/i)).toHaveValue('');
    expect(screen.getByPlaceholderText(/e\.g\. ali/i)).toHaveValue('');
    expect(screen.getByPlaceholderText(/e\.g\. student@szabist\.pk/i)).toHaveValue('');
    expect(screen.getByLabelText(/5 of 5 stars/i)).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radio', { name: /assignment cover page/i })).toHaveAttribute('aria-checked', 'true');
  });

  test.each(['Done', 'Close feedback modal'])('%s closes the success modal; outside clicks keep it open', async (buttonName) => {
    feedbackApi.submitUserFeedback.mockResolvedValueOnce({ ok: true });
    function ModalHarness() {
      const [isOpen, setIsOpen] = React.useState(true);
      return <FeedbackModal isOpen={isOpen} onClose={() => setIsOpen(false)} />;
    }
    render(<ModalHarness />);
    fireEvent.click(screen.getByLabelText(/5 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'Great tools!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    await screen.findByRole('dialog', { name: /feedback submitted/i });
    fireEvent.click(screen.getByRole('dialog'));
    expect(screen.getByText(/thank you for your feedback!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: buttonName }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('keeps entered feedback when the backdrop is clicked', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.click(screen.getByRole('radio', { name: /project cover page/i }));
    fireEvent.click(screen.getByLabelText(/4 of 5 stars/i));
    fireEvent.change(screen.getByLabelText(/your feedback & suggestions/i), {
      target: { value: 'Please keep this draft feedback.' },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ali/i), {
      target: { value: 'Ali' },
    });

    fireEvent.click(screen.getByRole('dialog'));

    expect(mockOnClose).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: /project cover page/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/4 of 5 stars/i)).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/your feedback & suggestions/i)).toHaveValue('Please keep this draft feedback.');
    expect(screen.getByPlaceholderText(/e\.g\. ali/i)).toHaveValue('Ali');
  });

  test('only closes through the close button, not the Escape key', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(mockOnClose).not.toHaveBeenCalled();

    const closeBtn = screen.getByRole('button', { name: /close feedback modal/i });
    fireEvent.click(closeBtn);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});
