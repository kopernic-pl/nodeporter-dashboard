import React from 'react';
import { render } from '@testing-library/react';
import ExternalLinkIcon from '../../components/ExternalLinkIcon';

describe('ExternalLinkIcon', () => {
  it('renders with default size', () => {
    render(<ExternalLinkIcon />);

    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('width', '16');
    expect(svg).toHaveAttribute('height', '16');
    expect(svg).toHaveAttribute('viewBox', '0 0 20 20');
    expect(svg).toHaveAttribute('fill', 'none');
    expect(svg).toHaveClass('external-link-icon');
  });

  it('renders with custom size', () => {
    render(<ExternalLinkIcon size={24} />);

    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('width', '24');
    expect(svg).toHaveAttribute('height', '24');
  });

  it('contains the correct SVG elements', () => {
    render(<ExternalLinkIcon />);

    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();

    // Check for path elements
    const paths = svg.querySelectorAll('path');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute('d', 'M7 13L13 7M10 7H13V10');
    expect(paths[0]).toHaveAttribute('stroke-width', '2');
    expect(paths[0]).toHaveAttribute('stroke-linecap', 'round');
    expect(paths[0]).toHaveAttribute('stroke-linejoin', 'round');

    // Check for rect element
    const rect = svg.querySelector('rect');
    expect(rect).toBeInTheDocument();
    expect(rect).toHaveAttribute('x', '3');
    expect(rect).toHaveAttribute('y', '3');
    expect(rect).toHaveAttribute('width', '14');
    expect(rect).toHaveAttribute('height', '14');
    expect(rect).toHaveAttribute('rx', '3');
    expect(rect).toHaveAttribute('stroke-width', '2');
  });

  it('uses the theme colors for the default and hover strokes', () => {
    render(<ExternalLinkIcon />);

    const styles = document.head.textContent;
    expect(styles).toContain('stroke:var(--retro-text)');
    expect(styles).toMatch(/a:hover[^{}]*\{stroke:var\(--retro-accent1\)/);
  });

  it('has correct namespace and attributes', () => {
    render(<ExternalLinkIcon />);

    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('xmlns', 'http://www.w3.org/2000/svg');
  });
});
