// src/components/BrazilMap.jsx
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { scaleLinear } from "d3-scale";
import { useState } from "react";

// GeoJSON do Brasil (fonte: https://raw.githubusercontent.com/codeforamerica/click_that_hood/master/public/data/brazil-states.geojson)
const GEO_URL = "https://raw.githubusercontent.com/codeforamerica/click_that_hood/master/public/data/brazil-states.geojson";

const BrazilMap = ({ data, onStateClick }) => {
  const [tooltip, setTooltip] = useState({ show: false, x: 0, y: 0, info: "" });

  // Encontrar valores mínimo e máximo para escala de cores
  const valores = data.map(d => d.valor).filter(v => v > 0);
  const minValor = Math.min(...valores, 0);
  const maxValor = Math.max(...valores, 1000);
  
  // Escala de cores: verde claro → verde escuro (quanto maior faturamento, mais escuro)
  const colorScale = scaleLinear()
    .domain([minValor, maxValor])
    .range(["#d4f0d4", "#0a5a0a"]);

  // Mapear faturamento por UF (nome ou sigla)
  const valorPorUF = new Map(data.map(d => [d.uf.toUpperCase(), d.valor]));

  const handleMouseEnter = (geo, evt) => {
    const uf = geo.properties?.sigla || geo.properties?.name || "";
    const valor = valorPorUF.get(uf) || 0;
    setTooltip({
      show: true,
      x: evt.clientX + 10,
      y: evt.clientY - 20,
      info: `${uf}: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)}`
    });
  };

  const handleMouseLeave = () => {
    setTooltip({ show: false, x: 0, y: 0, info: "" });
  };

  return (
    <div style={{ position: "relative", width: "100%", height: 500 }}>
      <ComposableMap projection="geoMercator" projectionConfig={{ scale: 800, center: [-55, -15] }}>
        <Geographies geography={GEO_URL}>
          {({ geographies }) =>
            geographies.map(geo => {
              const uf = geo.properties?.sigla || geo.properties?.name || "";
              const valor = valorPorUF.get(uf) || 0;
              const fillColor = valor > 0 ? colorScale(valor) : "#e2e8f0";
              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onMouseEnter={(evt) => handleMouseEnter(geo, evt)}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => onStateClick && onStateClick(uf)}
                  style={{
                    default: { fill: fillColor, stroke: "#fff", strokeWidth: 0.5, outline: "none" },
                    hover: { fill: "#f59e0b", stroke: "#fff", strokeWidth: 1, cursor: "pointer" },
                    pressed: { fill: "#0a2540", outline: "none" }
                  }}
                />
              );
            })
          }
        </Geographies>
      </ComposableMap>
      {tooltip.show && (
        <div
          style={{
            position: "fixed",
            top: tooltip.y,
            left: tooltip.x,
            background: "#0a2540",
            color: "white",
            padding: "6px 12px",
            borderRadius: "8px",
            fontSize: "12px",
            pointerEvents: "none",
            zIndex: 1000,
            whiteSpace: "nowrap"
          }}
        >
          {tooltip.info}
        </div>
      )}
    </div>
  );
};

export default BrazilMap;