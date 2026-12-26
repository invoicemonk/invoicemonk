import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { TurnstileWidget } from './TurnstileWidget';
import { TURNSTILE_SITE_KEY } from '@/lib/turnstile';

describe('TurnstileWidget', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    delete window.turnstile;
  });

  it('shows a retry message and no token when the Cloudflare script fails to load', async () => {
    const onToken = vi.fn();
    render(<TurnstileWidget onTokenChange={onToken} />);

    const script = document.getElementById('cf-turnstile-script') as HTMLScriptElement;
    expect(script).not.toBeNull();
    await act(async () => {
      script.onerror?.(new Event('error'));
    });

    expect(await screen.findByRole('alert')).toHaveTextContent("security check couldn't load");
    expect(screen.getByRole('button', { name: /retry security check/i })).toBeInTheDocument();
    expect(onToken).not.toHaveBeenCalledWith(expect.any(String));
  });

  it('renders with the configured site key and passes the token up', async () => {
    let opts: Record<string, any> = {};
    window.turnstile = {
      render: vi.fn((_el, o) => {
        opts = o;
        return 'widget-1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    const onToken = vi.fn();
    render(<TurnstileWidget onTokenChange={onToken} />);

    await act(async () => {});
    expect(window.turnstile.render).toHaveBeenCalledTimes(1);
    expect(opts.sitekey).toBe(TURNSTILE_SITE_KEY);

    act(() => opts.callback('tok_123'));
    expect(onToken).toHaveBeenLastCalledWith('tok_123');

    act(() => opts['expired-callback']());
    expect(onToken).toHaveBeenLastCalledWith(null);
  });
});
