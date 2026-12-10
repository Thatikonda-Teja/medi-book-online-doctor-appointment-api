import { Role } from '../../role/entity/role.entity';
import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  username!: string;
  
  @Column({ unique: true })
  useremail!: string;

  @Column()
  userpassword!: string;

  @ManyToMany(() => Role, (role) => role.users)
  @JoinTable({ name: 'user_roles_role' })
  roles!: Role[];
}