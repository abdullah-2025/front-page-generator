import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the main screen feature cards', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: /assignment front page/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /gpa calculator/i })).toBeInTheDocument();
});
