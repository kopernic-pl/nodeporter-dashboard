import React from 'react';
import styled from 'styled-components';

const Icon = styled.svg`
  transition: stroke 0.2s ease;

  path,
  rect {
    stroke: var(--retro-text);
  }

  a:hover & {
    path,
    rect {
      stroke: var(--retro-accent1);
    }
  }
`;

const ExternalLinkIcon = ({ size = 16 }) => (
  <Icon
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="external-link-icon"
  >
    <path d="M7 13L13 7M10 7H13V10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="3" y="3" width="14" height="14" rx="3" strokeWidth="2" />
  </Icon>
);

export default ExternalLinkIcon;
