import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TURNSTILE_SCRIPT_URL, TURNSTILE_SITE_KEY } from '@/lib/turnstile';

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = 'cf-turnstile-script';
const LOAD_TIMEOUT_MS = 10_000;

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    document.getElementById(SCRIPT_ID)?.remove();
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    const timer = window.setTimeout(() => reject(new Error('Turnstile load timeout')), LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile unavailable after load'));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  }).catch((err) => {
    scriptPromise = null; // allow a retry to load again
    throw err;
  });

  return scriptPromise;
}

export type TurnstileStatus = 'loading' | 'ready' | 'verified' | 'expired' | 'error';

export interface TurnstileWidgetHandle {
  /** Clear the current token and show a fresh challenge (tokens are single-use). */
  reset: () => void;
}

interface TurnstileWidgetProps {
  /** Called with a token when the visitor passes, and with null when it is cleared. */
  onTokenChange: (token: string | null) => void;
  onStatusChange?: (status: TurnstileStatus) => void;
}

export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  ({ onTokenChange, onStatusChange }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const [status, setStatusState] = useState<TurnstileStatus>('loading');
    const [attempt, setAttempt] = useState(0);

    // Keep the latest callbacks without re-rendering the widget when they change.
    const onTokenRef = useRef(onTokenChange);
    const onStatusRef = useRef(onStatusChange);
    onTokenRef.current = onTokenChange;
    onStatusRef.current = onStatusChange;

    const setStatus = useCallback((next: TurnstileStatus) => {
      setStatusState(next);
      onStatusRef.current?.(next);
    }, []);

    useEffect(() => {
      let cancelled = false;
      setStatus('loading');
      onTokenRef.current(null);

      loadTurnstile()
        .then((api) => {
          if (cancelled || !containerRef.current) return;
          containerRef.current.innerHTML = '';
          widgetIdRef.current = api.render(containerRef.current, {
            sitekey: TURNSTILE_SITE_KEY,
            theme: 'auto',
            callback: (token: string) => {
              onTokenRef.current(token);
              setStatus('verified');
            },
            'expired-callback': () => {
              onTokenRef.current(null);
              setStatus('expired');
            },
            'timeout-callback': () => {
              onTokenRef.current(null);
              setStatus('expired');
            },
            'error-callback': (code?: string) => {
              console.warn('[Turnstile] challenge error', code);
              onTokenRef.current(null);
              setStatus('error');
              return true; // we show our own message and retry button
            },
          });
          setStatus('ready');
        })
        .catch((err) => {
          if (cancelled) return;
          console.warn('[Turnstile]', err);
          setStatus('error');
        });

      return () => {
        cancelled = true;
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            /* widget already gone */
          }
        }
        widgetIdRef.current = null;
      };
    }, [attempt, setStatus]);

    useImperativeHandle(ref, () => ({
      reset: () => {
        onTokenRef.current(null);
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          setStatus('ready');
        } else {
          setAttempt((n) => n + 1);
        }
      },
    }), [setStatus]);

    return (
      <div className="space-y-2">
        <div ref={containerRef} className="flex justify-center min-h-[65px]" />
        {status === 'error' && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-center text-xs text-muted-foreground"
          >
            <p>The security check couldn't load. Check your connection or turn off ad blockers for this site, then retry.</p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setAttempt((n) => n + 1)}>
              Retry security check
            </Button>
          </div>
        )}
        {status === 'expired' && (
          <p className="text-center text-xs text-muted-foreground">The security check expired. Please complete it again.</p>
        )}
      </div>
    );
  },
);

TurnstileWidget.displayName = 'TurnstileWidget';
