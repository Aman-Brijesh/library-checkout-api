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

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/books", (req, res) => {
    res.status(200).json(books);
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
