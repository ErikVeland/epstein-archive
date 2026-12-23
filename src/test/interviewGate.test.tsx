// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import EvidenceSpotlightPage from '../client/pages/EvidenceSpotlightPage';

it('requires both actions and resets consent when the reader hides the record', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    act(() =>
      root.render(
        <HelmetProvider>
          <MemoryRouter>
            <EvidenceSpotlightPage />
          </MemoryRouter>
        </HelmetProvider>,
      ),
    );
    const gate = host.querySelector('section[aria-labelledby="interview-warning"]')!;
    const button = gate.querySelector('button')!;
    const checkbox = () => gate.querySelector('input')!;
    expect(button.disabled).toBe(true);
    expect(gate.innerHTML).not.toContain('EFTA00147661');
    act(() => checkbox().click());
    expect(gate.querySelector('a')).toBeNull();
    act(() => button.click());
    expect(gate.innerHTML).toContain('DataSet%209/EFTA00147661.pdf');
    expect(gate.innerHTML).toContain('/documents/1214495');
    act(() => button.click());
    expect(gate.querySelector('a')).toBeNull();
    expect(checkbox().checked).toBe(false);
    expect(button.disabled).toBe(true);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
