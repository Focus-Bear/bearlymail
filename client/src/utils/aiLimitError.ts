import type { AxiosError } from 'axios';

import { HTTP_PAYMENT_REQUIRED } from 'constants/numbers';
import { AI_VOLUME_LIMIT_REACHED_CODE } from 'constants/strings';

type ErrorWithResponse = Pick<AxiosError<{ code?: string }>, 'response'>;

function hasResponse(error: unknown): error is ErrorWithResponse {
  return typeof error === 'object' && error !== null && 'response' in error;
}

/** True when the server refused an AI request because the plan's AI volume for this cycle is used up. */
export function isAiLimitError(error: unknown): boolean {
  if (!hasResponse(error)) {
    return false;
  }
  return (
    error.response?.status === HTTP_PAYMENT_REQUIRED && error.response?.data?.code === AI_VOLUME_LIMIT_REACHED_CODE
  );
}
