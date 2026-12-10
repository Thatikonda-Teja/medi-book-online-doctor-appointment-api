import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from './entity/user.entity';
import { CreateUserDto } from './dto/user.dto';
import * as bcrypt from 'bcryptjs';
@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  // async createUser(userDto: CreateUserDto): Promise<User> {
  //   // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  //   const user = this.userRepository.create(userDto);
  //   return await this.userRepository.save(user);
  // }

  async createUser(userDto: CreateUserDto): Promise<User> {
    const hashedPassword = await bcrypt.hash(userDto.userpassword, 10); // 🔐 Hashing

    const newUser = this.userRepository.create({
      ...userDto,
      userpassword: hashedPassword, // ✅ Store hashed password
    });
    try {
      return await this.userRepository.save(newUser);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }
  
  async findUser(): Promise<User[]> {
    return await this.userRepository.find()
  }
  // user.service.ts

  async findByEmail(email: string): Promise<User | null> {
     
    return this.userRepository.findOne({
      where: { useremail: email },
      relations: ['roles'], //We use relations: ['roles'] to tell TypeORM to eagerly fetch the related roles of the user from the database. This ensures we get the full user object along with their assigned roles for authorization checks.
    }); 
}
// relations: ['roles']
// ➡️ Load user
// ➡️ Load all roles that belong to user
// ➡️ Return fully populated user object
}
