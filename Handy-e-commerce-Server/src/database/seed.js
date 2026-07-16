const bcrypt = require('bcryptjs');
const db = require('../config/database');

async function seed() {
  try {
    console.log('Seeding database...');

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 12);
    await db.query(
      `INSERT INTO users (name, email, password, role) 
       VALUES ($1, $2, $3, $4) 
       ON CONFLICT (email) DO NOTHING 
       RETURNING id`,
      ['Admin User', 'admin@gmail.com', hashedPassword, 'admin']
    );

    // Create demo customer
    const customerPassword = await bcrypt.hash('customer123', 12);
    await db.query(
      `INSERT INTO users (name, email, password, role, address, city, postal_code, country) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
       ON CONFLICT (email) DO NOTHING`,
      ['John Doe', 'john@example.com', customerPassword, 'customer', '123 Main St', 'New York', '10001', 'USA']
    );

    // Keep application categories aligned with the ML model training categories.
    const categories = [
      'Books',
      'Clothing',
      'Cosmetics',
      'Food & Beverage',
      'Shoes',
      'Souvenir',
      'Technology',
      'Toys',
      'Handicraft',
    ];

    const categoryDescriptions = {
      Books: 'Books, guides, and educational reading materials',
      Clothing: 'Apparel and everyday fashion items',
      Cosmetics: 'Cosmetics, skincare, and personal care products',
      'Food & Beverage': 'Packaged food, drinks, and daily consumables',
      Shoes: 'Footwear for casual, formal, and active use',
      Souvenir: 'Gift items, keepsakes, and travel mementos',
      Technology: 'Electronic devices, accessories, and smart gadgets',
      Toys: 'Toys, games, and children focused products',
      Handicraft: 'Handmade craft items, artisan goods, and decorative products',
    };

    for (const cat of categories) {
      await db.query(
        `INSERT INTO categories (name, description)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description`,
        [cat, categoryDescriptions[cat]]
      );
    }

    // Fetch category IDs
    const catResult = await db.query('SELECT id, name FROM categories ORDER BY id');
    const catMap = {};
    catResult.rows.forEach((row) => (catMap[row.name] = row.id));

    // Create sample products under model-aligned categories only.
    const products = [
      { name: 'Clean Code Handbook', description: 'A practical software craftsmanship guide for developers.', price: 34.99, stock: 75, category: 'Books', image: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=500', featured: true },
      { name: 'Modern JavaScript Guide', description: 'A concise guide for learning modern JavaScript patterns.', price: 24.99, stock: 100, category: 'Books', image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500', featured: false },
      { name: 'Classic Denim Jacket', description: 'Timeless denim jacket made from premium cotton.', price: 89.99, stock: 60, category: 'Clothing', image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=500', featured: true },
      { name: 'Cotton T-Shirt Pack', description: 'Set of premium cotton t-shirts in essential colors.', price: 39.99, stock: 80, category: 'Clothing', image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500', featured: false },
      { name: 'Hydrating Skincare Set', description: 'Daily skincare essentials for cleansing and hydration.', price: 42.99, stock: 55, category: 'Cosmetics', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=500', featured: true },
      { name: 'Matte Lip Color Trio', description: 'Long-wear lip color set with three everyday shades.', price: 27.99, stock: 70, category: 'Cosmetics', image: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=500', featured: false },
      { name: 'Premium Coffee Blend', description: 'Rich roasted coffee blend for daily brewing.', price: 16.99, stock: 120, category: 'Food & Beverage', image: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=500', featured: false },
      { name: 'Organic Snack Box', description: 'Assorted snacks made with simple pantry ingredients.', price: 22.99, stock: 95, category: 'Food & Beverage', image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500', featured: false },
      { name: 'Running Shoes Pro', description: 'Lightweight performance running shoes with responsive cushioning.', price: 129.99, stock: 45, category: 'Shoes', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500', featured: true },
      { name: 'Leather Casual Sneakers', description: 'Comfortable low-top sneakers for everyday wear.', price: 94.99, stock: 50, category: 'Shoes', image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=500', featured: false },
      { name: 'City Magnet Gift Set', description: 'Collectible souvenir magnets packed as a gift set.', price: 14.99, stock: 140, category: 'Souvenir', image: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=500', featured: false },
      { name: 'Handcrafted Keychain Pack', description: 'Local-inspired keychains for gifting and keepsakes.', price: 12.99, stock: 150, category: 'Souvenir', image: 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=500', featured: false },
      { name: 'Handwoven Basket Set', description: 'Artisan-made woven baskets for storage and home decoration.', price: 32.99, stock: 65, category: 'Handicraft', image: 'https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=500', featured: true },
      { name: 'Ceramic Craft Vase', description: 'Hand-finished ceramic vase with a natural textured glaze.', price: 44.99, stock: 40, category: 'Handicraft', image: 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?w=500', featured: false },
      { name: 'Wireless Bluetooth Headphones', description: 'Premium noise-cancelling wireless headphones with 30-hour battery life.', price: 79.99, stock: 50, category: 'Technology', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500', featured: true },
      { name: 'Smart Watch Series 5', description: 'Health and fitness tracking with GPS and heart rate monitoring.', price: 349.99, stock: 40, category: 'Technology', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500', featured: false },
      { name: 'Creative Building Blocks', description: 'Colorful building block set for creative play.', price: 29.99, stock: 85, category: 'Toys', image: 'https://images.unsplash.com/photo-1558877385-81a1c7e67d72?w=500', featured: false },
      { name: 'Plush Animal Collection', description: 'Soft plush toys for kids and collectors.', price: 19.99, stock: 110, category: 'Toys', image: 'https://images.unsplash.com/photo-1559454403-b8fb88521f11?w=500', featured: false },
    ];

    for (const p of products) {
      await db.query(
        `INSERT INTO products (name, description, price, stock, category_id, image_url, featured)
         SELECT $1::varchar, $2::text, $3::numeric, $4::integer, $5::integer, $6::varchar, $7::boolean
         WHERE NOT EXISTS (SELECT 1 FROM products WHERE name = $1::varchar)`,
        [p.name, p.description, p.price, p.stock, catMap[p.category], p.image, p.featured]
      );
    }

    console.log('Database seeded successfully!');
    console.log('Admin login: admin@gmail.com / admin123');
    console.log('Customer login: john@gmail.com / customer123');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error.message);
    process.exit(1);
  }
}

seed();
