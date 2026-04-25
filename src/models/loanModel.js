import { pool } from '../config/db.js';

export const LoanModel = {
  async createLoan(book_id, member_id, due_date) {
    const client = await pool.connect(); // Menggunakan client untuk transaksi
    try {
      await client.query('BEGIN'); // Mulai transaksi database

      // 1. Cek ketersediaan buku
      const bookCheck = await client.query('SELECT available_copies FROM books WHERE id = $1', [book_id]);
      if (bookCheck.rows[0].available_copies <= 0) {
        throw new Error('Buku sedang tidak tersedia (stok habis).');
      }

      // 2. Kurangi stok buku
      await client.query('UPDATE books SET available_copies = available_copies - 1 WHERE id = $1', [book_id]);

      // 3. Catat transaksi peminjaman
      const loanQuery = `
        INSERT INTO loans (book_id, member_id, due_date, status) 
        VALUES ($1, $2, $3, 'BORROWED') RETURNING *
      `;
      const result = await client.query(loanQuery, [book_id, member_id, due_date]);

      await client.query('COMMIT'); // Simpan semua perubahan
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK'); // Batalkan jika ada error
      throw error;
    } finally {
      client.release();
    }
  },

  async getAllLoans() {
    const query = `
      SELECT l.*, b.title as book_title, m.full_name as member_name 
      FROM loans l
      JOIN books b ON l.book_id = b.id
      JOIN members m ON l.member_id = m.id
    `;
    const result = await pool.query(query);
    return result.rows;
  }
,

  async returnLoan(loan_id) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const loanRes = await client.query('SELECT * FROM loans WHERE id = $1 FOR UPDATE', [loan_id]);
      if (!loanRes.rows.length) throw new Error('Loan not found');
      const loan = loanRes.rows[0];
      if (loan.status !== 'BORROWED') throw new Error('Loan is not in BORROWED status');

      // Update loan status and return_date
      const nowQuery = 'UPDATE loans SET status = $1, return_date = NOW() WHERE id = $2 RETURNING *';
      const updatedLoanRes = await client.query(nowQuery, ['RETURNED', loan_id]);

      // Increment book available_copies
      await client.query('UPDATE books SET available_copies = available_copies + 1 WHERE id = $1', [loan.book_id]);

      await client.query('COMMIT');
      return updatedLoanRes.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
};
