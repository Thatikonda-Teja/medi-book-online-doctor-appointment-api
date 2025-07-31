import { Category } from 'category/category.entity';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column('decimal')
  price: number;

  @Column({ nullable: true }) //NEW added col we need to put nullable true because already table has rows , if we wont put null that rows must have this image value other wize error occure (all are null values).
  //when we put null truewe can leave it empty db wont complain
  image: string;

  @Column({ nullable: true })

  producttype: string;

  @Column({ nullable: true })
  color: string;

  @ManyToOne(() => Category, (category) => category.products)
  category: Category;
} 
