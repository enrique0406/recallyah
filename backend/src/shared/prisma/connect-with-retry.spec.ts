import { connectWithRetry } from './connect-with-retry';

describe('connectWithRetry', () => {
  it('vuelve en el primer intento si MySQL ya está', async () => {
    const connect = jest.fn().mockResolvedValue(undefined);
    const sleep = jest.fn();
    const log = jest.fn();

    await connectWithRetry(connect, { attempts: 5, delayMs: 10, sleep, log });

    expect(connect).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it('reintenta y gana cuando MySQL tarda en escuchar', async () => {
    const connect = jest
      .fn()
      .mockRejectedValueOnce(new Error('P1001'))
      .mockRejectedValueOnce(new Error('P1001'))
      .mockResolvedValueOnce(undefined);
    const sleep = jest.fn().mockResolvedValue(undefined);
    const log = jest.fn();

    await connectWithRetry(connect, { attempts: 5, delayMs: 25, sleep, log });

    expect(connect).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(25);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('intento 1/5'));
    expect(log).toHaveBeenCalledWith('MySQL listo en el intento 3/5');
  });

  it('lanza el último error si MySQL nunca aparece', async () => {
    const connect = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const sleep = jest.fn().mockResolvedValue(undefined);

    await expect(
      connectWithRetry(connect, { attempts: 3, delayMs: 1, sleep }),
    ).rejects.toThrow('ECONNREFUSED');

    expect(connect).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });
});
