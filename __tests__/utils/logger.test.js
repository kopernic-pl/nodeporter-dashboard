jest.unmock('../../utils/logger');
jest.mock('pino', () => jest.fn());

describe('logger', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.resetModules();
  });

  it.each([
    ['production', undefined, 'info', undefined],
    ['development', 'debug', 'debug', { target: 'pino-pretty' }],
  ])('configures Pino for %s', (nodeEnv, logLevel, level, transport) => {
    const env = { ...process.env, NODE_ENV: nodeEnv };
    delete env.LOG_LEVEL;
    if (logLevel) {
      env.LOG_LEVEL = logLevel;
    }
    jest.replaceProperty(process, 'env', env);

    const pino = require('pino');
    require('../../utils/logger');

    expect(pino).toHaveBeenCalledWith({ level, transport });
  });
});
