/** @jest-environment node */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import styled from 'styled-components';
import MyDocument from '../../pages/_document';

jest.mock('next/document', () => ({
  __esModule: true,
  default: jest.requireActual('next/document').default,
  Html: ({ children }) => <html>{children}</html>,
  Head: ({ children }) => (
    <head>
      <title>NodePorter</title>
      {children}
    </head>
  ),
  Main: () => <div id="__next" />,
  NextScript: () => (
    <script id="__NEXT_DATA__" type="application/json">
      {'{}'}
    </script>
  ),
}));

const App = styled.div`
  color: rebeccapurple;
`;

describe('MyDocument', () => {
  it('preserves existing styles and collects styled-components CSS during server rendering', async () => {
    const renderPage = ({ enhanceApp }) => {
      const EnhancedApp = enhanceApp(App);
      return {
        html: renderToStaticMarkup(<EnhancedApp>Page content</EnhancedApp>),
        styles: <style id="existing-styles">{'body { margin: 0; }'}</style>,
      };
    };

    const result = await MyDocument.getInitialProps({
      renderPage,
      defaultGetInitialProps: (ctx) => ctx.renderPage(),
    });

    expect(result.html).toContain('Page content');
    const styles = renderToStaticMarkup(<>{result.styles}</>);
    expect(styles).toContain('id="existing-styles"');
    expect(styles).toContain('data-styled=');
    expect(styles).toContain('color:rebeccapurple');
  });

  it('propagates server rendering errors', async () => {
    const error = new Error('Page render failed');

    await expect(
      MyDocument.getInitialProps({
        renderPage: () => {
          throw error;
        },
        defaultGetInitialProps: (ctx) => ctx.renderPage(),
      })
    ).rejects.toBe(error);
  });

  it('renders the icons and manifest alongside the Next.js page and scripts', () => {
    const html = renderToStaticMarkup(React.createElement(MyDocument));

    expect(html).toContain('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"');
    expect(html).toContain('rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"');
    expect(html).toContain('rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png"');
    expect(html).toContain('rel="manifest" href="/site.webmanifest"');
    expect(html).toContain(
      '<body><div id="__next"></div><script id="__NEXT_DATA__" type="application/json">{}</script></body>'
    );
  });
});
