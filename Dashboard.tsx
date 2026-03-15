// ========== Dashboard.tsx ==========

import { useState } from "react";
import { BQ_QUERY_ROTAS } from "./data_query";
import { runBigQuery } from "./bq_client";

interface RotaRow {
  SIT_SITE_ID: string;
  DT_REF: string;
  CHAVE: string;
  SHP_DESTINATION_ETA_DTTM: string;
  DROPOFF: number;
  PICKUP: number;
}

export default function Dashboard() {
  const [siteId, setSiteId] = useState<string>("MLB");
  const [routeType, setRouteType] = useState<string>("LINE HAUL");
  const [routeId, setRouteId] = useState<string>("40914220");
  const [data, setData] = useState<RotaRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleBuscar = async () => {
    setLoading(true);
    setError(null);
    setData([]);
    try {
      const sql = BQ_QUERY_ROTAS(siteId, routeType, Number(routeId));
      const rows = await runBigQuery<RotaRow>(sql);
      setData(rows);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ fontFamily: "sans-serif", padding: 24, maxWidth: 1100 }}>
      <h2>FM Line Haul — Rotas</h2>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <label>
          Site ID
          <input
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            style={inputStyle}
          />
        </label>
        <label>
          Route Type
          <input
            value={routeType}
            onChange={(e) => setRouteType(e.target.value)}
            style={inputStyle}
          />
        </label>
        <label>
          Route ID
          <input
            value={routeId}
            onChange={(e) => setRouteId(e.target.value)}
            style={inputStyle}
          />
        </label>
        <button onClick={handleBuscar} disabled={loading} style={btnStyle}>
          {loading ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {error && (
        <div style={{ color: "red", marginBottom: 12, whiteSpace: "pre-wrap" }}>
          ❌ {error}
        </div>
      )}

      {data.length > 0 && (
        <table style={tableStyle}>
          <thead>
            <tr>
              {["SIT_SITE_ID", "DT_REF", "CHAVE", "SHP_DESTINATION_ETA_DTTM", "DROPOFF", "PICKUP"].map(
                (col) => (
                  <th key={col} style={thStyle}>
                    {col}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "#f9f9f9" : "#fff" }}>
                <td style={tdStyle}>{row.SIT_SITE_ID}</td>
                <td style={tdStyle}>{row.DT_REF}</td>
                <td style={tdStyle}>{row.CHAVE}</td>
                <td style={tdStyle}>{row.SHP_DESTINATION_ETA_DTTM}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{row.DROPOFF}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{row.PICKUP}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!loading && data.length === 0 && !error && (
        <p style={{ color: "#888" }}>Nenhum dado. Clique em Buscar.</p>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  marginTop: 4,
  padding: "6px 10px",
  border: "1px solid #ccc",
  borderRadius: 4,
  fontSize: 14,
  width: 160,
};

const btnStyle: React.CSSProperties = {
  alignSelf: "flex-end",
  padding: "8px 20px",
  background: "#1a73e8",
  color: "#fff",
  border: "none",
  borderRadius: 4,
  fontSize: 14,
  cursor: "pointer",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: 13,
};

const thStyle: React.CSSProperties = {
  background: "#1a73e8",
  color: "#fff",
  padding: "8px 12px",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "6px 12px",
  borderBottom: "1px solid #eee",
};
