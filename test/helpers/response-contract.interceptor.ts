import { isDeepStrictEqual } from 'node:util';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { map, type Observable } from 'rxjs';
import { ROUTE_RESPONSES } from '../../src/openapi/route-responses.map.js';

/** Fails a request whose response differs from the documented schema. */
export class ResponseContractInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const { method, route } = context
      .switchToHttp()
      .getRequest<{ method: string; route: { path: string } }>();
    const key = `${method} ${route.path}`;

    return next.handle().pipe(
      map((data: unknown) => {
        if (data !== undefined) this.check(key, data);
        return data;
      }),
    );
  }

  private check(key: string, data: unknown): void {
    const wire: unknown = JSON.parse(JSON.stringify(data));
    const result = ROUTE_RESPONSES.get(key)?.safeParse(wire);
    // The equality check also catches fields the schema does not list.
    if (result?.success && isDeepStrictEqual(result.data, wire)) return;

    const paths = result?.error?.issues.map((issue) => issue.path.join('.'));
    const reason = !result ? 'no schema' : (paths?.join(', ') ?? 'undocumented field');
    console.error(`Response contract broken: ${key} (${reason})`);
    throw new Error('Response contract broken');
  }
}
