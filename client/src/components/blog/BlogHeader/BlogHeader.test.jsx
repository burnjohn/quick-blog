import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import BlogHeader from '.';

const mockBlog = {
  title: 'Test Blog',
  createdAt: '2026-03-01T00:00:00Z',
};

describe('BlogHeader', () => {
  it('renders blog title, date, and default author', () => {
    render(<BlogHeader blog={mockBlog} />);

    expect(screen.getByText('Test Blog')).toBeInTheDocument();
    expect(screen.getByText(/march/i)).toBeInTheDocument();
    expect(screen.getByText('Michael Brown')).toBeInTheDocument();
  });

  it('renders subtitle when present', () => {
    const blogWithSub = { ...mockBlog, subTitle: 'A great subtitle' };
    render(<BlogHeader blog={blogWithSub} />);

    expect(screen.getByText('A great subtitle')).toBeInTheDocument();
  });

  it('shows "<n> min read" under the title at 200 words per minute', () => {
    const description = `<p>${Array.from({ length: 1300 }, () => 'word').join(' ')}</p>`;
    render(<BlogHeader blog={{ ...mockBlog, description }} />);

    const readingTime = screen.getByText('7 min read');
    const title = screen.getByRole('heading', { level: 1, name: 'Test Blog' });
    expect(title.compareDocumentPosition(readingTime) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('places the reading time after the subtitle and before the byline', () => {
    render(<BlogHeader blog={{ ...mockBlog, subTitle: 'A great subtitle', description: '<p>short</p>' }} />);

    const readingTime = screen.getByText('1 min read');
    const subtitle = screen.getByRole('heading', { level: 2, name: 'A great subtitle' });
    const byline = screen.getByText('Written by');
    expect(subtitle.compareDocumentPosition(readingTime) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(readingTime.compareDocumentPosition(byline) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('no longer shows the reading time in the byline box', () => {
    render(<BlogHeader blog={{ ...mockBlog, description: '<p>short</p>' }} />);

    expect(screen.queryByText('Reading time')).not.toBeInTheDocument();
    expect(screen.queryByText(/^\d+\s*min$/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/min read/)).toHaveLength(1);
  });

  it('shows the view count with thousands separators next to the date', () => {
    render(<BlogHeader blog={{ ...mockBlog, views: 1234 }} />);

    expect(screen.getByText('1,234 views')).toBeInTheDocument();
  });

  it('uses the singular for one view and 0 when views are missing', () => {
    const { rerender } = render(<BlogHeader blog={{ ...mockBlog, views: 1 }} />);
    expect(screen.getByText('1 view')).toBeInTheDocument();

    rerender(<BlogHeader blog={mockBlog} />);
    expect(screen.getByText('0 views')).toBeInTheDocument();
  });

  it('omits subtitle when absent', () => {
    const { container } = render(<BlogHeader blog={mockBlog} />);

    const h2 = container.querySelector('h2');
    expect(h2).not.toBeInTheDocument();
  });
});
