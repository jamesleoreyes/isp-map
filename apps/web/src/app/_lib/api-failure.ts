/** An answer the API gave instead of the data, such as a 429. */
export class ApiFailure extends Error {
  readonly status: number;
  constructor(status: number, path: string) {
    super(`The API answered ${status} for ${path}`);
    this.status = status;
  }
}

/**
 * Whether asking again may bring the answer: when the network failed, or
 * the API is down, slow to answer or too busy. A wrong address, a request
 * it refused, or an answer the site can't read won't come right by
 * waiting.
 */
export function mayRecover(error: unknown): boolean {
  if (error instanceof ApiFailure) {
    return error.status >= 500 || error.status === 408 || error.status === 429;
  }
  // fetch fails with a TypeError when the network does.
  return error instanceof TypeError;
}
