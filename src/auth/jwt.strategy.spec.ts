// import { UnauthorizedException } from '@nestjs/common';
// import { ConfigService } from '@nestjs/config';
// import { AuthService } from './auth.service';
// import { JwtStrategy } from './jwt.strategy';

// describe('JwtStrategy', () => {
//   const authService = { isTokenRevoked: jest.fn() };
//   const configService = { get: jest.fn().mockReturnValue('test-secret') };
//   let strategy: JwtStrategy;

//   beforeEach(() => {
//     jest.clearAllMocks();
//     authService.isTokenRevoked.mockResolvedValue(false);
//     strategy = new JwtStrategy(
//       configService as unknown as ConfigService,
//       authService as unknown as AuthService,
//     );
//   });

//   const payload = {
//     sub: 12,
//     email: 'patient@example.com',
//     username: 'Patient',
//     roles: ['PATIENT'],
//     jti: '1c6a9c5e-c287-4f48-960a-e72c66b88a12',
//     exp: 1_800_000_000,
//   };

//   it('rejects a revoked token', async () => {
//     authService.isTokenRevoked.mockResolvedValue(true);

//     await expect(strategy.validate(payload)).rejects.toBeInstanceOf(
//       UnauthorizedException,
//     );
//   });

//   it('returns the token identity when the token is not revoked', async () => {
//     await expect(strategy.validate(payload)).resolves.toEqual({
//       userId: 12,
//       email: 'patient@example.com',
//       username: 'Patient',
//       roles: ['PATIENT'],
//       jti: payload.jti,
//       exp: payload.exp,
//     });
//   });
// });
