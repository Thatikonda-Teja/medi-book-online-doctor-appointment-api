import { MigrationInterface, QueryRunner } from 'typeorm';

export class Seeddata1753793465524 implements MigrationInterface {
  name = 'Seeddata1753793465524';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Insert categories
    await queryRunner.query(`
            INSERT INTO category (name) VALUES
            ('Mens'),
            ('Books'),
            ('women')
        `);

    // Fetch category IDs
    const categories = await queryRunner.query(`
            SELECT id, name FROM category WHERE name IN ('Mens', 'Books', 'women')
        `);

    // Map category names to their actual IDs
    const categoryMap: Record<string, number> = {};
    for (const category of categories) {
      categoryMap[category.name] = category.id;
    }

    // Insert products using parameterized query
    await queryRunner.query(
      `INSERT INTO product (name, price, "categoryId" ,image , producttype,color) VALUES 
            ($1, $2, $3 ,$4 ,$5,$6),
            ($7, $8, $9,$10,$11,$12),
            ($13, $14, $15 ,$16 ,$17,$18),
            ($19, $20 ,$21 ,$22,$23 , $24),
            ($25, $26, $27,$28 , $29,$30),
            ($31, $32, $33,$34 , $35,$36)
            
            `,
      [
        'saree',
        1500.0,
        categoryMap['women'],
        'sample.jpg',
        'a beautiful fancy saree',
        'red',
        'Novel',
        15.99,
        categoryMap['Books'],
        'sample.jpg',
        'sample novel ',
        'red',
        'T-shirt',
        9.99,
        categoryMap['Mens'],
        'sample.jpg',
        'trendy shirt',
        'red',
        
        'handBag',
        9.99,
        categoryMap['women'],
        'sample.jpg',
        'sample handbag',
        'red',
        'Comic Book',
        9.99,
        categoryMap['Books'],
        'sample.jpg',
        'book cover page ',
        'red',
        'belt',
        9.99,
        categoryMap['Mens'],
        'sample.jpg',
        'belt image',
        'red',
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM product`);
    await queryRunner.query(`DELETE FROM category`);
  }
}
