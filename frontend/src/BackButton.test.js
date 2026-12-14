import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import BackButton from './BackButton';

// Same CRA resolver workaround as FloatingFeedbackButton.test.js.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});

function renderAt(route, ui) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/" element={<p>Home screen</p>} />
        <Route path="/somewhere" element={<p>Somewhere screen</p>} />
        <Route path="*" element={ui} />
      </Routes>
    </MemoryRouter>
  );
}

test('renders a "Back" button with the shared positioning class', () => {
  renderAt('/gpa', <BackButton />);
  const button = screen.getByRole('button', { name: 'Back' });
  expect(button).toHaveClass('page-back-button');
  expect(button).toHaveAttribute('type', 'button');
});

test('navigates home by default', () => {
  renderAt('/feedback', <BackButton />);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Home screen')).toBeInTheDocument();
});

test('navigates to a custom target', () => {
  renderAt('/assignment', <BackButton to="/somewhere" />);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Somewhere screen')).toBeInTheDocument();
});
