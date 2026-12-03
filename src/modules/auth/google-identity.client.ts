import { Injectable } from '@nestjs/common';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { AppConfig } from '../../config/app.config.js';

export interface GoogleIdentity {
  googleId: string;
  email: string;
  emailVerified: boolean;
  firstName: string;
  lastName: string;
}

@Injectable()
export class GoogleIdentityClient {
  private readonly client: OAuth2Client;

  constructor(private readonly config: AppConfig) {
    this.client = new OAuth2Client(config.google);
  }

  async authorization(state: string) {
    const { codeVerifier, codeChallenge } = await this.client.generateCodeVerifierAsync();
    const url = this.client.generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      state,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
      prompt: 'select_account',
    });
    return { url, codeVerifier };
  }

  /** Exchanges the code and verifies the ID token's signature and audience. */
  async exchange(code: string, codeVerifier: string): Promise<GoogleIdentity> {
    const { tokens } = await this.client.getToken({ code, codeVerifier });
    if (!tokens.id_token) throw new Error('Google returned no ID token');

    const ticket = await this.client.verifyIdToken({
      idToken: tokens.id_token,
      audience: this.config.google.clientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) throw new Error('Incomplete Google ID token');

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: payload.email_verified === true,
      firstName: payload.given_name ?? payload.email.split('@')[0],
      lastName: payload.family_name ?? '',
    };
  }
}
