import { SetMetadata } from '@nestjs/common';

export const CHECK_ORIGIN = 'checkOrigin';

/** For routes that must check Origin even without an auth cookie. */
export const CheckOrigin = () => SetMetadata(CHECK_ORIGIN, true);
