import { pool } from '../config/db.js';

export const ReportsController = {
  async stats(req, res) {
    try {
      const booksRes = await pool.query('SELECT COUNT(*)::int as total_books FROM books');
      const authorsRes = await pool.query('SELECT COUNT(*)::int as total_authors FROM authors');
      const categoriesRes = await pool.query('SELECT COUNT(*)::int as total_categories FROM categories');
      const borrowedRes = await pool.query("SELECT COUNT(*)::int as total_borrowed FROM loans WHERE status = 'BORROWED'");

      res.json({
        total_books: booksRes.rows[0].total_books,
        total_authors: authorsRes.rows[0].total_authors,
        total_categories: categoriesRes.rows[0].total_categories,
        total_borrowed: borrowedRes.rows[0].total_borrowed
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};
