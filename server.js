import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const books = [
    {
        id: 1,
        title: "Comp Arch",
        author: "Patterson",
        available: true,
    },
    {
        id: 2,
        title: "Digital Design",
        author: "Harris and Harris",
        available: true,
    },
];
let nextId = 3;

function findBook(rawID) {
    const id = Number(rawID);
    return books.find((a) => a.id === id);
}

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/books", (req, res) => {
    res.status(200).json(books);
});

app.post("/books", (req, res) => {
    const { title, author } = req.body ?? {};
    if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({ error: "title and author are required" });
    } else if (typeof author !== "string" || !author.trim()) {
        res.status(400).json({ error: "title and author are required" });
    } else {
        const newBook = {
            id: nextId++,
            title: title.trim(),
            author: author.trim(),
            available: true,
        };
        books.push(newBook);
        res.status(201).json(newBook);
    }
});
app.post("/checkout/:id", (req, res) => {
    const book = findBook(req.params.id);
    if (!book) {
        res.status(404).json({ error: "book not found" });
    } else if (!book.available) {
        res.status(409).json({ error: "book is already checked out" });
    } else {
        book.available = false;
        res.status(200).json(book);
    }
});

app.post("/return/:id", (req, res) => {
    const book = findBook(req.params.id);
    if (!book) {
        res.status(404).json({ error: "book not found" });
    } else if (book.available) {
        res.status(409).json({ error: "book has not been checked out" });
    } else {
        book.available = true;
        res.status(200).json(book);
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
