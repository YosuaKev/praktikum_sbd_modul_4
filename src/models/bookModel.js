import { pool } from '../config/db.js';

export const BookModel = {
  // Mengambil semua buku dengan nama penulis dan kategori (JOIN)
  async getAll(title) {
    let query = `
      SELECT b.*, a.name as author_name, c.name as category_name 
      FROM books b
      LEFT JOIN authors a ON b.author_id = a.id
      LEFT JOIN categories c ON b.category_id = c.id
    `;
    const params = [];
    if (title) {
      query += ' WHERE b.title ILIKE $1';
      params.push(`%${title}%`);
    }
    const result = await pool.query(query, params);
    return result.rows;
  },

  async create(data) {
    const { isbn, title, author_id, category_id, total_copies } = data;
    const query = `
      INSERT INTO books (isbn, title, author_id, category_id, total_copies, available_copies)
      VALUES ($1, $2, $3, $4, $5, $5) RETURNING *
    `;
    const result = await pool.query(query, [isbn, title, author_id, category_id, total_copies]);
    return result.rows[0];
  },

  async getById(id) {
    const query = `
      SELECT b.*, a.name as author_name, c.name as category_name 
      FROM books b
      LEFT JOIN authors a ON b.author_id = a.id
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.id = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0];
  },

  async update(id, data) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query('SELECT total_copies, available_copies FROM books WHERE id = $1', [id]);
      if (!current.rows.length) throw new Error('Book not found');
      const { total_copies: oldTotal, available_copies: oldAvailable } = current.rows[0];

      const { isbn, title, author_id, category_id, total_copies } = data;

      // Update main fields
      await client.query(
        `UPDATE books SET isbn = $1, title = $2, author_id = $3, category_id = $4, total_copies = $5 WHERE id = $6`,
        [isbn ?? null, title ?? null, author_id ?? null, category_id ?? null, total_copies ?? oldTotal, id]
      );

      // If total changed, adjust available accordingly (preserve borrowed count)
      if (typeof total_copies === 'number' && total_copies !== oldTotal) {
        const delta = total_copies - oldTotal;
        const newAvailable = oldAvailable + delta;
        await client.query('UPDATE books SET available_copies = $1 WHERE id = $2', [newAvailable, id]);
      }

      const res = await client.query('SELECT * FROM books WHERE id = $1', [id]);
      await client.query('COMMIT');
      return res.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async delete(id) {
    const query = 'DELETE FROM books WHERE id = $1';
    await pool.query(query, [id]);
    return { message: "Buku berhasil dihapus dari sistem." };
  }
};