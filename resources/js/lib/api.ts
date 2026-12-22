import { ref } from 'vue';
import type { RouteDefinition } from '@/wayfinder';

type Method = 'post' | 'put' | 'patch' | 'delete';

/** True when the last save failed, so the host can be warned. */
export const saveFailed = ref(false);

let queue: Promise<void> = Promise.resolve();

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Saves in the background, in order, without blocking the board.
 * The state of the round lives in the browser; the server keeps a copy.
 */
export function save(
    route: RouteDefinition<Method>,
    body?: Record<string, unknown>,
): void {
    queue = queue.then(async () => {
        try {
            const response = await fetch(route.url, {
                method: route.method.toUpperCase(),
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': xsrfToken(),
                },
                body: body === undefined ? undefined : JSON.stringify(body),
            });

            saveFailed.value = !response.ok;
        } catch {
            saveFailed.value = true;
        }
    });
}

/** Resolves once everything sent so far has been saved. */
export function saved(): Promise<void> {
    return queue;
}
