import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private authService: AuthService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET must be configured');
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: secret,
    });
  }

  async validate(payload: {
    sub: number;
    email: string;
    username: string;
    roles: string[];
    jti?: string;
    exp?: number;
  }) {
    if (!payload.jti || typeof payload.exp !== 'number') {
      throw new UnauthorizedException('Invalid access token');
    }

    if (await this.authService.isTokenRevoked(payload.jti)) {
      throw new UnauthorizedException('Access token has been revoked');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      username: payload.username,
      roles: payload.roles,
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
