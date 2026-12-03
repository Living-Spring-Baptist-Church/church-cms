// The Deno runtime APIs the edge functions use, declared for tsc and ESLint. Deno provides them at run time.
declare namespace Deno {
  function serve(handler: (request: Request) => Response | Promise<Response>): unknown;
  const env: {
    get(name: string): string | undefined;
  };
}
