import { Role } from 'role/entity/role.entity';
import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity()
export class User{
  @Column()
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  username: string;
  
  @Column()
  useremail: string;

  @Column()
  userpassword: string;

  @ManyToMany(() => Role, (role) => role.name)
  @JoinTable()
  roles: Role[];
}