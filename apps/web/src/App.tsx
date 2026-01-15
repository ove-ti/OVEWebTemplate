import { useEffect, useState } from "react";

export default function App() {
  const [health, setHealth] = useState<string>("loading...");

  useEffect(() => {
    fetch("http://localhost:3001/health")
      .then((r) => r.json())
      .then((data) => setHealth(JSON.stringify(data)))
      .catch(() => setHealth("API not reachable"));
  }, []);

  return (
    <div style={{ padding: 24 }}>
      <h1>Web</h1>
      <p>API health: {health}</p>
    </div>
  );
}
