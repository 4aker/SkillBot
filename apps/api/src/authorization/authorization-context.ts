import { UnauthorizedException } from '@nestjs/common';

/** Request-local capability. No public owner/token/digest fields, no JSON payload. */
export class AuthorizationContext {
  toJSON(): null { return null; }
}
interface State {
  ownerId: string;
  expiresAt: string;
  digest: Buffer;
  mutation: boolean;
}
const states = new WeakMap<AuthorizationContext, State>();
const requests = new WeakMap<object, AuthorizationContext>();

/** Internal issuer used only after active C1 resolution and request policy checks. */
export function issueContext(request: object, state: State): void {
  const context = Object.freeze(new AuthorizationContext());
  states.set(context, { ...state, digest: Buffer.from(state.digest) });
  requests.set(request, context);
}

export function requestContext(request: object): AuthorizationContext {
  const context = requests.get(request);
  if (!context) throw new UnauthorizedException('Authentication required');
  return context;
}

/** Trusted repository boundary only. Caller-supplied plain objects cannot act as principals. */
export function contextState(context: AuthorizationContext): Readonly<State> {
  const state = states.get(context);
  if (!state) throw new UnauthorizedException('Authentication required');
  return { ...state, digest: Buffer.from(state.digest) };
}

export function clearRequestContext(request: object): void {
  requests.delete(request);
}
