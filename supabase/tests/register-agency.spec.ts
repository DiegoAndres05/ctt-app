import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('npm:@supabase/supabase-js@2', () => ({ createClient }));

describe('POST register-agency', () => {
  let post: () => Promise<Response>;
  const createUser = vi.fn();
  const deleteUser = vi.fn();
  const rpc = vi.fn();

  beforeEach(async () => {
    vi.resetModules();
    vi.resetAllMocks();
    const serve = vi.fn();
    vi.stubGlobal('Deno', { env: { get: () => 'test' }, serve });
    createClient.mockReturnValue({ rpc, auth: { admin: { createUser, deleteUser } } });
    await import('../functions/register-agency/index');
    const handler = serve.mock.calls[0][0];
    post = () =>
      handler(
        new Request('http://localhost/register-agency', {
          method: 'POST',
          body: JSON.stringify({
            agency_name: 'Agencia',
            full_name: 'Ana',
            email: 'a@example.test',
            password: 'password123',
            enabled: true,
          }),
        }),
      );
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['disabled', 'lookup-error', 'disconnected'])(
    'rejects %s before provisioning',
    async (mode) => {
      if (mode === 'disconnected') rpc.mockRejectedValue(new Error('offline'));
      else
        rpc.mockResolvedValue({
          data: mode === 'lookup-error',
          error: mode === 'lookup-error' ? {} : null,
        });
      const response = await post();
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ code: 'AGENCY_REGISTRATION_UNAVAILABLE' });
      expect(rpc).toHaveBeenCalledWith('feature_enabled', { p_key: 'agency_registration' });
      expect(createUser).not.toHaveBeenCalled();
    },
  );

  it('removes a provisional account if registration closes between the two calls', async () => {
    rpc
      .mockResolvedValueOnce({ data: true })
      .mockResolvedValueOnce({ error: { message: 'AGENCY_REGISTRATION_UNAVAILABLE' } });
    createUser.mockResolvedValue({ data: { user: { id: 'founder' } } });
    deleteUser.mockResolvedValue({ error: null });
    const response = await post();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'AGENCY_REGISTRATION_UNAVAILABLE' });
    expect(deleteUser).toHaveBeenCalledWith('founder');
  });
});
