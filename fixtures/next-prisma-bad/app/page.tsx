"use client";

import { useEffect, useState } from "react";
import _ from "lodash";
import { StaticInfo } from "@/StaticInfo";

export default function Home({ items }: { items: Array<{ id: string; name: string }> }) {
  const [users, setUsers] = useState([]);
  useEffect(() => {
    fetch("/api/users").then((response) => response.json()).then(setUsers);
  }, []);
  const handleChange = (event: any) => fetch(`/api/search?q=${event.target.value}`);
  const largeItems = Array.from({ length: 250 }, (_, index) => ({ id: String(index), name: `item ${index}` }));
  return <main>
    <input onChange={handleChange} />
    <img src="/hero.jpg" />
    <script src="/analytics.js" />
    {largeItems.map((item) => <p key={item.id}>{item.name}</p>)}
    <StaticInfo />
    <p>{users.length} {_?.VERSION ?? ""}</p>
  </main>;
}
