import { useState, useEffect } from 'react';

// Refreshed at deploy time by scripts/fetch-currently-reading.mjs
const DATA_URL = `${import.meta.env.BASE_URL}currently-reading.json`;

export default function useCurrentlyReading() {
  const [book, setBook] = useState(null);

  useEffect(() => {
    let cancelled = false;

    fetch(DATA_URL)
      .then((response) => (response.ok ? response.json() : []))
      .then((books) => {
        if (!cancelled && books[0]) setBook(books[0]);
      })
      .catch((error) => console.error('Error loading currently reading book:', error));

    return () => {
      cancelled = true;
    };
  }, []);

  return book;
}
