import express from "express";
import { pool } from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

function parseBookId(rawId) {
    if (!/^[1-9]\d*$/.test(rawId)) return null;
    const id = Number(rawId);
    if (id > 2147483647) return null;
    return id;
}

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/books", async (req, res) => {
    const results = await pool.query(
        "SELECT id, title, author, available, created_at FROM books ORDER BY id"
    );
    res.status(200).json(results.rows);
});

app.post("/books", async (req, res) => {
    const { title, author } = req.body ?? {};
    if (
        typeof title !== "string" || !title.trim() ||
        typeof author !== "string" || !author.trim()
    ) {
        return res.status(400).json({ error: "title and author are required" });
    }

    const result = await pool.query(
        `INSERT INTO books (title, author)
         VALUES ($1, $2)
         RETURNING id, title, author, available, created_at`,
        [title.trim(), author.trim()]
    );

    res.status(201).json(result.rows[0]);
});


app.post("/checkout/:id", async (req, res) => {
    const id = parseBookId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: "invalid book id" });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const updatedBook = await client.query(
            `UPDATE books
             SET available = false
             WHERE id = $1 AND available = true
             RETURNING id, title, author, available, created_at`,
            [id]
        );

        if (updatedBook.rowCount === 0) {
            const exists = await client.query(
                "SELECT 1 FROM books WHERE id = $1",
                [id]
            );
            await client.query("ROLLBACK");
            if (exists.rowCount === 0) {
                return res.status(404).json({ error: "book not found" });
            }
            return res.status(409).json({ error: "book is already checked out" });
        }

        await client.query(
            "INSERT INTO checkouts (book_id) VALUES ($1)",
            [id]
        );

        await client.query("COMMIT");
        res.status(200).json(updatedBook.rows[0]);
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
});


app.post("/return/:id", async (req, res) => {
    const id = parseBookId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: "invalid book id" });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const updatedBook = await client.query(
            `UPDATE books
             SET available = true
             WHERE id = $1 AND available = false
             RETURNING id, title, author, available, created_at`,
            [id]
        );

        if (updatedBook.rowCount === 0) {
            const exists = await client.query(
                "SELECT 1 FROM books WHERE id = $1",
                [id]
            );
            await client.query("ROLLBACK");
            if (exists.rowCount === 0) {
                return res.status(404).json({ error: "book not found" });
            }
            return res.status(409).json({ error: "book has not been checked out" });
        }

        const updatedCheckout = await client.query(
            `UPDATE checkouts
             SET returned_at = now()
             WHERE book_id = $1 AND returned_at IS NULL`,
            [id]
        );

        if (updatedCheckout.rowCount !== 1) {
            throw new Error(
                `Expected 1 open checkout for book ${id}, updated ${updatedCheckout.rowCount}`
            );
        }

        await client.query("COMMIT");
        res.status(200).json(updatedBook.rows[0]);
    } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        client.release();
    }
});


app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
