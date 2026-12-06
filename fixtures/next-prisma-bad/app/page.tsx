"use client";

import { useEffect, useState } from "react";
import _ from "lodash";

export default function Home({ items }: { items: Array<{ id: string; name: string }> }) {
  const [users, setUsers] = useState([]);
  useEffect(() => {
    fetch("/api/users").then((response) => response.json()).then(setUsers);
  }, []);
  const handleChange = (event: any) => fetch(`/api/search?q=${event.target.value}`);
  return <main>
    <input onChange={handleChange} />
    <img src="/hero.jpg" />
    <script src="/analytics.js" />
    {items.map((item) => <p key={item.id}>{item.name}</p>)}
    <p>{users.length} {_?.VERSION ?? ""}</p>
  </main>;
}
