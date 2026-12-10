import { ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { RoleName } from '../role/role-name.enum';
import { RoleService } from '../role/role.service';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { CreateRegisterDto } from './dto/register.dto';
import { RevokedToken } from './entity/revoked-token.entity';

describe('AuthService', () => {
  const patientRole = { id: 3, name: RoleName.PATIENT };
  const userService = {
    findByEmail: jest.fn(),
    createUser: jest.fn(),
  };
  const roleService = { findByName: jest.fn() };
  const jwtService = { signAsync: jest.fn() };
  const revokedTokenRepository = {
    delete: jest.fn(),
    insert: jest.fn(),
    findOneBy: jest.fn(),
  };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      userService as unknown as UserService,
      jwtService as unknown as JwtService,
      roleService as unknown as RoleService,
      revokedTokenRepository as unknown as Repository<RevokedToken>,
    );
    roleService.findByName.mockResolvedValue(patientRole);
    userService.findByEmail.mockResolvedValue(null);
    revokedTokenRepository.delete.mockResolvedValue({ affected: 0 });
    revokedTokenRepository.insert.mockResolvedValue(undefined);
    revokedTokenRepository.findOneBy.mockResolvedValue(null);
  });

  it('always assigns PATIENT on public registration', async () => {
    userService.createUser.mockResolvedValue({
      id: 12,
      username: 'A Patient',
      useremail: 'patient@example.com',
    });

    const result = await service.createReisterUser({
      username: ' A Patient ',
      useremail: 'PATIENT@example.com',
      userpassword: 'password123',
      role: RoleName.ADMIN,
    } as CreateRegisterDto);

    expect(userService.createUser).toHaveBeenCalledWith({
      username: 'A Patient',
      useremail: 'patient@example.com',
      userpassword: 'password123',
      roles: [patientRole],
    });
    expect(result.roles).toEqual([RoleName.PATIENT]);
  });

  it('rejects duplicate email registration', async () => {
    userService.findByEmail.mockResolvedValue({ id: 1 });

    await expect(
      service.createReisterUser({
        username: 'Patient',
        useremail: 'patient@example.com',
        userpassword: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userService.createUser).not.toHaveBeenCalled();
  });

  it('revokes an access token until its expiration', async () => {
    const expiresAtSeconds = Math.floor(Date.now() / 1000) + 900;

    await expect(
      service.logout('token-id', expiresAtSeconds),
    ).resolves.toEqual({ message: 'Logged out successfully' });

    expect(revokedTokenRepository.insert).toHaveBeenCalledWith({
      jti: 'token-id',
      expiresAt: new Date(expiresAtSeconds * 1000),
    });
  });

  it('checks whether an access token has been revoked', async () => {
    revokedTokenRepository.findOneBy.mockResolvedValue({ jti: 'token-id' });

    await expect(service.isTokenRevoked('token-id')).resolves.toBe(true);
    expect(revokedTokenRepository.findOneBy).toHaveBeenCalledWith({
      jti: 'token-id',
    });
  });
});
