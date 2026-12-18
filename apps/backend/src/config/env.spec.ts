import { validateEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5432/portfolio';

describe('validateEnv', () => {
  it('applies development defaults', () => {
    expect(validateEnv({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 5005,
      DATABASE_URL,
      WEB_ORIGIN: 'http://localhost:3000',
      GITHUB_DEPLOY_REPO: 'qvyra/quivery-portfolio',
    });
  });

  it('coerces PORT from a string', () => {
    expect(validateEnv({ DATABASE_URL, PORT: '8080' }).PORT).toBe(8080);
  });

  it('normalizes WEB_ORIGIN to a bare origin', () => {
    const env = validateEnv({
      DATABASE_URL,
      WEB_ORIGIN: 'https://quivery.dev/some/path/',
    });
    expect(env.WEB_ORIGIN).toBe('https://quivery.dev');
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a non-Postgres DATABASE_URL', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://user:pass@localhost/db' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('requires WEB_ORIGIN in production', () => {
    expect(() => validateEnv({ DATABASE_URL, NODE_ENV: 'production' })).toThrow(
      /WEB_ORIGIN/,
    );
  });

  it('requires a REVALIDATE_SECRET of 32+ characters in production', () => {
    const production = {
      DATABASE_URL,
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://quivery.dev',
      CONTACT_API_SECRET: 'c'.repeat(32),
      ADMIN_API_SECRET: 'a'.repeat(32),
    };
    expect(() => validateEnv(production)).toThrow(/REVALIDATE_SECRET/);
    expect(() =>
      validateEnv({ ...production, REVALIDATE_SECRET: 'too-short' }),
    ).toThrow(/REVALIDATE_SECRET/);
    expect(
      validateEnv({ ...production, REVALIDATE_SECRET: 'x'.repeat(32) })
        .REVALIDATE_SECRET,
    ).toHaveLength(32);
  });

  it('requires a CONTACT_API_SECRET of 32+ characters in production', () => {
    const production = {
      DATABASE_URL,
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://quivery.dev',
      REVALIDATE_SECRET: 'r'.repeat(32),
      ADMIN_API_SECRET: 'a'.repeat(32),
    };
    expect(() => validateEnv(production)).toThrow(/CONTACT_API_SECRET/);
    expect(() =>
      validateEnv({ ...production, CONTACT_API_SECRET: 'too-short' }),
    ).toThrow(/CONTACT_API_SECRET/);
    expect(() =>
      validateEnv({ ...production, CONTACT_API_SECRET: 'c'.repeat(32) }),
    ).not.toThrow();
  });

  it('requires an ADMIN_API_SECRET of 32+ characters in production', () => {
    const production = {
      DATABASE_URL,
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://quivery.dev',
      REVALIDATE_SECRET: 'r'.repeat(32),
      CONTACT_API_SECRET: 'c'.repeat(32),
    };
    expect(() => validateEnv(production)).toThrow(/ADMIN_API_SECRET/);
    expect(() =>
      validateEnv({ ...production, ADMIN_API_SECRET: 'too-short' }),
    ).toThrow(/ADMIN_API_SECRET/);
    expect(() =>
      validateEnv({ ...production, ADMIN_API_SECRET: 'a'.repeat(32) }),
    ).not.toThrow();
  });

  describe('an empty line in .env', () => {
    const message = (config: Record<string, unknown>) => {
      try {
        validateEnv(config);
      } catch (error) {
        return (error as Error).message;
      }
      return '';
    };

    it('says the variable is empty, not that it is too short', () => {
      const text = message({ DATABASE_URL, REVALIDATE_SECRET: '' });
      expect(text).toMatch(/REVALIDATE_SECRET is empty/);
      expect(text).toMatch(/delete the line/);
      expect(text).not.toMatch(/Too small/);
    });

    it('names every empty variable at once', () => {
      const text = message({
        DATABASE_URL,
        GITHUB_DEPLOY_TOKEN: '',
        DISCORD_WEBHOOK_URL: '',
      });
      expect(text).toMatch(/GITHUB_DEPLOY_TOKEN is empty/);
      expect(text).toMatch(/DISCORD_WEBHOOK_URL is empty/);
    });

    it('covers required variables too', () => {
      expect(message({ DATABASE_URL: '' })).toMatch(/DATABASE_URL is empty/);
    });

    it('ignores variables the API does not read', () => {
      expect(() =>
        validateEnv({ DATABASE_URL, ADMIN_PASSWORD: '' }),
      ).not.toThrow();
    });
  });

  describe('DISCORD_WEBHOOK_URL', () => {
    const webhook = 'https://discord.com/api/webhooks/123456789/abc_DEF-123';

    it('is optional', () => {
      expect(validateEnv({ DATABASE_URL }).DISCORD_WEBHOOK_URL).toBeUndefined();
    });

    it('accepts a Discord webhook URL', () => {
      expect(
        validateEnv({ DATABASE_URL, DISCORD_WEBHOOK_URL: webhook })
          .DISCORD_WEBHOOK_URL,
      ).toBe(webhook);
    });

    it('rejects anything else without echoing the value', () => {
      const leaked = 'https://example.com/api/webhooks/123/secret-token';
      let message = '';
      try {
        validateEnv({ DATABASE_URL, DISCORD_WEBHOOK_URL: leaked });
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toMatch(/DISCORD_WEBHOOK_URL/);
      expect(message).not.toContain('secret-token');
    });
  });
});
