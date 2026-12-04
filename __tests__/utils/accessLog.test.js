import { EventEmitter } from 'node:events';
import accessLog from '../../utils/accessLog';
import logger from '../../utils/logger';

jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
}));

describe('accessLog', () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      method: 'GET',
      url: '/api/services',
      headers: {
        'user-agent': 'test-agent',
        referer: 'https://example.com',
        referrer: 'https://fallback.example.com',
      },
      socket: { remoteAddress: '127.0.0.1' },
    };
    res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      getHeader: jest.fn().mockReturnValue('1024'),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls next immediately and logs the final response on finish', () => {
    jest.spyOn(process.hrtime, 'bigint').mockReturnValueOnce(0n).mockReturnValueOnce(2500000n);
    const next = jest.fn();

    accessLog(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(logger.info).not.toHaveBeenCalled();

    res.statusCode = 201;
    res.emit('finish');

    expect(res.getHeader).toHaveBeenCalledWith('content-length');
    expect(logger.info).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledWith(
      {
        type: 'access',
        remote_addr: '127.0.0.1',
        method: 'GET',
        url: '/api/services',
        status: 201,
        bytes: '1024',
        referrer: 'https://example.com',
        user_agent: 'test-agent',
        duration_ms: '2.50',
      },
      'GET /api/services 201 1024B'
    );
  });

  it.each([
    ['the header is absent', () => undefined],
    ['the getter is absent', undefined],
  ])('logs zero bytes when %s', (_description, getHeader) => {
    delete req.socket;
    req.headers = { referrer: 'https://fallback.example.com' };
    res.getHeader = getHeader;

    accessLog(req, res);
    res.emit('finish');

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        bytes: 0,
        remote_addr: undefined,
        referrer: 'https://fallback.example.com',
        user_agent: undefined,
      }),
      'GET /api/services 200 0B'
    );
  });
});
